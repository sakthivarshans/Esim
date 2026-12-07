/**
 * One-shot compiler used by ops smoke tests and by the offline-egress proof.
 *
 *   node dist/cli.js sketch.ino
 *   cat sketch.ino | node dist/cli.js
 *
 * Prints the same JSON the HTTP API returns and exits 0 only on ok:true.
 */
import { readFile } from 'node:fs/promises';
import { loadConfig } from './config.js';
import { Compiler } from './core/compiler.js';
import { compileHash, normalizeSketch } from './core/hash.js';
import { scanIncludes } from './core/includes.js';

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function main(): Promise<void> {
  const config = loadConfig();
  const file = process.argv[2];
  const raw = file ? await readFile(file, 'utf8') : await readStdin();
  const sketch = normalizeSketch(raw);

  const scan = scanIncludes(sketch);
  if (!scan.ok && scan.violation) {
    process.stdout.write(
      `${JSON.stringify({ ok: false, error: scan.violation.reason, line: scan.violation.line }, null, 2)}\n`
    );
    process.exitCode = 1;
    return;
  }

  const hash = compileHash(sketch, config.BOARD, config.AVR_CORE_VERSION);
  const compiler = new Compiler({ config });
  const result = await compiler.compile(sketch, config.BOARD, hash);
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  process.exitCode = result.ok ? 0 : 1;
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`Compile failed: ${message}\n`);
  process.exitCode = 1;
});
