import { strict as assert } from 'node:assert';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const batch = JSON.parse(read('docs/seo-articles-2026-12-20.json'));
const nextBatch = JSON.parse(read('docs/seo-articles-2026-12-21.json'));
const nextPaths = nextBatch.articles.map(({ slug }) => `blog/${slug}.html`);
assert.equal(nextPaths.length, 100, 'The December 21 batch adds exactly 100 articles');
const decode = (text) => text.replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>');
const plain = (text) => decode(text.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const normalized = (text) => plain(text).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const graph = (html) => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
const existing = batch.existingInventory.filter(({ path }) => !path.endsWith('/index.html'));
const existingBlog = existing.filter(({ path }) => path.startsWith('blog/'));
assert.equal(existingBlog.length, 20);
assert.equal(batch.existingBlogCount, existingBlog.length);
assert.equal(batch.articles.length, 50);
const newPaths = batch.articles.map(({ slug }) => `blog/${slug}.html`);
assert.equal(new Set(newPaths).size, 50, 'New slugs must be unique');
const oldPaths = new Set(existingBlog.map(({ path }) => path));
const actualNew = readdirSync(new URL('blog/', root)).filter((file) => file.endsWith('.html') && file !== 'index.html')
  .map((file) => `blog/${file}`).filter((path) => !oldPaths.has(path));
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
const aiNews = [
  'grok-5-beta-what-it-means-for-indie-developers',
  'ai-automation-for-small-businesses-practical-examples',
  'ai-coding-tools-in-2026-what-actually-works',
  'claude-opus-5-6-3d-builds-and-what-i-noticed',
  'gemini-helium-and-google-ai-year-in-review',
  'gpt-6-3-astra-what-it-means-for-indie-developers',
  'open-source-ai-models-you-can-run-locally-december-2026',
  'google-gemini-4-code-stolen-what-we-know',
].map((slug) => 'blog/' + slug + '.html');
assert.deepEqual(actualNew.sort(), [...newPaths, ...nextPaths, ...december27, ...aiNews].sort(), 'Recorded batches must account for every added blog article');
const titles = new Set(existing.map(({ title }) => normalized(title)));
const slugs = new Set(existing.map(({ path }) => path.startsWith('help/') ? path.split('/')[1] : path.split('/').at(-1).replace(/\.html$/, '')));
const index = read('blog/index.html');
const blog = graph(index).find((node) => node['@type'] === 'Blog');
assert.equal(blog.blogPost.length, 196);
const feed = read('feed.xml');
const feedItems = [...feed.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((match) => match[1]);
assert.equal(feedItems.length, 196);
const feedUrls = feedItems.map((item) => item.match(/<link>([^<]+)<\/link>/)[1]);
assert.equal(new Set(feedUrls).size, 196);
const december20Start = aiNews.length + nextPaths.length;
const newPathUrls = newPaths.map((path) => `https://moorecode.com/${path}`);
assert.deepEqual(feedUrls.slice(december20Start, december20Start + newPathUrls.length), newPathUrls);
const sitemap = read('sitemap.xml');
const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
assert.equal(locations.length, new Set(locations).size, 'No duplicate sitemap URLs');
const llms = read('llms.txt');
const paragraphs = new Map();
const counts = [];

for (const article of batch.articles) {
  const { slug, title, description } = article;
  assert.match(slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  assert.ok(!slugs.has(slug), `Duplicate existing slug: ${slug}`);
  assert.ok(!titles.has(normalized(title)), `Duplicate title: ${title}`);
  slugs.add(slug);
  titles.add(normalized(title));
  const path = `blog/${slug}.html`;
  const url = `https://moorecode.com/${path}`;
  const html = read(path);
  assert.equal(decode(html.match(/<h1>(.*?)<\/h1>/)[1]), title);
  assert.equal((html.match(/<h1>/g) || []).length, 1);
  assert.equal(decode(html.match(/<meta name="description" content="([^"]+)"/)[1]), description);
  assert.ok(html.includes(`<link rel="canonical" href="${url}"`));
  assert.ok(html.includes(`<meta property="og:url" content="${url}"`));
  assert.doesNotMatch(html, /noindex|TODO|lorem ipsum|undefined/i);
  assert.ok(html.includes('href="/style.css"'));
  assert.ok(html.includes('src="/navigation.js"'));
  assert.ok(html.includes('src="/posthog-web.js"'));
  assert.ok(html.includes('href="/feed.xml"'));
  const body = html.match(/<section class="prose">([\s\S]*?)<\/section>/)[1];
  // Author box may appear between prose section and article close
  assert.match(html, /<section class="prose">[\s\S]*?<\/section>\s*(?:<aside class="related-posts"[^>]*>[\s\S]*?<\/aside>\s*)?(?:<nav class="prev-next"[^>]*>[\s\S]*?<\/nav>\s*)?(?:<aside class="author-box"[^>]*>[\s\S]*?<\/aside>\s*)?<\/article>/, `${slug}: all article content must stay inside its topic-specific prose section`);
  assert.equal((html.match(/<section class="prose">/g) || []).length, 1);
  assert.equal((html.match(/<\/section>/g) || []).length, 1, `${slug}: unexpected appended section`);
  assert.match(body.trim(), /^(?:<nav class="toc"[^>]*>[\s\S]*?<\/nav>\s*)?(?:<img[^>]*>\s*)?<p class="lede">/);
  assert.ok((body.match(/<h2[^>]*>/g) || []).length >= 4);
  assert.match(body, /<ul>[\s\S]*?<li>/);
  const wordCount = plain(body).match(/\b[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*\b/gu).length;
  assert.ok(wordCount >= 450 && wordCount <= 800, `${slug}: ${wordCount} words`);
  counts.push(wordCount);
  for (const [, paragraph] of body.matchAll(/<p(?: class="lede")?>([\s\S]*?)<\/p>/g)) {
    const text = plain(paragraph);
    if (text.split(' ').length < 30) continue;
    assert.ok(!paragraphs.has(text), `${slug} repeats a substantial paragraph from ${paragraphs.get(text)}`);
    paragraphs.set(text, slug);
  }
  const nodes = graph(html);
  const post = nodes.find((node) => node['@type'] === 'BlogPosting');
  assert.equal(post.headline, title);
  assert.equal(post.description, description);
  assert.equal(post.url, url);
  assert.equal(post.mainEntityOfPage, url);
  assert.equal(post.datePublished, batch.published);
  assert.equal(post.dateModified, batch.published);
  const faq = nodes.find((node) => node['@type'] === 'FAQPage');
  assert.ok(faq.mainEntity.length >= 2);
  const visibleQuestions = [...body.matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/gs)].map((m) => [plain(m[1]), plain(m[2])]);
  assert.deepEqual(visibleQuestions, faq.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]));
  assert.ok(index.includes(`href="/${path}"`));
  assert.equal(blog.blogPost.filter((item) => item['@id'] === `${url}#post`).length, 1);
  assert.ok(feedUrls.includes(url));
  assert.ok(sitemap.includes(`<loc>${url}</loc><lastmod>${batch.published}</lastmod>`));
  assert.ok(llms.includes(`](${url})`));
}
console.log(`New article contract passed: 50 new, 20 existing blog posts; ${Math.min(...counts)}–${Math.max(...counts)} words; unique titles/slugs, visible FAQs, metadata, index, RSS, sitemap, and llms.txt verified.`);
