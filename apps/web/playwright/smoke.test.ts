import { test, expect, type Page } from '@playwright/test';

const errors: string[] = [];

function watch(page: Page) {
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') {
      errors.push(`${msg.type()}: ${msg.text()}`);
    }
  });
  page.on('pageerror', (err) => errors.push(String(err)));
}

test.beforeEach(() => {
  errors.length = 0;
});

test.afterEach(() => {
  expect(errors, errors.join('\n')).toEqual([]);
});

test('layout shell renders all regions', async ({ page }) => {
  watch(page);
  await page.goto('/');
  await expect(page).toHaveTitle(/WorkBench/);

  for (const name of ['File', 'Find', 'Execute', 'Options', 'Configure', 'Updates', 'Windows', 'Help']) {
    await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
  }

  await expect(page.getByRole('img', { name: 'Arduino Uno board' })).toBeVisible();
  await expect(page.getByText('PUSH').first()).toBeVisible();
  await expect(page.getByText('SERIAL').first()).toBeVisible();
  await expect(page.getByText('FUNCGEN').first()).toBeVisible();

  await expect(page.getByText('AREF', { exact: true })).toBeVisible();
  await expect(page.getByText('IOREF', { exact: true })).toBeVisible();
  await expect(page.getByText('ATmega328P')).toBeVisible();

  await expect(page.getByText('count= 18')).toBeVisible();

  // All 25 demo tiles are present.
  await expect(page.locator('[data-tile-id]')).toHaveCount(25);

  // Demo connection lines are drawn from the demo pins.
  await expect(page.locator('svg path[stroke-width="1.1"]')).toHaveCount(11);

  await page.screenshot({ path: 'artifacts/workspace-1440.png', fullPage: false });
});

test('menus open and close', async ({ page }) => {
  watch(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Execute', exact: true }).click();
  await expect(page.getByText('Run', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByText('Run', { exact: true })).toHaveCount(0);
});

test('windows menu toggles the serial monitor', async ({ page }) => {
  watch(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Windows', exact: true }).click();
  await page.getByRole('button', { name: 'Toggle serial monitor', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Collapse serial monitor' })).toBeVisible();
});

test('push tile toggles state', async ({ page }) => {
  watch(page);
  await page.goto('/');
  const pushTile = page.locator('[data-tile-id="push01"]');
  const indicator = pushTile.getByRole('button', { name: 'OFF' });
  await expect(indicator).toBeVisible();
  await indicator.click();
  await expect(pushTile.getByRole('button', { name: 'ON' })).toBeVisible();
});

test('pin picker changes a badge binding', async ({ page }) => {
  watch(page);
  await page.goto('/');
  const badge = page.locator('[data-badge-id="led04a-0"]');
  await expect(badge).toHaveText('04');
  await badge.click();
  await page.getByRole('option', { name: '09', exact: true }).click();
  await expect(badge).toHaveText('04');
  await expect(badge).toHaveAttribute('title', /D9/);
});

test('potentiometer slider moves', async ({ page }) => {
  watch(page);
  await page.goto('/');
  const slider = page.locator('[data-tile-id="pot1"] input[type="range"]');
  await slider.fill('512');
  await expect(page.locator('[data-tile-id="pot1"]')).toContainText('512');
});

test('serial card expands and sends', async ({ page }) => {
  watch(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Expand serial monitor' }).click();
  await expect(page.getByRole('button', { name: 'Collapse serial monitor' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Serial input' }).fill('hello');
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.locator('button[title="Serial Monitor"]')).toHaveText('hello');
});

test('small screens show the laptop hint banner', async ({ page }) => {
  watch(page);
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.goto('/');
  await expect(page.getByText('Best on a laptop or larger screen')).toBeVisible();
  await page.screenshot({ path: 'artifacts/workspace-1100-banner.png', fullPage: false });
});

test('renders at 1280x800', async ({ page }) => {
  watch(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.screenshot({ path: 'artifacts/workspace-1280.png', fullPage: false });
  const scrollWidth = await page.evaluate(() => document.body.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(1280);
  await expect(page.getByText('Best on a laptop or larger screen')).toBeHidden();
});

test('renders at 1920x1080', async ({ page }) => {
  watch(page);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/');
  await page.screenshot({ path: 'artifacts/workspace-1920.png', fullPage: false });
  const scrollWidth = await page.evaluate(() => document.body.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(1920);
});
