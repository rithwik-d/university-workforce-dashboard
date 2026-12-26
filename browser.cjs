const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 960 },
      deviceScaleFactor: 1.5,
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(pathToFileURL(__dirname + '/build/index.html').href);
    assert.equal(await page.locator('tbody tr').count(), 6);
    assert.equal(await page.locator('.card strong').first().innerText(), '216');
    assert.equal(await page.locator('#status').innerText(), '72 of 72 reports balanced');
    await page.screenshot({ path: 'preview.png', fullPage: true });
    await page.selectOption('#dept', 'Finance');
    await page.selectOption('#month', '2025-09');
    await page.selectOption('#measure', 'fte');
    assert.equal(await page.locator('tbody tr').count(), 1);
    assert.equal(await page.locator('#chart circle').count(), 9);
    const download = page.waitForEvent('download');
    await page.click('#export');
    const csv = fs
      .readFileSync(await (await download).path(), 'utf8')
      .trim()
      .split(/\r?\n/);
    assert.equal(csv.length, 10);
    assert(csv.slice(1).every((r) => r.includes('Finance')));
    await page.setViewportSize({ width: 390, height: 820 });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
