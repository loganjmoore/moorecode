#!/usr/bin/env node
// Builds the /help center from help/help.json-free source content/help.json and keeps sitemap.xml in sync.
// Static output, no dependencies. Run: node scripts/build-help.mjs  (--check fails if output is stale)
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const WEB = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://moorecode.com';
const HELP = '/help';
const help = JSON.parse(readFileSync(join(WEB, 'docs', 'help.json'), 'utf8'));
const ORG = { '@type': 'Person', name: 'Logan Moore', url: SITE + '/' };
const CONTACT_HTML = 'Use the <a href="/contact.html">MooreCode contact page</a>, or email <a href="mailto:loganjmoore@gmail.com">loganjmoore@gmail.com</a>.';

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ld = (o) => '<script type="application/ld+json">' + JSON.stringify(o).replace(/</g, "\\u003c") + "<\/script>";
const PUBLISHED = help.published || "2026-12-16";
const UPDATED_LABEL = new Date(PUBLISHED + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const bySlug = new Map(help.articles.map((a) => [a.slug, a]));
const categories = [...new Set(help.articles.map((a) => a.category))];
function validate() {
  const banned = /free trial|no card|no credit card|without a card|free plan/i;
  const seen = new Set();
  for (const a of help.articles) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(a.slug)) throw new Error("bad slug " + a.slug);
    if (seen.has(a.slug)) throw new Error("duplicate slug " + a.slug);
    seen.add(a.slug);
    const text = JSON.stringify(a);
    if (banned.test(text)) throw new Error("banned phrase in " + a.slug);
    for (const r of a.related || []) if (!bySlug.has(r)) throw new Error(a.slug + " links missing related " + r);
  }
}
function articleBody(a) {
  const steps = (a.steps || []).map((s) => "<li>" + esc(s) + "</li>").join("");
  const tips = (a.tips || []).map((s) => "<li>" + esc(s) + "</li>").join("");
  const faq = (a.faq || []).map((f) => "<h3>" + esc(f.q) + "</h3><p>" + esc(f.a) + "</p>").join("");
  const related = (a.related || []).map((r) => '<li><a href="' + HELP + "/" + r + '/">' + esc(bySlug.get(r).title) + "</a></li>").join("");
  return '<p class="help-summary">' + esc(a.summary) + "</p>"
    + (steps ? "<h2>Steps</h2><ol>" + steps + "</ol>" : "")
    + (tips ? "<h2>Practical tips</h2><ul>" + tips + "</ul>" : "")
    + (faq ? "<h2>Common questions</h2>" + faq : "")
    + (related ? "<h2>Related articles</h2><ul>" + related + "</ul>" : "")
    + "<h2>Need more help?</h2><p>" + CONTACT_HTML + "</p>";
}
function articleLd(a) {
  const url = SITE + HELP + "/" + a.slug + "/";
  const out = [
    { "@context": "https://schema.org", "@type": "Article", headline: a.title, description: a.description, url, mainEntityOfPage: url, datePublished: PUBLISHED, dateModified: PUBLISHED, articleSection: a.category, author: ORG, publisher: ORG },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: "Help center", item: SITE + HELP + "/" },
      { "@type": "ListItem", position: 3, name: a.title, item: url } ] },
  ];
  if ((a.faq || []).length) out.push({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: a.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) });
  return out;
}
function hubBody() {
  return '<p class="help-summary">' + esc(help.hubDescription) + "</p>" + categories.map((c) => "<h2>" + esc(c) + "</h2><ul>" + help.articles.filter((a) => a.category === c).map((a) => '<li><a href="' + HELP + "/" + a.slug + '/">' + esc(a.title) + "</a><br><span>" + esc(a.description) + "</span></li>").join("") + "</ul>").join("")
    + "<h2>Need more help?</h2><p>" + CONTACT_HTML + "</p>";
}
function hubLd() {
  const url = SITE + HELP + "/";
  return [
    { "@context": "https://schema.org", "@type": "CollectionPage", name: help.hubTitle, description: help.hubDescription, url, publisher: ORG, mainEntity: { "@type": "ItemList", itemListElement: help.articles.map((a, i) => ({ "@type": "ListItem", position: i + 1, url: SITE + HELP + "/" + a.slug + "/", name: a.title })) } },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [ { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" }, { "@type": "ListItem", position: 2, name: "Help center", item: url } ] },
  ];
}
const helpPaths = () => [HELP + "/", ...help.articles.map((a) => HELP + "/" + a.slug + "/")];

const fullTitle = (t) => {
  if (/Help Center/.test(t)) return t;
  const full = t + ' | MooreCode Help';
  // Drop the help suffix when it would push the title past 60 characters.
  return full.length <= 60 || t.length > 60 ? full : t;
};
const PAGE_PHOTOS = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'page-photos.json'), 'utf8'));
function pagePhoto(path) {
  let key = path;
  while (key.length > 1 && key.endsWith('/')) key = key.slice(0, -1);
  const index = PAGE_PHOTOS.pages[key];
  if (index === undefined) return '';
  const p = PAGE_PHOTOS.images[index];
  return '<figure class="page-photo" style="margin:1.75rem auto;width:100%;max-width:48rem"><img src="' + esc(p.src) + '" alt="' + esc(p.alt) + '" width="' + p.width + '" height="' + p.height + '" loading="lazy" decoding="async" style="display:block;width:100%;height:auto;border-radius:12px;margin:0" /></figure>';
}
function page({ title, description, path, body, lds, back }) {
  return '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />\n'
  + '<title>' + esc(fullTitle(title)) + '</title>\n'
  + '<meta name="description" content="' + esc(description) + '" />\n'
  + '<link rel="canonical" href="' + SITE + path + '" /><meta name="robots" content="index, follow" /><meta name="theme-color" content="#0b0c10" /><link rel="icon" type="image/svg+xml" href="/favicon.svg" />\n'
  + '<link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin /><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" media="print" onload="this.media=\'all\'" /><link rel="stylesheet" href="/style.css" /><link rel="alternate" type="application/rss+xml" title="moorecode" href="/feed.xml" />\n'
  + '<meta property="og:title" content="' + esc(title) + '" /><meta property="og:description" content="' + esc(description) + '" /><meta property="og:type" content="article" /><meta property="og:url" content="' + SITE + path + '" />\n'
  + lds.map(ld).join('\n') + '\n'
  + '<script src="/navigation.js" defer><\/script><script defer src="/posthog-web.js"><\/script>\n</head>\n<body>\n'
  + '<header class="nav"><a class="brand" href="/"><span class="brand-mark">M</span><span class="brand-text">moorecode</span></a><button class="nav-toggle" type="button" aria-label="Toggle menu" aria-controls="navlinks" aria-expanded="false"><span></span><span></span><span></span></button><nav class="nav-links" id="navlinks"><a href="/">Home</a><a href="/projects.html">Projects</a><a href="/consulting.html">Consulting</a><a href="/hobbies.html">Hobbies</a><a href="/youtube.html">YouTube</a><a href="/about.html">About</a><a href="/blog/">Blog</a><a href="/contact.html">Contact</a></nav></header>\n'
  + '<main><article>\n<header class="post-head"><p class="post-meta">' + back + ' · Help center · Updated ' + UPDATED_LABEL + '</p><h1>' + esc(title) + '</h1></header>\n<section class="prose">' + pagePhoto(path) + body + '</section>\n</article></main>\n'
  + '<footer><p>&copy; <span id="year"></span> Logan Moore, moorecode.com</p><div class="foot-links"><a href="/help/">Help</a><a href="mailto:loganjmoore@gmail.com">loganjmoore@gmail.com</a><a href="https://github.com/loganjmoore" target="_blank" rel="noopener">GitHub</a></div><address style="font-style: normal; font-size: 14px; line-height: 1.6; margin-top: 16px;"><strong>Mailing address</strong><br />3060 Mercer University Dr Ste 110<br />Atlanta, GA 30341</address></footer><script>document.getElementById(\'year\').textContent=new Date().getFullYear();<\/script>\n</body></html>\n';
}

