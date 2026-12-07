/**
 * Load test for the compile service — scenarios A, B and C from the phase brief.
 *
 *   node load/run.mjs                 # all three scenarios (~31 minutes)
 *   node load/run.mjs --only=A        # one scenario
 *   LOAD_C_DURATION_SEC=60 node load/run.mjs --only=C
 *
 * It starts the real service in-process (real arduino-cli, real queue, real
 * cache), drives it, and prints JSON so the numbers can go into
 * docs/LOAD_TEST.md. Run it through `npm run test:load`, which applies the
 * production 1.5 CPU / 1 GB limits from docker-compose.yml.
 */
import { mkdtemp, readdir } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadConfig } from '../dist/config.js';
import { resolveToolchain } from '../dist/toolchain.js';
import { buildApp } from '../dist/app.js';
import { createServices } from '../dist/services.js';

const BLINK = `void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_BUILTIN, HIGH);
  delay(500);
  digitalWrite(LED_BUILTIN, LOW);
  delay(500);
}
`;

const only = (process.argv.find((arg) => arg.startsWith('--only=')) ?? '').slice('--only='.length);
const C_DURATION_SEC = Number(process.env.LOAD_C_DURATION_SEC ?? 1800);
const C_RATE_PER_SEC = 10;

function payload(sketch) {
  return JSON.stringify({ sketch, board: 'uno' });
}

let identityCounter = 0;
function identityHeaders() {
  identityCounter += 1;
  const n = identityCounter;
  return {
    'content-type': 'application/json',
    'x-forwarded-for': `10.${(n >> 16) & 255}.${(n >> 8) & 255}.${n & 255}`,
  };
}

async function startService() {
  const root = await mkdtemp(join(tmpdir(), 'wb-load-'));
  const base = loadConfig({
    ...process.env,
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    PORT: '8787',
    HOST: '127.0.0.1',
    CACHE_DIR: join(root, 'results'),
    JOB_DIR: join(root, 'jobs'),
    RATE_LIMIT_PER_MIN: '10000',
    RATE_LIMIT_MISS_PER_MIN: '10000',
    MAX_QUEUE: '100',
    MAX_QUEUE_WAIT_MS: '30000',
    TRUST_PROXY: 'true',
  });
  const config = await resolveToolchain(base);
  const services = await createServices(config);

  // Count real compiler invocations. Single-flight means scenario A should be 1.
  let compiles = 0;
  const realCompile = services.compiler.compile.bind(services.compiler);
  services.compiler.compile = async (...args) => {
    compiles += 1;
    return realCompile(...args);
  };

  const app = buildApp(config, services);
  await app.listen({ port: 0, host: '127.0.0.1' });
  const address = app.server.address();
  const port = typeof address === 'object' && address ? address.port : 0;

  return {
    app,
    services,
    config,
    root,
    port,
    compiles: () => compiles,
  };
}

/* ----- container metrics (cgroup v2, includes compiler children) ----- */

function readCgroup() {
  let cpuUsec = null;
  let memBytes = null;
  let anonBytes = null;
  try {
    const stat = readFileSync('/sys/fs/cgroup/cpu.stat', 'utf8');
    const match = /^usage_usec (\d+)$/m.exec(stat);
    if (match) cpuUsec = Number(match[1]);
  } catch {
    /* not in a cgroup, e.g. host run */
  }
  try {
    const stat = readFileSync('/sys/fs/cgroup/memory.stat', 'utf8');
    const match = /^anon (\d+)$/m.exec(stat);
    if (match) anonBytes = Number(match[1]);
  } catch {
    /* ignore */
  }
  try {
    const current = readFileSync('/sys/fs/cgroup/memory.current', 'utf8').trim();
    if (/^\d+$/.test(current)) memBytes = Number(current);
  } catch {
    /* ignore */
  }
  return { cpuUsec, memBytes, anonBytes };
}

async function countJobs(jobDir) {
  try {
    return (await readdir(jobDir)).length;
  } catch {
    return 0;
  }
}

/* ----- small HTTP driver, gives exact percentiles and status counts ----- */

function percentile(sorted, q) {
  if (sorted.length === 0) return null;
  const index = Math.min(sorted.length - 1, Math.ceil((q / 100) * sorted.length) - 1);
  return sorted[Math.max(0, index)];
}

