#!/usr/bin/env node
// Builds blog cover art, redesigned blog listing cards, post hero images, and the RSS feeds.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const BLOG = path.join(ROOT, 'blog');
const COVERS = path.join(BLOG, 'covers');
fs.mkdirSync(COVERS, { recursive: true });

const decode = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').trim();
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const hash = (s) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

const topicGroup = new Map();
{
  const indexHtml = fs.readFileSync(path.join(BLOG, 'index.html'), 'utf8');
  const tm = indexHtml.slice(indexHtml.indexOf('<nav class="topic-groups"'), indexHtml.indexOf('<ul class="blog-list"'));
  for (const sec of tm.matchAll(/<section[^>]*>([\s\S]*?)<\/section>/g)) {
    const heading = (sec[1].match(/<h2[^>]*>([^<]+)/) || [])[1] || '';
    for (const l of sec[1].matchAll(/href="(\/blog\/[^"]+)"/g)) topicGroup.set(l[1], heading.trim());
  }
}
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const files = fs.readdirSync(BLOG).filter((f) => f.endsWith('.html') && f !== 'index.html').sort();
const posts = files.map((f) => {
  const html = fs.readFileSync(path.join(BLOG, f), 'utf8');
  const meta = decode((html.match(/<p class="post-meta">([\s\S]*?)<\/p>/) || [])[1] || '');
  const parts = meta.split('·').map((p) => p.trim());
  let category = parts.length >= 3 && !/^By Logan Moore$/.test(parts[parts.length - 1]) ? parts[parts.length - 1] : '';
  if (!category) category = topicGroup.get('/blog/' + f) || '';
  const date = (html.match(/"datePublished"\s*:\s*"([^"]+)"/) || [])[1];
  const title = decode((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || '');
  const desc = decode((html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '');
  const cover = (html.match(/<img class="post-cover"[^>]*src="([^"]+)"/) || [])[1] || null;
  return { file: f, slug: f.replace(/\.html$/, ''), url: '/blog/' + f, meta, dateLabel: date ? MONTHS[Number(date.slice(5, 7)) - 1] + ' ' + Number(date.slice(8, 10)) + ', ' + date.slice(0, 4) : parts[0], category, date, title, desc, cover };
});

const THEMES = {
  'Software engineering': { a: '#6ea8fe', b: '#9b8cff', label: 'SOFTWARE ENGINEERING', motif: 'code' },
  'Indie app building': { a: '#f5b942', b: '#e07a5f', label: 'INDIE APP BUILDING', motif: 'phone' },
  'Maker practice': { a: '#4fd1c5', b: '#f5b942', label: 'MAKER PRACTICE', motif: 'layers' },
  'Maker workflows': { a: '#4fd1c5', b: '#6ea8fe', label: 'MAKER WORKFLOWS', motif: 'layers' },
  'Web and practical tech': { a: '#7dd3fc', b: '#a78bfa', label: 'WEB AND PRACTICAL TECH', motif: 'browser' },
  'Product workflows': { a: '#f0abfc', b: '#f5b942', label: 'PRODUCT WORKFLOWS', motif: 'flow' },
  'Business workflows': { a: '#86efac', b: '#f5b942', label: 'BUSINESS WORKFLOWS', motif: 'flow' },
  'Consulting decisions': { a: '#fca5a5', b: '#f5b942', label: 'CONSULTING DECISIONS', motif: 'branch' },
  'Product notes': { a: '#f5b942', b: '#fca5a5', label: 'PRODUCT NOTES', motif: 'notes' },
  '': { a: '#f5b942', b: '#e07a5f', label: 'MOORECODE', motif: 'notes' },
};
function themeFor(p) {
  const base = THEMES[p.category] || THEMES[''];
  const t = { ...base };
  const printing = /3d|print|filament|resin|cad\b|slicer|nozzle/i.test(p.slug + ' ' + p.title);
  if (printing && t.motif !== 'layers') t.motif = 'layers';
  if (!p.category && printing) t.label = '3D PRINTING';
  if (!p.category && !printing) t.label = 'PROJECT NOTES';
  return t;
}
function wrap(text, max, lines) {
  const words = text.split(/\s+/);
  const out = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > max && cur) { out.push(cur); cur = w; } else cur = (cur + ' ' + w).trim();
  }
  if (cur) out.push(cur);
  if (out.length > lines) { const kept = out.slice(0, lines); kept[lines - 1] = kept[lines - 1].replace(/[\s,.:;?!]+$/, '') + '...'; return kept; }
  return out;
}
const FONT = "Inter, 'Helvetica Neue', Arial, sans-serif";
function motif(kind, a, b, seed) {
  const v = seed % 3;
  const stroke = 'stroke="' + a + '" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"';
  switch (kind) {
    case 'code': {
      const rows = [180, 120, 220, 90, 160].map((w, i) => '<rect x="' + (40 + (i % 2) * 28) + '" y="' + (80 + i * 36) + '" width="' + (w - ((seed >> i) % 40)) + '" height="14" rx="7" fill="' + (i % 3 === v ? b : '#3a4050') + '"/>').join('');
      return '<rect x="0" y="0" width="330" height="330" rx="26" fill="#14161c" stroke="#2c3140" stroke-width="3"/>'
        + '<path d="M0 50h330" stroke="#2c3140" stroke-width="3"/><circle cx="30" cy="26" r="8" fill="' + b + '"/><circle cx="56" cy="26" r="8" fill="' + a + '" opacity=".7"/><circle cx="82" cy="26" r="8" fill="#3a4050"/>'
        + rows
        + '<path d="M214 236l-26 26 26 26M262 236l26 26-26 26M250 226l-14 62" ' + stroke + '/>';
    }
    case 'phone': {
      const items = [0, 1, 2, 3].map((i) => '<rect x="104" y="' + (120 + i * 44) + '" width="' + (110 - ((seed >> i) % 3) * 18) + '" height="18" rx="9" fill="' + (i === v ? a : '#3a4050') + '"/>').join('');
      return '<rect x="70" y="0" width="190" height="330" rx="34" fill="#14161c" stroke="#2c3140" stroke-width="4"/>'
        + '<rect x="135" y="16" width="60" height="12" rx="6" fill="#2c3140"/>'
        + '<rect x="96" y="52" width="138" height="44" rx="12" fill="' + b + '" opacity=".85"/>'
        + items
        + '<circle cx="165" cy="306" r="10" fill="#2c3140"/>'
        + '<circle cx="262" cy="' + (150 + v * 40) + '" r="26" fill="' + a + '" opacity=".18"/><path d="M250 ' + (150 + v * 40) + 'l9 9 16-18" ' + stroke.replace('stroke-width="6"', 'stroke-width="5"') + '/>';
    }
    case 'layers': {
      let s = '<path d="M165 0v34" stroke="#9aa1ad" stroke-width="8" stroke-linecap="round"/><path d="M146 34h38l-10 26h-18z" fill="' + b + '"/>';
      for (let i = 0; i < 6; i++) {
        const y = 262 - i * 32;
        const w = 240 - Math.abs(i - v - 1) * 20;
        s += '<path d="M' + (165 - w / 2) + ' ' + y + 'l' + (w / 2) + ' -24 ' + (w / 2) + ' 24 -' + (w / 2) + ' 24z" fill="' + (i === 5 ? a : '#1b1e26') + '" fill-opacity="' + (i === 5 ? 0.9 : 1) + '" stroke="' + (i % 2 ? b : a) + '" stroke-width="4" stroke-linejoin="round"/>';
      }
      return s;
    }
    case 'browser': {
      const bars = [0, 1, 2].map((i) => '<rect x="28" y="' + (150 + i * 44) + '" width="' + (i === v ? 170 : 120 + ((seed >> i) % 60)) + '" height="16" rx="8" fill="' + (i === v ? a : '#3a4050') + '"/>').join('');
      return '<rect x="0" y="20" width="330" height="290" rx="22" fill="#14161c" stroke="#2c3140" stroke-width="3"/>'
        + '<path d="M0 74h330" stroke="#2c3140" stroke-width="3"/><circle cx="28" cy="47" r="7" fill="' + b + '"/><circle cx="50" cy="47" r="7" fill="' + a + '" opacity=".7"/><circle cx="72" cy="47" r="7" fill="#3a4050"/>'
        + '<rect x="96" y="37" width="200" height="20" rx="10" fill="#232734"/>'
        + '<rect x="28" y="96" width="274" height="34" rx="10" fill="' + b + '" opacity=".25"/>'
        + bars
        + '<circle cx="262" cy="214" r="34" fill="none" stroke="' + a + '" stroke-width="5"/><path d="M286 240l24 26" stroke="' + a + '" stroke-width="8" stroke-linecap="round"/>';
    }
    case 'flow': {
      const ys = [60, 165, 270];
      let s = '<path d="M70 ' + ys[0] + 'C170 ' + ys[0] + ' 150 ' + ys[1] + ' 250 ' + ys[1] + 'M250 ' + ys[1] + 'C150 ' + ys[1] + ' 170 ' + ys[2] + ' 70 ' + ys[2] + '" stroke="#3a4050" stroke-width="5" fill="none"/>';
      ys.forEach((y, i) => {
        const x = i === 1 ? 250 : 70;
        s += '<circle cx="' + x + '" cy="' + y + '" r="30" fill="#14161c" stroke="' + (i === v ? b : a) + '" stroke-width="6"/>';
        if (i === 1) s += '<rect x="96" y="' + (y - 9) + '" width="' + (100 - ((seed >> i) % 30)) + '" height="18" rx="9" fill="#3a4050"/>';
        else s += '<rect x="116" y="' + (y - 9) + '" width="' + (120 - ((seed >> i) % 30)) + '" height="18" rx="9" fill="' + (i === v ? b : '#3a4050') + '"/>';
      });
      const cy = ys[v];
      const cx = v === 1 ? 250 : 70;
      s += '<path d="M' + (cx - 12) + ' ' + cy + 'l8 9 16-18" ' + stroke.replace('stroke-width="6"', 'stroke-width="5"') + '/>';
      return s;
    }
    case 'branch': {
      return '<rect x="110" y="10" width="110" height="64" rx="16" fill="#14161c" stroke="' + a + '" stroke-width="5"/>'
        + '<path d="M165 74v40M165 114L70 170M165 114l95 56" stroke="#3a4050" stroke-width="5" fill="none"/>'
        + '<rect x="10" y="170" width="120" height="64" rx="16" fill="' + (v === 0 ? b : '#14161c') + '" fill-opacity="' + (v === 0 ? 0.85 : 1) + '" stroke="' + b + '" stroke-width="5"/>'
        + '<rect x="200" y="170" width="120" height="64" rx="16" fill="' + (v !== 0 ? a : '#14161c') + '" fill-opacity="' + (v !== 0 ? 0.25 : 1) + '" stroke="' + a + '" stroke-width="5"/>'
        + '<rect x="34" y="196" width="72" height="12" rx="6" fill="' + (v === 0 ? '#14161c' : '#3a4050') + '"/><rect x="224" y="196" width="72" height="12" rx="6" fill="#3a4050"/>'
        + '<rect x="134" y="36" width="62" height="12" rx="6" fill="#3a4050"/>'
        + '<path d="M60 272h210" stroke="#2c3140" stroke-width="3"/><rect x="60" y="292" width="' + (120 + v * 40) + '" height="14" rx="7" fill="' + a + '" opacity=".6"/>';
    }
    default: {
      return '<rect x="40" y="10" width="250" height="310" rx="20" fill="#14161c" stroke="#2c3140" stroke-width="3"/>'
        + '<rect x="40" y="10" width="18" height="310" rx="9" fill="' + b + '" opacity=".8"/>'
        + [0, 1, 2, 3, 4].map((i) => '<rect x="86" y="' + (60 + i * 46) + '" width="' + (170 - ((seed >> i) % 4) * 22) + '" height="14" rx="7" fill="' + (i === v ? a : '#3a4050') + '"/>').join('')
        + '<circle cx="262" cy="286" r="26" fill="' + a + '" opacity=".2"/><path d="M250 286l9 9 16-18" ' + stroke.replace('stroke-width="6"', 'stroke-width="5"') + '/>';
    }
  }
}
function coverSvg(p) {
  const t = themeFor(p);
  const seed = hash(p.slug);
  const lines = wrap(p.title, 24, 4);
  const size = lines.length >= 4 ? 46 : lines.length === 3 ? 52 : 58;
  const startY = 300 - ((lines.length - 1) * (size + 12)) / 2 + size / 3;
  const text = lines.map((l, i) => '<text x="72" y="' + Math.round(startY + i * (size + 12)) + '" fill="#f1f3f7" font-family="' + FONT + '" font-size="' + size + '" font-weight="800" letter-spacing="-1.2">' + esc(l) + '</text>').join('\n  ');
  const gx = 20 + (seed % 60);
  return '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-labelledby="t d">\n'
  + '  <title id="t">' + esc(p.title) + '</title>\n'
  + '  <desc id="d">MooreCode blog cover for &quot;' + esc(p.title) + '&quot;.</desc>\n'
  + '  <defs>\n'
  + '    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#0b0c10"/><stop offset="1" stop-color="#1b1e26"/></linearGradient>\n'
  + '    <radialGradient id="glow" cx="' + gx + '%" cy="10%" r="70%"><stop stop-color="' + t.a + '" stop-opacity=".22"/><stop offset="1" stop-color="' + t.a + '" stop-opacity="0"/></radialGradient>\n'
  + '    <pattern id="dots" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.6" fill="#ffffff" fill-opacity=".06"/></pattern>\n'
  + '  </defs>\n'
  + '  <rect width="1200" height="630" fill="url(#bg)"/>\n'
  + '  <rect width="1200" height="630" fill="url(#dots)"/>\n'
  + '  <rect width="1200" height="630" fill="url(#glow)"/>\n'
  + '  <rect x="0" y="0" width="12" height="630" fill="' + t.a + '"/>\n'
  + '  <text x="72" y="104" fill="' + t.a + '" font-family="' + FONT + '" font-size="22" font-weight="700" letter-spacing="4">' + esc(t.label) + '</text>\n'
  + '  ' + text + '\n'
  + '  <path d="M72 548h640" stroke="#2c3140" stroke-width="2"/>\n'
  + '  <text x="72" y="588" fill="#9aa1ad" font-family="' + FONT + '" font-size="22" font-weight="600">moorecode<tspan fill="' + t.b + '">.</tspan>com<tspan dx="22" fill="#6b7280" font-weight="500">' + esc(p.dateLabel) + '</tspan></text>\n'
  + '  <g transform="translate(800 150)">' + motif(t.motif, t.a, t.b, seed) + '</g>\n'
  + '</svg>\n';
}