const originalPage = page;
function designedPage(args) {
  let output = originalPage(args);
  output = output.replace('<a class="brand" href="/"><span class="brand-mark">M</span><span class="brand-text">moorecode</span></a>', "<a class=\"brand\" href=\"/\" aria-label=\"moorecode home\"><img src=\"/assets/brand/moorecode-logo.svg\" alt=\"moorecode\" width=\"188\" height=\"39\" /></a>");
  output = output.replace('<footer>', "<footer>\n  <div class=\"footer-brand\"><a class=\"brand\" href=\"/\" aria-label=\"moorecode home\"><img src=\"/assets/brand/moorecode-logo.svg\" alt=\"moorecode\" width=\"188\" height=\"39\" /></a><p>Useful software and hands-on projects by Logan Moore, in Southside, Alabama.</p></div>\n  <nav class=\"footer-nav\" aria-label=\"Footer navigation\"><a href=\"/projects.html\">Projects</a><a href=\"/blog/\">Blog</a><a href=\"/ai-news/\">AI News</a><a href=\"/hobbies.html\">Hobbies</a><a href=\"/youtube.html\">YouTube</a><a href=\"/consulting.html\">Consulting</a><a href=\"/about.html\">About</a><a href=\"/contact.html\">Contact</a></nav>\n ");
  const head = "<link rel=\"icon\" type=\"image/svg+xml\" href=\"/favicon.svg?v=fold\" />\n<link rel=\"apple-touch-icon\" sizes=\"180x180\" href=\"/apple-touch-icon.png?v=fold\" />\n<meta property=\"og:image\" content=\"https://moorecode.com/assets/brand/og-image.png\" />\n\n<meta property=\"og:image:alt\" content=\"moorecode, Logan Moore&#x27;s site for indie apps, software consulting, and hands-on projects.\" />\n<meta name=\"twitter:image\" content=\"https://moorecode.com/assets/brand/og-image.png\" />";
  output = output.replace('<link rel="icon" type="image/svg+xml" href="/favicon.svg" />', head);
  output = output.replace('<meta name="theme-color" content="#0b0c10" />', '<meta name="theme-color" content="#151715" />');
  // Keep independently added analytics or protection scripts in the page head.
  const relative = args.path.slice(1) + 'index.html';
  const existingPath = join(WEB, relative);
  if (existsSync(existingPath)) {
    const existingHead = readFileSync(existingPath, 'utf8').split('</head>')[0];
    for (const match of existingHead.matchAll(/<script\b[^>]*>[\s\S]*?<\/script>/gi)) {
      const tag = match[0];
      const retainedScript = /click[\s_-]*shield/i.test(tag)
        || /\sid=(["'])moore-analytics-config\1/i.test(tag)
        || /\ssrc=(["'])\/moore-product-analytics\.js\1/i.test(tag);
      if (retainedScript && !output.includes(tag)) output = output.replace('</head>', tag + '\n</head>');
    }
  }
  return output;
}

validate();
const out = new Map();
out.set('help/index.html', designedPage({ title: help.hubTitle, description: help.hubDescription, path: HELP + '/', body: hubBody(), lds: hubLd(), back: '<a href="/">Home</a>' }));
for (const a of help.articles) out.set('help/' + a.slug + '/index.html', designedPage({ title: a.title, description: a.description, path: HELP + '/' + a.slug + '/', body: articleBody(a), lds: articleLd(a), back: '<a href="/help/">All help articles</a>' }));
const smPath = join(WEB, 'sitemap.xml');
const sm = readFileSync(smPath, 'utf8').split('\n').filter((l) => !l.includes(SITE + HELP + '/'));
const close = sm.findIndex((l) => l.trim() === '</urlset>');
sm.splice(close, 0, ...helpPaths().map((p) => '  <url><loc>' + SITE + p + '</loc><lastmod>' + PUBLISHED + '</lastmod></url>'));
out.set('sitemap.xml', sm.join('\n'));

function withHelpLlms(text) {
  const base = text.replace(/\n## Help center\n[\s\S]*$/, "").replace(/\n*$/, "\n");
  const lines = ["- [" + fullTitle(help.hubTitle) + "](" + SITE + HELP + "/): " + help.hubDescription, ...help.articles.map((a) => "- [" + fullTitle(a.title) + "](" + SITE + HELP + "/" + a.slug + "/): " + a.description)];
  return base + "\n## Help center\n\n" + lines.join("\n") + "\n";
}
out.set("llms.txt", withHelpLlms(readFileSync(join(WEB, "llms.txt"), "utf8")));
if (process.argv.includes('--check')) {
  const stale = [...out].filter(([f, c]) => !existsSync(join(WEB, f)) || readFileSync(join(WEB, f), 'utf8') !== c).map(([f]) => f);
  if (stale.length) { console.error('Stale help output: ' + stale.slice(0, 10).join(', ')); process.exit(1); }
  console.log('Verified ' + help.articles.length + ' help articles and sitemap.');
  process.exit(0);
}
// Regenerating current help must preserve previously published or hand-written
// routes. An accepted consolidation needs its own explicit migration.
for (const [f, c] of out) { mkdirSync(dirname(join(WEB, f)), { recursive: true }); writeFileSync(join(WEB, f), c); }
console.log('Built ' + help.articles.length + ' help articles, help hub, sitemap.');