function summarize(name, rows, extra = {}) {
  const statusCounts = {};
  for (const row of rows) statusCounts[row.status] = (statusCounts[row.status] ?? 0) + 1;
  const total = rows.length;
  const ok = rows.filter((row) => row.status === 200);
  const allTimes = rows.map((row) => row.ms).sort((a, b) => a - b);
  const okTimes = ok.map((row) => row.ms).sort((a, b) => a - b);
  const q = (list, p) => (list.length ? Math.round(percentile(list, p)) : null);
  return {
    scenario: name,
    requests: total,
    statusCounts,
    successRatePct: Number(((ok.length / Math.max(1, total)) * 100).toFixed(2)),
    latencyMs: {
      p50: q(allTimes, 50),
      p95: q(allTimes, 95),
      p99: q(allTimes, 99),
      okP50: q(okTimes, 50),
      okP95: q(okTimes, 95),
      okP99: q(okTimes, 99),
    },
    errors: rows.filter((row) => row.status === 0).length,
    ...extra,
  };
}

async function request(url, body, timeoutMs = 120_000) {
  const started = performance.now();
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: identityHeaders(),
      body,
      signal: AbortSignal.timeout(timeoutMs),
    });
    await response.arrayBuffer();
    return { status: response.status, ms: performance.now() - started };
  } catch (error) {
    return { status: 0, ms: performance.now() - started, error: String(error) };
  }
}

/** Fire `total` requests with `concurrency` in flight; every body is unique. */
async function driveBurst(url, total, concurrency, bodyFor) {
  const rows = [];
  let next = 0;
  async function worker() {
    for (;;) {
      const index = next++;
      if (index >= total) return;
      rows.push(await request(url, bodyFor(index)));
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, total) }, worker));
  return rows;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));

/* --------------------------------- main -------------------------------- */

