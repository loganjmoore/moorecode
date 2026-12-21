import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

// Browser tooling stays outside the dependency-free public site.
assert.ok(process.env.PLAYWRIGHT_ENTRY, 'Set PLAYWRIGHT_ENTRY to an installed Playwright entry point');
const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_ENTRY));
const root = new URL('../', import.meta.url);
const batch = JSON.parse(await readFile(new URL('docs/seo-articles-2026-12-21.json', root), 'utf8'));
const origin = 'http://127.0.0.1:4173';
const evidence = new URL('docs/seo-evidence-2026-12-21/', root);
await mkdir(evidence, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];
const representatives = [...new Set(batch.articles.map(a => a.category))].map(category => batch.articles.find(a => a.category === category));
try {
  for (const width of [390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    await context.route('**/*', route => {
      const request = route.request();
      return request.method() === 'GET' && new URL(request.url()).origin === origin ? route.continue() : route.abort();
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    assert.equal((await page.goto(origin + '/blog/')).status(), 200);
    await page.getByRole('button', { name: 'No thanks', exact: true }).click();
    assert.equal(await page.locator('.post-card').count(), 170);
    await page.screenshot({ path: new URL(`index-${width}.png`, evidence).pathname });
    const first = batch.articles[0];
    await page.locator('.blog-list').getByRole('link', { name: first.title, exact: true }).click();
    await page.waitForURL(`${origin}/blog/${first.slug}.html`);
    for (const article of batch.articles) {
      const path = `/blog/${article.slug}.html`;
      assert.equal((await page.goto(origin + path)).status(), 200, path);
      assert.equal(await page.locator('h1').count(), 1, path);
      assert.equal(await page.locator('h1').innerText(), article.title, path);
      assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), 'https://moorecode.com' + path);
      assert.ok(await page.locator('.prose h3').count() >= 3, path);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${path} overflows ${width}px`);
      if (representatives.some(a => a.slug === article.slug)) {
        await page.screenshot({ path: new URL(`${article.slug}-${width}.png`, evidence).pathname });
        await page.locator('.prose h3').first().scrollIntoViewIfNeeded();
        await page.screenshot({ path: new URL(`${article.slug}-faq-${width}.png`, evidence).pathname });
      }
      results.push({ path, width, status: 200, h1: article.title, canonical: 'https://moorecode.com' + path, overflow: false });
    }
    assert.deepEqual(errors, []);
    await context.close();
  }
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 900 } });
  const page = await context.newPage();
  for (const article of representatives) {
    assert.equal((await page.goto(`${origin}/blog/${article.slug}.html`)).status(), 200);
    assert.equal(await page.locator('h1').innerText(), article.title);
    assert.ok(await page.locator('.prose h3').count() >= 3);
    await page.getByRole('link', { name: 'Browse all MooreCode articles', exact: true }).click();
    await page.waitForURL(origin + '/blog/');
  }
  await context.close();
  await writeFile(new URL('browser-results.json', evidence), JSON.stringify({ origin, pages: 100, viewportChecks: results.length, javaScriptDisabledChecks: representatives.length, results }, null, 2) + '\n');
  console.log(`PASS: ${results.length} rendered URL/metadata/overflow checks, ${representatives.length} JavaScript-disabled reading journeys, and index navigation.`);
} finally {
  await browser.close();
}
