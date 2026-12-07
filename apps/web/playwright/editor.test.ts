import { test, expect, type Page } from '@playwright/test';

const errors: string[] = [];

function watch(page: Page) {
  page.on('console', (msg) => {
    if (msg.type() !== 'error' && msg.type() !== 'warning') return;
    errors.push(`${msg.type()}: ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(String(err)));
}

test.beforeEach(() => {
  errors.length = 0;
});

test.afterEach(() => {
  expect(errors, errors.join('\n')).toEqual([]);
});

async function ready(page: Page) {
  watch(page);
  await page.goto('/');
  await page.waitForFunction(() => typeof window.__wbSetSketch === 'function');
}

async function setSketch(page: Page, text: string) {
  await page.evaluate((value) => window.__wbSetSketch!(value), text);
}

/** Focus the editor and put the caret at the end of a 1-based line. */
async function caretAtEndOfLine(page: Page, line: number) {
  await page.locator('.monaco-editor .view-lines').click();
  await page.keyboard.press('Control+g');
  await page.keyboard.type(String(line));
  await page.keyboard.press('Enter');
  await page.keyboard.press('End');
}

const suggest = (page: Page) => page.locator('.suggest-widget');

test('autocomplete lists core functions with their signature', async ({ page }) => {
  await ready(page);
  await setSketch(page, 'void setup() {\n  digi\n}\n\nvoid loop() {\n}\n');
  await caretAtEndOfLine(page, 2);

  await page.keyboard.press('Control+Space');
  await expect(suggest(page)).toBeVisible();
  await expect(suggest(page)).toContainText('digitalWrite');
  await expect(suggest(page)).toContainText('void digitalWrite(uint8_t pin, uint8_t value)');

  await page.keyboard.press('Enter');
  await expect(page.locator('.view-lines')).toContainText('digitalWrite');
  await expect(suggest(page)).toBeHidden();
});

test('autocomplete after a dot lists Serial methods', async ({ page }) => {
  await ready(page);
  await setSketch(page, 'void setup() {\n  Serial.\n}\n\nvoid loop() {\n}\n');
  await caretAtEndOfLine(page, 2);

  await page.keyboard.press('Control+Space');
  await expect(suggest(page)).toBeVisible();
  await expect(suggest(page)).toContainText('begin');
  await expect(suggest(page)).toContainText('println');
  // The receiver is not duplicated: it inserts `begin`, not `Serial.begin`.
  const first = suggest(page).locator('.monaco-list-row').first();
  await expect(first).toContainText('begin');
});

test('snippets insert a whole skeleton', async ({ page }) => {
  await ready(page);
  await setSketch(page, 'void setup() {\n  set\n}\n\nvoid loop() {\n}\n');
  await caretAtEndOfLine(page, 2);

  await page.keyboard.press('Control+Space');
  await expect(suggest(page)).toContainText('setup/loop');
  await expect(suggest(page)).toContainText('Sketch skeleton with setup() and loop()');

  await page.keyboard.press('Enter');
  await expect(page.locator('.view-lines')).toContainText('void setup()');
  await expect(page.locator('.view-lines')).toContainText('void loop()');
});

test('signature help shows the call signature', async ({ page }) => {
  await ready(page);
  await setSketch(page, 'void setup() {\n}\n\nvoid loop() {\n  digitalWrite(\n}\n');
  await caretAtEndOfLine(page, 5);

  await page.keyboard.press('Control+Shift+Space');
  const hints = page.locator('.parameter-hints-widget');
  await expect(hints).toBeVisible();
  await expect(hints).toContainText('void digitalWrite(uint8_t pin, uint8_t value)');
});

test('hover shows the API description', async ({ page }) => {
  await ready(page);
  await setSketch(page, 'void setup() {\n}\n\nvoid loop() {\n  digitalWrite(13, HIGH);\n}\n');

  const line = page.locator('.view-line', { hasText: 'digitalWrite(13, HIGH);' }).first();
  const box = await line.boundingBox();
  expect(box).not.toBeNull();
  const x = (box?.x ?? 0) + 40;
  const y = (box?.y ?? 0) + (box?.height ?? 0) / 2;
  await page.mouse.move(x, y);
  await page.mouse.move(x + 1, y);

  const hover = page.locator('.monaco-hover');
  await expect(hover).toBeVisible();
  await expect(hover).toContainText('void digitalWrite(uint8_t pin, uint8_t value)');
  await expect(hover).toContainText('Drives a digital pin HIGH or LOW.');
});
