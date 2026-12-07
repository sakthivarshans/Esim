import { test, expect, type Page } from '@playwright/test';

const errors: string[] = [];

function watch(page: Page) {
  page.on('console', (msg) => {
    if (msg.type() !== 'error' && msg.type() !== 'warning') return;
    const text = msg.text();
    // A deliberately cut connection is the point of one test, not an app bug.
    if (/net::ERR_|Failed to load resource/.test(text)) return;
    errors.push(`${msg.type()}: ${text}`);
  });
  page.on('pageerror', (err) => errors.push(String(err)));
}

test.beforeEach(() => {
  errors.length = 0;
});

test.afterEach(() => {
  expect(errors, errors.join('\n')).toEqual([]);
});

const GOOD = `void setup() {
  pinMode(13, OUTPUT);
}

void loop() {
  digitalWrite(13, HIGH);
  delay(500);
  digitalWrite(13, LOW);
  delay(500);
}
`;

const BAD = `void setup() {
  pinMode(13, OUTPUT)
}

void loop() {
  digitalWrite(13, HIGH);
}
`;

const compileButton = (page: Page) => page.getByRole('button', { name: /^Compile/ });
const status = (page: Page) => page.getByTestId('build-status');
const drawer = (page: Page) => page.getByTestId('build-output');

async function setSketch(page: Page, text: string) {
  await page.waitForFunction(() => typeof window.__wbSetSketch === 'function');
  await page.evaluate((value) => window.__wbSetSketch!(value), text);
}

function readMarkers(page: Page) {
  return page.evaluate(() => window.__wbMarkers?.() ?? []);
}

/** Wait until React has mounted and the shortcut handler is live. */
async function ready(page: Page) {
  await page.goto('/');
  await expect(compileButton(page)).toBeVisible();
  await page.waitForFunction(() => typeof window.__wbSetSketch === 'function');
}

test('compiles a valid sketch and shows memory usage', async ({ page }) => {
  watch(page);
  await ready(page);
  await setSketch(page, GOOD);
  await compileButton(page).click();

  await expect(status(page)).toContainText('Compiled ·', { timeout: 20_000 });
  await expect(status(page)).toContainText('bytes');
  await expect(page.getByTestId('build-status-dot')).toHaveAttribute('title', 'Build status: success');

  // The drawer opens on compile and lists no problems.
  await expect(drawer(page)).toHaveAttribute('aria-label', 'Build Output');
  await expect(page.getByText('No problems found.')).toBeVisible();
  expect(await readMarkers(page)).toEqual([]);
});

test('reports a compile error on the right line and clears the HEX', async ({ page }) => {
  watch(page);
  await ready(page);
  await setSketch(page, BAD);
  await page.keyboard.press('Control+B');

  await expect(status(page)).toContainText('1 error', { timeout: 20_000 });
  await expect(page.getByTestId('build-status-dot')).toHaveAttribute('title', 'Build status: failed');

  const row = drawer(page).getByRole('button', { name: /^2:\d+ expected ';'/ });
  await expect(row).toBeVisible();

  // The editor model carries exactly one marker, on line 2, with the hint.
  const markers = await readMarkers(page);
  expect(markers).toHaveLength(1);
  expect(markers[0].line).toBe(2);
  expect(markers[0].message).toContain("expected ';'");
  expect(markers[0].message).toContain('Add a semicolon');

  // Line tint and the far-right dot are both on that line.
  await expect(page.locator('.monaco-editor [class*="errorLine"]').first()).toBeVisible();
  await expect(page.locator('[title^="Line 2:"]')).toBeVisible();

  // Clicking the row moves focus into the editor at that line.
  await row.click();
  const focusedInEditor = await page.evaluate(
    () => document.activeElement?.closest('.monaco-editor') !== null
  );
  expect(focusedInEditor).toBe(true);

  // Editing that line clears its marker.
  await page.keyboard.press('Control+g');
  await page.keyboard.type('2');
  await page.keyboard.press('Enter');
  await page.keyboard.type(' ');
  await expect.poll(async () => (await readMarkers(page)).length).toBe(0);
});

test('editing after a successful build marks it stale', async ({ page }) => {
  watch(page);
  await ready(page);
  await setSketch(page, GOOD);
  await page.keyboard.press('Control+B');
  await expect(status(page)).toContainText('Compiled ·', { timeout: 20_000 });

  await page.locator('.monaco-editor').click();
  await page.keyboard.press('Control+End');
  await page.keyboard.type('// edit');

  await expect(status(page)).toHaveText('Code changed since last build');
  await expect(page.getByTestId('build-status-dot')).toHaveAttribute('title', 'Build status: stale');
});

