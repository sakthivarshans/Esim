import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const here = dirname(fileURLToPath(import.meta.url));
const webRoot = resolve(here, '..');
const repoRoot = resolve(webRoot, '..', '..');

const referencePath = process.argv[2]
  ? resolve(process.argv[2])
  : resolve(repoRoot, 'reference', 'ui-reference.png');
const shotPath = resolve(webRoot, 'artifacts', 'workspace-1440.png');
const outPath = resolve(webRoot, 'artifacts', 'workspace-overlay.png');

if (!existsSync(referencePath)) {
  console.error(
    `Reference image not found at ${referencePath}.\n` +
      'Add the supplied 827x533 reference PNG as reference/ui-reference.png, then run: npm run overlay'
  );
  process.exit(1);
}

if (!existsSync(shotPath)) {
  console.error(`Current screenshot not found at ${shotPath}. Run "npm run test:e2e" first.`);
  process.exit(1);
}

const toDataUri = (file) => `data:image/png;base64,${readFileSync(file).toString('base64')}`;
const referenceUri = toDataUri(referencePath);
const shotUri = toDataUri(shotPath);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.setContent(`<!doctype html>
<html>
  <head>
    <style>
      html, body { margin: 0; width: 1440px; height: 900px; background: #fff; }
      .layer { position: absolute; inset: 0; width: 1440px; height: 900px; }
      #reference { object-fit: fill; }
      #current { opacity: 0.5; }
    </style>
  </head>
  <body>
    <img id="reference" class="layer" src="${referenceUri}" alt="" />
    <img id="current" class="layer" src="${shotUri}" alt="" />
  </body>
</html>`);
await page.waitForFunction(() => {
  const imgs = Array.from(document.images);
  return imgs.length === 2 && imgs.every((img) => img.complete && img.naturalWidth > 0);
});
mkdirSync(dirname(outPath), { recursive: true });
await page.screenshot({ path: outPath });
await browser.close();
console.log(`Wrote ${outPath}`);
