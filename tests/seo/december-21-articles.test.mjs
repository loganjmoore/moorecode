import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const batch = JSON.parse(read('docs/seo-articles-2026-12-21.json'));
const decode = text => text.replace(/&#(?:x([\da-f]+)|(\d+));/gi, (_, hex, dec) => String.fromCodePoint(parseInt(hex || dec, hex ? 16 : 10)))
  .replaceAll('&quot;', '"').replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>');
const plain = text => decode(text.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const normalize = text => plain(text).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const graph = html => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
const sitemap = read('sitemap.xml');
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
const feed = [...read('feed.xml').matchAll(/<item>([\s\S]*?)<\/item>/g)].map(m => m[1]);
const feedUrls = feed.map(item => item.match(/<link>([^<]+)<\/link>/)[1]);
const index = read('blog/index.html');
const posts = graph(index).find(n => n['@type'] === 'Blog').blogPost;
const newPaths = batch.articles.map(a => `blog/${a.slug}.html`);
const before = new Set(batch.existingInventory.filter(x => x.path.startsWith('blog/') && x.path !== 'blog/index.html').map(x => x.path));
assert.equal(before.size, 70);
assert.equal(batch.articles.length, 100);
const after = readdirSync(new URL('blog/', root)).filter(x => x.endsWith('.html') && x !== 'index.html').map(x => `blog/${x}`);
assert.equal(after.length, 196);
const december27 = [
  'why-i-prefer-flat-monthly-pricing',
  'why-my-saas-trials-require-a-card',
  'when-bot-clicks-ate-ad-spend',
  'customers-should-get-paid-inside-the-product',
  'a-small-software-tool-does-not-need-to-become-everything',
  'what-i-am-doing-so-ai-search-can-find-my-websites',
  'why-i-build-software-for-specific-businesses',
  'why-change-orders-deserve-their-own-tool',
  'building-software-from-southside-alabama',
  'money-software-should-be-easy-to-understand',
  'directory-listings-are-boring-work-worth-doing-carefully',
  'what-shipped-means-to-me-as-a-solo-developer',
  '3d-print-file-types-stl-3mf-step',
  '3d-printing-services-read-a-quote-line-by-line',
  '3d-printer-software-cad-slicer-firmware-host',
  '3d-resin-printer-checklist-before-you-buy',
  'how-much-are-3d-printers-pricing-mistakes',
  '3d-printer-program-prusaslicer-cura-orcaslicer-compared',
].map((slug) => 'blog/' + slug + '.html');
// AI news posts in feed order (newest first by publish date)
const aiNewsFeedOrder = [
  'grok-5-beta-what-it-means-for-indie-developers',
  'google-gemini-4-code-stolen-what-we-know',
  'gpt-6-3-astra-what-it-means-for-indie-developers',
  'claude-opus-5-6-3d-builds-and-what-i-noticed',
  'open-source-ai-models-you-can-run-locally-december-2026',
  'gemini-helium-and-google-ai-year-in-review',
  'ai-coding-tools-in-2026-what-actually-works',
  'ai-automation-for-small-businesses-practical-examples',
];
const aiNews = aiNewsFeedOrder.map((slug) => 'blog/' + slug + '.html');
assert.deepEqual(after.filter(x => !before.has(x)).sort(), [...newPaths, ...december27, ...aiNews].sort());
assert.equal(new Set(urls).size, urls.length);
assert.equal(feed.length, 196);
// AI news posts are newest so they come first in the feed
const aiNewsUrls = aiNews.map(path => `https://moorecode.com/${path}`);
const newPathUrls = newPaths.map(path => `https://moorecode.com/${path}`);
assert.deepEqual(feedUrls.slice(0, aiNewsUrls.length), aiNewsUrls);
assert.deepEqual(feedUrls.slice(aiNewsUrls.length, aiNewsUrls.length + newPathUrls.length), newPathUrls);
assert.equal(posts.length, 196);

const titles = new Set(), headings = new Set(), canonicals = new Set(), paragraphs = new Map();
for (const { path: filePath } of batch.existingInventory) {
  const html = read(filePath);
  titles.add(normalize(html.match(/<title>(.*?)<\/title>/s)?.[1] || ''));
  headings.add(normalize(html.match(/<h1[^>]*>(.*?)<\/h1>/s)?.[1] || ''));
  canonicals.add(html.match(/rel="canonical" href="([^"]+)"/)?.[1]);
  const prose = html.match(/<section class="prose">([\s\S]*?)<\/section>/)?.[1] || '';
  for (const m of prose.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)) {
    const p = plain(m[1]);
    if (p.split(' ').length >= 30) paragraphs.set(p, filePath);
  }
}
const counts = [];
for (const [i, article] of batch.articles.entries()) {
  const path = newPaths[i], url = `https://moorecode.com/${path}`, html = read(path);
  const title = plain(html.match(/<title>(.*?)<\/title>/s)[1]);
  const h1s = [...html.matchAll(/<h1[^>]*>(.*?)<\/h1>/gs)];
  assert.equal(h1s.length, 1, path);
  assert.equal(plain(h1s[0][1]), article.title);
  assert.ok(!titles.has(normalize(title)), `Duplicate title: ${path}`);
  assert.ok(!headings.has(normalize(article.title)), `Duplicate H1: ${path}`);
  assert.ok(!canonicals.has(url), `Duplicate canonical: ${path}`);
  titles.add(normalize(title)); headings.add(normalize(article.title)); canonicals.add(url);
  assert.equal((html.match(/rel="canonical"/g) || []).length, 1);
  assert.ok(html.includes(`rel="canonical" href="${url}"`));
  assert.doesNotMatch(html, /—|lorem ipsum|\bTODO\b|\bTBD\b|noindex/);
  const body = html.match(/<section class="prose">([\s\S]*?)<\/section>/)[1];
  assert.equal((html.match(/<section class="prose">/g) || []).length, 1);
  assert.match(body.trim(), /^(?:<nav class="toc"[^>]*>[\s\S]*?<\/nav>\s*)?(?:<img[^>]*>\s*)?<p class="lede">/);
  const count = plain(body).match(/\b[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*\b/gu).length;
  assert.ok(count >= 600 && count <= 1000, `${path}: ${count} words`);
  counts.push(count);
  assert.ok((body.match(/<h2[^>]*>/g) || []).length >= 4, path);
  assert.match(body, /<ul>[\s\S]*?<li>/);
  for (const m of body.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)) {
    const paragraph = plain(m[1]);
    if (paragraph.split(' ').length < 30) continue;
    assert.ok(!paragraphs.has(paragraph), `${path} repeats a substantial paragraph from ${paragraphs.get(paragraph)}`);
    paragraphs.set(paragraph, path);
  }
  const nodes = graph(html), post = nodes.find(n => n['@type'] === 'BlogPosting');
  assert.equal(post.headline, article.title);
  assert.equal(post.description, article.description);
  assert.equal(post.url, url); assert.equal(post.mainEntityOfPage, url);
  assert.equal(post.datePublished, '2026-12-21'); assert.equal(post.dateModified, '2026-12-21');
  const faq = nodes.find(n => n['@type'] === 'FAQPage').mainEntity;
  assert.ok(faq.length >= 3);
  const visible = [...body.matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/gs)].map(m => [plain(m[1]), plain(m[2])]);
  assert.deepEqual(visible, faq.map(q => [q.name, q.acceptedAnswer.text]));
  assert.ok(index.includes(`href="/${path}"`));
  assert.equal(posts.filter(p => p['@id'] === url + '#post').length, 1);
  assert.equal(urls.filter(u => u === url).length, 1);
  assert.ok(sitemap.includes(`<loc>${url}</loc><lastmod>2026-12-21</lastmod>`));
  assert.ok(read('llms.txt').includes(`](${url})`));
  assert.match(feed[aiNewsUrls.length + i], /<pubDate>Mon, 21 Dec 2026 12:00:00 \+0000<\/pubDate>/);
}