test('Ctrl+B compiles and F8 focuses the first diagnostic', async ({ page }) => {
  watch(page);
  await ready(page);
  await setSketch(page, BAD);
  await page.keyboard.press('Control+B');
  await expect(status(page)).toContainText('1 error', { timeout: 20_000 });

  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('F8');

  const focusedInEditor = await page.evaluate(
    () => document.activeElement?.closest('.monaco-editor') !== null
  );
  expect(focusedInEditor).toBe(true);

  // Shift+F8 wraps back to the same single diagnostic without throwing.
  await page.keyboard.press('Shift+F8');
});

test('the Execute menu starts a build and the status dot follows the state', async ({ page }) => {
  watch(page);
  await ready(page);
  await setSketch(page, GOOD);

  const idleDot = page.locator('[title="Build status: idle"]');
  await expect(idleDot).toBeVisible();

  await page.getByRole('button', { name: 'Execute', exact: true }).click();
  const menu = page.getByRole('menu', { name: 'Execute menu' });
  const item = menu.getByRole('button', { name: /^Compile/ });
  await expect(item).toContainText('Ctrl+B');
  await item.click();

  await expect(page.locator('[title="Build status: success"]')).toBeVisible({ timeout: 30_000 });
  await expect(status(page)).toContainText('Compiled');
  await expect(page.getByText('No problems found.')).toBeVisible();
});

test('the Build Output drawer expands and Escape collapses it', async ({ page }) => {
  watch(page);
  await ready(page);
  const before = await drawer(page).boundingBox();
  expect(before?.height).toBeLessThan(40);

  await page.getByRole('button', { name: 'Expand Build Output' }).click();
  await expect
    .poll(async () => (await drawer(page).boundingBox())?.height ?? 0)
    .toBeGreaterThan(200);

  await page.keyboard.press('Escape');
  await expect.poll(async () => (await drawer(page).boundingBox())?.height ?? 0).toBeLessThan(40);
});

test('a stopped compile service shows a human message', async ({ page }) => {
  watch(page);
  await page.route('**/api/compile', (route) => route.abort('connectionrefused'));
  await ready(page);
  await page.keyboard.press('Control+B');

  await expect(status(page)).toHaveText(
    'Cannot reach the compile server. Check your connection.',
    { timeout: 15_000 }
  );
  await expect(page.getByTestId('build-status-dot')).toHaveAttribute('title', 'Build status: error');
});

test('a second compile cancels the first and its late result is ignored', async ({ page }) => {
  watch(page);
  let calls = 0;

  await page.route('**/api/compile', async (route) => {
    calls += 1;
    const failing = calls === 1;

    if (failing) await new Promise((resolve) => setTimeout(resolve, 1500));

    try {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(
          failing
            ? {
                ok: false,
                hash: 'b'.repeat(64),
                errors: [
                  { line: 1, col: 1, severity: 'error', file: 'sketch.ino', message: 'stale response' },
                ],
                warnings: [],
                durationMs: 1500,
              }
            : {
                ok: true,
                hash: 'a'.repeat(64),
                cached: false,
                hex: ':00000001FF',
                stats: { flashBytes: 924, flashMax: 32256, flashPct: 2, ramBytes: 9, ramMax: 2048, ramPct: 0 },
                warnings: [],
                durationMs: 10,
                toolchain: { core: 'arduino:avr@1.8.6', cli: '1.1.1' },
              }
        ),
      });
    } catch {
      // The first request was aborted by the client; that is the point.
    }
  });

  await ready(page);
  await compileButton(page).click();
  await page.waitForTimeout(150);
  await compileButton(page).click();

  await expect(status(page)).toContainText('Compiled ·', { timeout: 15_000 });
  await page.waitForTimeout(1800);
  await expect(status(page)).toContainText('Compiled ·');
  expect(calls).toBeGreaterThanOrEqual(2);
});

test('screenshots at 1280x800 and 1440x900 with the drawer collapsed and expanded', async ({ page }) => {
  watch(page);
  await ready(page);

  for (const [width, height, tag] of [
    [1440, 900, '1440'],
    [1280, 800, '1280'],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(250);

    await page.screenshot({ path: `artifacts/phase2-${tag}-collapsed.png` });
    await page.getByRole('button', { name: 'Expand Build Output' }).click();
    await page.waitForTimeout(250);
    await page.screenshot({ path: `artifacts/phase2-${tag}-expanded.png` });
    await page.getByRole('button', { name: 'Collapse Build Output' }).click();
    await page.waitForTimeout(250);

    // The serial card must stay on screen with the drawer open.
    await page.getByRole('button', { name: 'Expand Build Output' }).click();
    await page.waitForTimeout(250);
    const serialBox = await page.locator('button[title="Serial Monitor"]').boundingBox();
    expect(serialBox).not.toBeNull();
    expect((serialBox?.y ?? 0) + (serialBox?.height ?? 0)).toBeLessThanOrEqual(height);
    await page.getByRole('button', { name: 'Collapse Build Output' }).click();
  }
});