async function main() {
  const service = await startService();
  const url = `http://127.0.0.1:${service.port}/api/compile`;
  const headed = [service.config.AVR_CORE_VERSION, service.config.ARDUINO_CLI_VERSION];
  const results = [];

  try {
    if (!only || only === 'A') {
      // 200 concurrent requests for the SAME cold sketch: single-flight must
      // turn them into one real compile, and nobody may fail.
      const sketch = `${BLINK}\n// scenario A ${Date.now()}\n`;
      const before = service.compiles();
      const rows = await driveBurst(url, 200, 200, () => payload(sketch));
      results.push(
        summarize('A — 200 concurrent, same sketch', rows, {
          realCompiles: service.compiles() - before,
        })
      );
    }

    if (!only || only === 'B') {
      // 200 concurrent requests, 200 different sketches: the worst case.
      const stamp = Date.now();
      const beforeCgroup = readCgroup();
      const jobsBefore = await countJobs(join(service.root, 'jobs'));
      let peakMemBytes = beforeCgroup.memBytes ?? 0;
      let peakAnonBytes = beforeCgroup.anonBytes ?? 0;

      const sampler = setInterval(() => {
        const snapshot = readCgroup();
        if (snapshot.memBytes && snapshot.memBytes > peakMemBytes) peakMemBytes = snapshot.memBytes;
        if (snapshot.anonBytes && snapshot.anonBytes > peakAnonBytes) peakAnonBytes = snapshot.anonBytes;
      }, 250);

      const before = service.compiles();
      const rows = await driveBurst(url, 200, 200, (index) =>
        payload(`${BLINK}\n// scenario B ${stamp} ${index}\n`)
      );
      clearInterval(sampler);

      const afterCgroup = readCgroup();
      const cpuSeconds =
        beforeCgroup.cpuUsec !== null && afterCgroup.cpuUsec !== null
          ? (afterCgroup.cpuUsec - beforeCgroup.cpuUsec) / 1e6
          : null;
      const wallSeconds = rows.reduce((max, row) => Math.max(max, row.ms), 0) / 1000;

      results.push(
        summarize('B — 200 concurrent, all different', rows, {
          realCompiles: service.compiles() - before,
          container: {
            cpuSeconds,
            averageCpuCores: cpuSeconds !== null && wallSeconds > 0 ? Number((cpuSeconds / wallSeconds).toFixed(2)) : null,
            peakMemoryBytes: peakMemBytes || null,
            peakAnonBytes: peakAnonBytes || null,
            jobsBefore,
          },
        })
      );
    }

    if (!only || only === 'C') {
      // 30 minutes of mixed traffic at 10 req/s: 80% two hot sketches, 20% cold.
      const hotA = `${BLINK}\n// scenario C hot A\n`;
      const hotB = `${BLINK}\n// scenario C hot B\n`;
      await request(url, payload(hotA));
      await request(url, payload(hotB));

      const stamp = Date.now();
      let cold = 0;
      const bodyFor = (index) => {
        if (index % 5 === 0) {
          cold += 1;
          return payload(`${BLINK}\n// scenario C ${stamp} ${cold}\n`);
        }
        return payload(index % 10 === 1 ? hotB : hotA);
      };

      const startedAt = Date.now();
      const total = C_DURATION_SEC * C_RATE_PER_SEC;
      const rows = [];
      const beforeCgroup = readCgroup();
      const jobsDir = join(service.root, 'jobs');
      const samples = [
        {
          tSec: 0,
          memoryBytes: beforeCgroup.memBytes,
          anonBytes: beforeCgroup.anonBytes,
          cpuUsec: beforeCgroup.cpuUsec,
          jobs: await countJobs(jobsDir),
        },
      ];

      const sampler = setInterval(async () => {
        const snapshot = readCgroup();
        samples.push({
          tSec: Math.round((Date.now() - startedAt) / 1000),
          memoryBytes: snapshot.memBytes,
          anonBytes: snapshot.anonBytes,
          cpuUsec: snapshot.cpuUsec,
          jobs: await countJobs(jobsDir),
        });
      }, 30_000);

      // Fixed-rate driver: request N is fired at T0 + N/rate whether or not
      // earlier requests have finished. Awaiting each response before
      // scheduling the next one silently turns 10 req/s into 0.5 req/s as soon
      // as the service queues, which would under-report load, not capacity.
      // The in-flight cap only guards memory; reaching it is reported.
      const MAX_INFLIGHT = 400;
      let maxInflight = 0;
      const pending = new Set();
      for (let index = 0; index < total; index += 1) {
        await sleep(startedAt + index * (1000 / C_RATE_PER_SEC) - Date.now());
        const task = request(url, bodyFor(index), 45_000).then((row) => {
          rows.push(row);
        });
        const tracked = task.finally(() => pending.delete(tracked));
        pending.add(tracked);
        if (pending.size > maxInflight) maxInflight = pending.size;
        if (pending.size >= MAX_INFLIGHT) await Promise.race(pending);
      }
      await Promise.all(pending);
      clearInterval(sampler);

      const last = readCgroup();
      const jobsLeft = await countJobs(jobsDir);
      samples.push({
        tSec: Math.round((Date.now() - startedAt) / 1000),
        memoryBytes: last.memBytes,
        anonBytes: last.anonBytes,
        cpuUsec: last.cpuUsec,
        jobs: jobsLeft,
      });
      const cpuSeconds =
        beforeCgroup.cpuUsec !== null && last.cpuUsec !== null
          ? (last.cpuUsec - beforeCgroup.cpuUsec) / 1e6
          : null;
      const memories = samples.map((s) => s.memoryBytes).filter((value) => value !== null);
      const anons = samples.map((s) => s.anonBytes).filter((value) => value !== null);

      results.push(
        summarize(
          `C — ${Math.round(C_DURATION_SEC / 60)} min mixed traffic at ${C_RATE_PER_SEC} req/s`,
          rows,
          {
            durationSec: Math.round((Date.now() - startedAt) / 1000),
            coldRequests: cold,
            maxInflight,
            container: {
              cpuSeconds,
              averageCpuCores:
                cpuSeconds !== null ? Number((cpuSeconds / ((Date.now() - startedAt) / 1000)).toFixed(2)) : null,
              memoryFirstBytes: memories[0] ?? null,
              memoryLastBytes: memories[memories.length - 1] ?? null,
              memoryMinBytes: memories.length ? Math.min(...memories) : null,
              memoryMaxBytes: memories.length ? Math.max(...memories) : null,
              memoryDeltaBytes:
                memories.length > 1 ? memories[memories.length - 1] - memories[0] : null,
              anonFirstBytes: anons[0] ?? null,
              anonLastBytes: anons[anons.length - 1] ?? null,
              anonMinBytes: anons.length ? Math.min(...anons) : null,
              anonMaxBytes: anons.length ? Math.max(...anons) : null,
              anonDeltaBytes: anons.length > 1 ? anons[anons.length - 1] - anons[0] : null,
              jobDirsLeftAtEnd: jobsLeft,
              jobSamples: samples.map((s) => s.jobs),
            },
          }
        )
      );
    }

    process.stdout.write(
      `${JSON.stringify(
        {
          toolchain: { core: `arduino:avr@${headed[0]}`, cli: headed[1] },
          concurrency: service.config.COMPILE_CONCURRENCY,
          limits: { maxQueue: service.config.MAX_QUEUE, maxQueueWaitMs: service.config.MAX_QUEUE_WAIT_MS },
          results,
          cacheEntries: service.services.cache.memoryEntries,
        },
        null,
        2
      )}\n`
    );
  } finally {
    await service.app.close();
  }
}

main().catch((error) => {
  process.stderr.write(`Load test failed: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
});
