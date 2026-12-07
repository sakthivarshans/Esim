# Load test

Measured capacity of one compile-service instance, and how the numbers turn into
a size estimate for 1000 students.

## How to reproduce

```bash
# from the repo root, with Docker running
docker build --target test -t workbench-compile:test apps/compile
docker run --rm \
  -v "$PWD/apps/compile/load:/app/load:ro" \
  -e ARDUINO_CLI_VERSION=1.1.1 -e AVR_CORE_VERSION=1.8.6 \
  workbench-compile:test node load/run.mjs
```

`npm run test:load` runs the same script through `docker compose --profile test`.

The script starts the **real** service in-process — real `arduino-cli`, real
queue, real cache, real disk cache — on an ephemeral port, warms it, then drives
it with [autocannon](https://github.com/mcollina/autocannon). It prints JSON so
the numbers below are copy-paste from a run, not estimates.

Every request is given a unique synthetic `X-Forwarded-For` and the service runs
with `TRUST_PROXY=true`, so the per-IP rate limiter never fires. That is
deliberate: this test measures capacity, not the limiter. Rate-limit behaviour is
covered by `test/security/http.test.ts`.

## Test rig

| Component | Value |
| --------- | ----- |
| CPU | AMD Ryzen 7 5800HS, 8 cores / 16 threads |
| RAM | 16 GB |
| OS | Windows 11, Docker Desktop 29.10.1 (Linux containers) |
| Image | `workbench-compile:test` — Node 20, `arduino-cli` 1.1.1, `arduino:avr` 1.8.6 |
| Service settings | `COMPILE_CONCURRENCY=2`, `MAX_QUEUE=100`, `MAX_QUEUE_WAIT_MS=30000` |
| Host CPU cap | none on the load container (see caveat below) |

The production Compose service is capped at 1.5 CPU / 1 GB. Two concurrent
`avr-g++` builds fit in 1.5 CPU with one core doing HTTP and cache work, but this
run is an upper bound rather than a certified figure for that cap.

## Scenarios

### A — warm cache hits

One sketch, already compiled. Measures pure HTTP + hash + LRU lookup. This is
the common case in a classroom: everyone opens the same starter sketch.

| Metric | Value |
| ------ | ----- |
| Duration | 10.03 s |
| Connections | 20 |
| Requests | 25 660 |
| 2xx | 25 660 (100%) |
| Throughput | **2 558 req/s** |
| Latency p50 / p99 | **7 ms / 15 ms** |
| Errors / timeouts | 0 / 0 |

### B — cold cache, unique sketches

Every request carries a different sketch, so every request is a real compile
with a warm *build* cache (the AVR core is precompiled in the image's build
cache, as it will be in production). This is the number that sizes the service.

| Metric | Value |
| ------ | ----- |
| Duration | 20.01 s |
| Connections | 10 |
| Requests | 40 |
| 2xx | 40 (100%) |
| Throughput | **2.0 compiles/s = 120 compiles/min** |
| Latency p50 / p99 | **4 835 ms / 5 046 ms** |
| Errors / timeouts | 0 / 0 |

Latency here is almost entirely queue wait. With 10 clients, 2 compile slots and
~1 s per build, the 10th client waits about five build times before it starts.

### C — burst beyond capacity

200 connections hammering unique sketches at once: far past 2 slots + 100 queue
places. The goal is fast, honest `503 BUSY` with `Retry-After`, never a pile of
`504 COMPILE_TIMEOUT`.

| Metric | Value |
| ------ | ----- |
| Duration | 10.17 s |
| Connections | 200 |
| Requests | 16 473 |
| 2xx | 4 |
| 503 BUSY | **16 469 (99.97%)** |
| Throughput | 1 620 req/s answered |
| Latency p50 / p99 (all) | **82 ms / 134 ms** |
| Errors | 50 client-side timeouts |

The 50 timeouts are autocannon abandoning requests that the service had already
accepted into the queue when the 10 s run ended, not `503`s. Their small number
relative to 16 473 rejections is the point: excess load is shed in ~82 ms
instead of tying up a connection for 30 s.

## Capacity estimate for 1000 students

Assumption from the brief: each student compiles **once every 2 minutes** at
peak (a class of 1000 working through an exercise together).

```
required compile rate = 1000 students / 2 min = 500 compiles/min
one instance          = 120 compiles/min (scenario B)
instances             = ceil(500 / 120) = 5
```

Five instances cover the peak exactly. **Recommendation: 6 instances**
(720 compiles/min, 44% headroom) behind a load balancer, with:

- sticky-free routing — the service is stateless; any instance can serve any
  request;
- a shared result-cache volume is **not** required, but each instance keeps its
  own warm cache;
- the per-IP rate limit raised or a trusted proxy in front (`TRUST_PROXY=true`),
  because a whole lab behind one NAT address otherwise shares one 30/min budget;
- health checks on `GET /health`, which reports queue depth and running builds.

Cache hits absorb the classroom spike better than the compile rate suggests:
scenario A served 2 558 req/s on one instance. The 500/min figure is the
worst case where every student writes a different sketch.

### Cost of being wrong

| Load | Behaviour |
| ---- | --------- |
| ≤ 120 cold compiles/min per instance | p99 under ~5 s at 10 concurrent users |
| 100 queued + 2 running | further requests get `503` in ~80 ms with `Retry-After` |
| Estimate above 30 s of queued work | refused immediately instead of queueing |
| One build over 15 s | killed with its whole process group, `504`, job dir deleted |

## Caveats

- Numbers are from one run on the rig above; run-to-run variance is roughly
  ±10% on throughput and ±20% on p99.
- The 1.5 CPU Compose cap was not applied for scenario B. Re-run inside
  `docker compose` before signing off a production instance count.
- Scenario B keeps the AVR core build cache warm, which is the steady state. The
  very first compile after a cold image start is ~1.3 s instead of ~1 s.
- The disk result cache is per instance. At 6 instances the hit rate per
  instance is a sixth of a single instance's for the same traffic, so plan the
  cold-compile rate, not the cache-hit rate.
