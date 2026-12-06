import express, { Request, Response } from 'express';
import crypto from 'crypto';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

const app = express();
app.use(express.json({ limit: '64kb' }));

const PORT = process.env.PORT || 3001;
const CONCURRENCY_LIMIT = 4;
const TIMEOUT_MS = 15000;

// In-memory cache keyed by SHA-256 of sketch
const cache = new Map<string, { hex: string; compiledAt: number }>();
const queue: Array<{ resolve: (v: any) => void; reject: (e: any) => void }> = [];
let running = 0;

function sha256(text: string): string {
  return crypto.createHash('sha256').update(text).digest('hex');
}

function compileSketch(sketch: string): Promise<string> {
  return new Promise((resolve, reject) => {
    // Enforce concurrency limit via queue
    const enqueue = () => {
      if (running >= CONCURRENCY_LIMIT) {
        queue.push({ resolve, reject });
        return;
      }
      running++;
      runCompile(sketch).then(resolve).catch(reject).finally(() => {
        running--;
        const next = queue.shift();
        if (next) enqueueInternal(next, sketch);
      });
    };

    const enqueueInternal = (item: { resolve: (v: any) => void; reject: (e: any) => void }, s: string) => {
      running++;
      runCompile(s).then(item.resolve).catch(item.reject).finally(() => {
        running--;
        const nxt = queue.shift();
        if (nxt) enqueueInternal(nxt, s);
      });
    };

    enqueue();
  });
}

async function runCompile(sketch: string): Promise<string> {
  const hash = sha256(sketch);
  const cached = cache.get(hash);
  if (cached) {
    return cached.hex;
  }

  // Write sketch to a temp file
  const fs = await import('fs');
  const os = await import('os');
  const path = await import('path');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'workbench-compile-'));
  const sketchFile = path.join(tmpDir, 'sketch.ino');
  fs.writeFileSync(sketchFile, sketch);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    // arduino-cli compile --fqbn arduino:avr:uno --output-dir <dir> <sketch>
    const outDir = path.join(tmpDir, 'out');
    fs.mkdirSync(outDir, { recursive: true });

    const { stdout, stderr } = await execFileAsync(
      'arduino-cli',
      ['compile', '--fqbn', 'arduino:avr:uno', '--output-dir', outDir, sketchFile],
      { timeout: TIMEOUT_MS, signal: controller.signal }
    );

    // Find the .hex file in output
    const hexFile = path.join(outDir, 'sketch.ino.hex');
    if (fs.existsSync(hexFile)) {
      const hex = fs.readFileSync(hexFile, 'utf-8');
      cache.set(hash, { hex, compiledAt: Date.now() });
      return hex;
    }

    throw new Error(`Compilation succeeded but no .hex output found. stderr: ${stderr}`);
  } catch (err: any) {
    if (err.name === 'AbortError' || err.killed) {
      throw new Error('Compilation timed out after 15 seconds');
    }
    // Parse arduino-cli error for a readable message
    const message = err.stderr || err.message || 'Compilation failed';
    throw new Error(message);
  } finally {
    clearTimeout(timer);
    // Cleanup temp dir
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {}
  }
}

app.post('/compile', async (req: Request, res: Response) => {
  const { sketch } = req.body as { sketch?: string };
  if (!sketch || typeof sketch !== 'string') {
    return res.status(400).json({ error: 'Request body must include a "sketch" string' });
  }
  if (sketch.length > 64 * 1024) {
    return res.status(413).json({ error: 'Sketch exceeds 64 KB size limit' });
  }

  try {
    const hex = await compileSketch(sketch);
    return res.json({ ok: true, hex });
  } catch (err: any) {
    return res.status(400).json({ ok: false, error: err.message || 'Compilation failed' });
  }
});

app.get('/health', (_req: Request, res: Response) => {
  res.json({ ok: true, cacheSize: cache.size, running, queued: queue.length });
});

app.listen(PORT, () => {
  console.log(`Compile service listening on port ${PORT}`);
});