let generated = 0;
for (const p of posts) {
  if (p.cover) { p.image = p.cover; continue; }
  fs.writeFileSync(path.join(COVERS, p.slug + '.svg'), coverSvg(p));
  p.image = '/blog/covers/' + p.slug + '.svg';
  generated++;
}

const RSS_ALT = '<link rel="alternate" type="application/rss+xml" title="MooreCode blog RSS" href="/rss.xml" />';
function addRssAlt(html) {
  if (/application\/rss\+xml"[^>]*href="\/rss\.xml"/.test(html)) return html;
  if (/<link rel="alternate" type="application\/rss\+xml"[^>]*>/.test(html)) {
    return html.replace(/(<link rel="alternate" type="application\/rss\+xml"[^>]*>)/, '$1\n' + RSS_ALT);
  }
  return html.replace('</head>', RSS_ALT + '\n</head>');
}

let inserted = 0;
for (const p of posts) {
  let html = fs.readFileSync(path.join(BLOG, p.file), 'utf8');
  if (!p.cover && !html.includes('class="post-cover"')) {
    const hero = '<img class="post-cover" src="' + p.image + '" width="1200" height="630" alt="Cover art for the MooreCode post: ' + esc(p.title) + '" decoding="async" />';
    const headStart = html.indexOf('class="post-head"');
    const headEnd = html.indexOf('</header>', headStart);
    if (headStart < 0 || headEnd < 0) throw new Error('no post-head in ' + p.file);
    const at = headEnd + '</header>'.length;
    html = html.slice(0, at) + '\n' + hero + html.slice(at);
    inserted++;
  }
  html = addRssAlt(html);
  fs.writeFileSync(path.join(BLOG, p.file), html);
}

// ---------- Listing ----------
const idxPath = path.join(BLOG, 'index.html');
let idx = fs.readFileSync(idxPath, 'utf8');
const byUrl = new Map(posts.map((p) => [p.url, p]));
const listStart = idx.indexOf('<ul class="blog-list"');
const openEnd = idx.indexOf('>', listStart) + 1;
const listEnd = idx.indexOf('</ul>', listStart);
const listHtml = idx.slice(openEnd, listEnd);
const cards = [...listHtml.matchAll(/<li class="post-card"[^>]*>([\s\S]*?)<\/li>/g)].map((m) => {
  const inner = m[1];
  const href = inner.match(/<h2><a href="([^"]+)"/)[1];
  const title = inner.match(/<h2><a href="[^"]+">([\s\S]*?)<\/a><\/h2>/)[1];
  const blurb = (inner.match(/<p>([\s\S]*?)<\/p>/) || [])[1] || '';
  return { href, title, blurb };
});
if (cards.length !== posts.length) throw new Error('card count ' + cards.length + ' != posts ' + posts.length);
const order = cards.map((c, i) => ({ ...c, i, p: byUrl.get(c.href) }));
order.sort((a, b) => (a.p.date < b.p.date ? 1 : a.p.date > b.p.date ? -1 : a.i - b.i));
const catSlug = (c) => (c || 'notes').toLowerCase().replace(/[^a-z0-9]+/g, '-');
const newCards = order.map(({ href, title, blurb, p }, n) => '  <li class="post-card" data-topic="' + catSlug(p.category) + '" data-search="' + esc((decode(title) + ' ' + decode(blurb) + ' ' + p.category).toLowerCase()) + '">\n'
  + '    <a class="post-card-media" href="' + href + '" tabindex="-1" aria-hidden="true"><img src="' + p.image + '" width="1200" height="630" alt="" loading="' + (n < 6 ? 'eager' : 'lazy') + '" decoding="async" /></a>\n'
  + '    <div class="post-card-body">\n'
  + '      <p class="post-card-meta"><time datetime="' + p.date + '">' + esc(p.dateLabel) + '</time>' + (p.category ? '<span class="post-card-topic">' + esc(p.category) + '</span>' : '') + '</p>\n'
  + '      <h2><a href="' + href + '">' + title + '</a></h2>\n'
  + '      <p>' + blurb + '</p>\n'
  + '      <a class="arrow" href="' + href + '">Read the post <span aria-hidden="true">&rsaquo;</span></a>\n'
  + '    </div>\n'
  + '  </li>').join('\n\n');
const comments = [...listHtml.matchAll(/<!--[\s\S]*?-->/g)].map((m) => m[0]);
idx = idx.slice(0, openEnd) + '\n' + (comments.length ? comments.join('\n') + '\n' : '') + newCards + '\n' + idx.slice(listEnd);
idx = idx.replace(/The MooreCode blog is a collection of \d+ practical guides/, 'The MooreCode blog is a collection of practical guides');
idx = addRssAlt(idx);
fs.writeFileSync(idxPath, idx);
console.log(JSON.stringify({ posts: posts.length, generated, inserted, cards: cards.length }));