// Crawl every public HTML page, including link fragments and local asset references.
let links = 0;
for (const url of urls) {
  const pathname = new URL(url).pathname;
  const file = pathname.endsWith('/') ? pathname + 'index.html' : pathname;
  const html = read(file.slice(1));
  for (const m of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    const target = new URL(decode(m[1]), url);
    if (target.origin !== 'https://moorecode.com') continue;
    const local = decodeURIComponent(target.pathname).replace(/^\//, '');
    const destination = new URL(local.endsWith('/') || !local ? local + 'index.html' : local, root);
    assert.ok(existsSync(destination), `${url}: broken ${target.href} (${fileURLToPath(destination)})`);
    if (target.hash && destination.pathname.endsWith('.html')) {
      const body = readFileSync(destination, 'utf8');
      const fragment = decodeURIComponent(target.hash.slice(1));
      assert.ok([...body.matchAll(/\b(?:id|name)=["']([^"']+)["']/g)].some(x => decode(x[1]) === fragment), `${url}: missing fragment ${target.href}`);
    }
    links++;
  }
}
console.log(`December 21: exactly 100 new articles; ${Math.min(...counts)}-${Math.max(...counts)} words; unique titles/H1s/canonicals; FAQs and discovery verified; ${links} internal links/assets checked.`);
