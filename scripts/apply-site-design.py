#!/usr/bin/env python3
"""Apply the shared MooreCode design without changing published URLs or article bodies."""
from pathlib import Path
from datetime import datetime
from urllib.parse import urlparse
from bs4 import BeautifulSoup
import html
import json
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
DATA = json.loads((ROOT / "scripts/site-design-data.json").read_text())
CATS = DATA["categories"]
PHOTOS = {p["name"]: p for p in json.loads((ROOT / "assets/photos/credits.json").read_text())}
BRAND = '<a class="brand" href="/" aria-label="moorecode home"><img src="/assets/brand/moorecode-logo.svg" alt="moorecode" width="188" height="39" /></a>'
FOOTER_EXTRA = '''<div class="footer-brand"><a class="brand" href="/" aria-label="moorecode home"><img src="/assets/brand/moorecode-logo.svg" alt="moorecode" width="188" height="39" /></a><p>Useful software and hands-on projects by Logan Moore, in Southside, Alabama.</p></div>
  <nav class="footer-nav" aria-label="Footer navigation"><a href="/projects.html">Projects</a><a href="/blog/">Blog</a><a href="/ai-news/">AI News</a><a href="/hobbies.html">Hobbies</a><a href="/youtube.html">YouTube</a><a href="/consulting.html">Consulting</a><a href="/about.html">About</a><a href="/contact.html">Contact</a></nav>'''

def esc(x):
    return html.escape(str(x), quote=True)

def slugify(x):
    return re.sub(r"[^a-z0-9]+", "-", str(x).lower()).strip("-")

def normalize_category(x):
    key = slugify(x or "")
    if key in CATS:
        return key
    if key in DATA["aliases"]:
        return DATA["aliases"][key]
    if "ai" in key.split("-"):
        return "ai-news"
    if any(w in key for w in ("print", "maker", "fabric")):
        return "3d-printing"
    if any(w in key for w in ("business", "consult")):
        return "business"
    if any(w in key for w in ("web", "publish")):
        return "web-publishing"
    if any(w in key for w in ("app", "product", "indie")):
        return "indie-apps"
    return "software-engineering"

def image_tag(name, cls="", eager=False, thumb=False, alt=None):
    p = PHOTOS[name]
    suffix = "-thumb" if thumb else ""
    w, h = (720, 450) if thumb else (1200, 750)
    c = f' class="{cls}"' if cls else ""
    loading = "eager" if eager else "lazy"
    return f'<img{c} src="/assets/photos/{name}{suffix}.webp" width="{w}" height="{h}" alt="{esc(p["alt"] if alt is None else alt)}" loading="{loading}" decoding="async" />'

def json_posts(soup):
    result = []
    def walk(o):
        if isinstance(o, dict):
            if o.get("@type") in ("BlogPosting", "Article", "NewsArticle"):
                result.append(o)
            for v in o.values():
                walk(v)
        elif isinstance(o, list):
            for v in o:
                walk(v)
    for sc in soup.select('script[type="application/ld+json"]'):
        try:
            walk(json.loads(sc.string or sc.get_text()))
        except (ValueError, TypeError):
            pass
    return result

def collect():
    posts = {}
    for p in sorted((ROOT / "blog").glob("**/*.html")):
        if p == ROOT / "blog/index.html":
            continue
        soup = BeautifulSoup(p.read_text(), "html.parser")
        h1 = soup.find("h1")
        if not h1:
            continue
        slug = p.stem
        ld = next(iter(json_posts(soup)), {})
        desc = soup.find("meta", attrs={"name": "description"})
        title = h1.get_text(" ", strip=True)
        description = desc.get("content", "") if desc else ""
        saved = DATA["posts"].get(slug, {})
        cat = saved.get("category") or normalize_category(ld.get("articleSection", ""))
        image = saved.get("image") or DATA["defaults"][cat]
        date = str(ld.get("datePublished", ""))[:10]
        try:
            dt = datetime.strptime(date, "%Y-%m-%d")
            human = f"{dt.strftime('%B')} {dt.day}, {dt.year}"
        except ValueError:
            date, human = "", ""
        href = "/" + p.relative_to(ROOT).as_posix()
        posts[href] = dict(slug=slug, href=href, title=title, category=cat, image=image,
                           date=date, human=human, excerpt=saved.get("excerpt") or description, description=description)
    return posts

def href_from(a):
    if not a:
        return ""
    path = urlparse(a.get("href", "")).path
    if path and not path.startswith("/"):
        path = "/blog/" + path
    return path

def replace_meta(s, attr, name, value):
    tag = f'<meta {attr}="{name}" content="{esc(value)}" />'
    pattern = rf'<meta\b[^>]*\b{attr}=["\']{re.escape(name)}["\'][^>]*>'
    if re.search(pattern, s, re.I):
        return re.sub(pattern, lambda _: tag, s, count=1, flags=re.I)
    return s.replace("</head>", tag + "\n</head>", 1)

def common(s, f, posts):
    head_end = s.find("</head>")
    if head_end < 0:
        return s
    icons = '''<link rel="icon" type="image/svg+xml" href="/favicon.svg?v=fold" />
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=fold" />'''
    # Replace only icon links, preserving all other head content such as analytics.
    head, rest = s[:head_end], s[head_end:]
    if icons not in head:
        head = re.sub(r'<link\b[^>]*\brel=["\'](?:shortcut icon|icon|apple-touch-icon)["\'][^>]*>[ \t]*\n?', '', head, flags=re.I)
        s = head.rstrip() + "\n" + icons + "\n" + rest.lstrip("\n") if not head.endswith("\n") else head + icons + "\n" + rest
    href = "/" + f
    post = posts.get(href)
    if post:
        og = "https://moorecode.com/assets/photos/" + post["image"] + ".webp"
        alt = PHOTOS[post["image"]]["alt"]
    else:
        og = "https://moorecode.com/assets/brand/og-image.png"
        alt = "moorecode, Logan Moore's site for indie apps, software consulting, and hands-on projects."
    s = replace_meta(s, "property", "og:image", og)
    s = replace_meta(s, "property", "og:image:alt", alt)
    s = replace_meta(s, "name", "twitter:image", og)
    s = re.sub(r'(<meta\b[^>]*name=["\']theme-color["\'][^>]*content=["\'])[^"\']*', r'\g<1>#151715', s)
    s = re.sub(r'<a\b[^>]*class="brand"[^>]*>.*?</a>', lambda _: BRAND, s, flags=re.S)
    def footer(m):
        body = m.group(0)
        if 'class="footer-brand"' in body:
            # The shared brand replacement above already updated any footer logos.
            return body
        return body.replace("<footer>", "<footer>\n  " + FOOTER_EXTRA + "\n ", 1)
    s = re.sub(r'<footer\b[^>]*>.*?</footer>', footer, s, flags=re.S)
    if not re.search(r'<script\b[^>]*src=["\'][^"\']*(?:navigation\.js|site-design\.js)["\']', s):
        s = s.replace("</head>", '<script src="/site-design.js" defer></script>\n</head>', 1)
    elif re.search(r'<script\b[^>]*src=["\'][^"\']*navigation\.js', s) and "/site-design.js" not in s:
        # navigation.js remains the existing shared entry point.
        pass
    return s

def card(p, i=0):
    cat = CATS[p["category"]]
    saved = DATA["posts"].get(p["slug"], {})
    search = " ".join(dict.fromkeys(x for x in [p["title"], p["excerpt"], cat, p.get("description", ""), saved.get("search", "")] if x)).lower()
    date = f'<time datetime="{esc(p["date"])}">{esc(p["human"])}</time>' if p["date"] else ""
    h = esc(p["href"])
    return f'''  <li class="post-card" data-topic="{p["category"]}" data-search="{esc(search)}">
    <a class="post-card-media" href="{h}" aria-label="{esc(p["title"])}" tabindex="-1">{image_tag(p["image"], eager=i < 3, thumb=True)}</a>
    <div class="post-card-body">
      <p class="post-card-meta">{date}<span class="post-card-topic">{esc(cat)}</span></p>
      <h2><a href="{h}">{esc(p["title"])}</a></h2>
      <p>{esc(p["excerpt"])}</p>
      <a class="arrow" href="{h}" aria-label="Read the post: {esc(p["title"])}">Read the post →</a>
    </div>
  </li>'''

def update_index(s, posts):
    soup = BeautifulSoup(s, "html.parser")
    details = soup.select_one(".page-head details.blog-browse")
    if details:
        block = re.search(r'<details class="blog-browse">.*?</details>', s, re.S).group(0)
        s = s.replace(block, "", 1)
        target = '<details class="blog-topics">'
        if target in s:
            s = s.replace(target, block + "\n\n" + target, 1)
        else:
            s = s.replace("</main>", block + "\n</main>", 1)
    filters = ['<button type="button" class="blog-chip" data-filter="all" aria-pressed="true">All posts</button>']
    filters += [f'<button type="button" class="blog-chip" data-filter="{k}" aria-pressed="false">{esc(v)}</button>' for k,v in CATS.items()]
    filter_html = '<div class="blog-filters" role="group" aria-label="Filter posts by topic">\n      ' + "\n      ".join(filters) + "\n    </div>"
    s, n = re.subn(r'<div class="blog-filters"[^>]*>.*?</div>', lambda _: filter_html, s, count=1, flags=re.S)
    assert n == 1, "Blog filters not found"

    ordered = sorted(posts.values(), key=lambda p: (p["date"], p["slug"]), reverse=True)
    # Keep the existing editorial order for posts published on the same day.
    feed = (ROOT / "feed.xml").read_text()
    order = {}
    for link in re.findall(r"<link>(https://moorecode\.com/blog/[^<]+)</link>", feed):
        order.setdefault(urlparse(link).path, len(order))
    ordered.sort(key=lambda p: order.get(p["href"], -1))
    ordered.sort(key=lambda p: p["date"], reverse=True)
    cards = "\n\n".join(card(p, i) for i,p in enumerate(ordered))
    m = re.search(r'<ul\b[^>]*id="blog-posts"[^>]*>', s)
    assert m, "Blog list not found"
    end = s.index("</ul>", m.end())
    s = s[:m.end()] + "\n" + cards + "\n" + s[end:]

    directory = ['<nav class="topic-groups" aria-label="Articles by topic">']
    legacy_anchors = {
        "software-engineering": ["software-engineering-2026-12-21"],
        "indie-apps": ["indie-app-building-2026-12-21", "software-topic", "workflow-topic"],
        "web-publishing": ["web-and-practical-tech-2026-12-21"],
        "3d-printing": ["maker-practice-2026-12-21", "printing-topic"],
        "business": ["consulting-topic"],
        "ai-news": ["ai-news-topic"],
    }
    for k,v in CATS.items():
        group = [p for p in ordered if p["category"] == k]
        anchors = "".join(f'<span id="{anchor}"></span>' for anchor in legacy_anchors.get(k, []))
        directory.append(f'<section aria-labelledby="topic-{k}">\n{anchors}<h2 id="topic-{k}">{esc(v)}</h2>\n<ul>')
        directory += [f'<li><a href="{esc(p["href"])}">{esc(p["title"])}</a></li>' for p in group]
        directory.append("</ul>\n</section>")
    directory.append("</nav>")
    s, n = re.subn(r'<nav class="topic-groups"[^>]*>.*?</nav>', lambda _: "\n".join(directory), s, count=1, flags=re.S)
    assert n == 1, "Blog topic directory not found"
    s = s.replace('<summary>Browse latest guides, filament types, and 3D printing starting points</summary>', '<summary>Starting points for 3D printing and other projects</summary>')
    return s

def set_attrs(tag, attrs):
    for k,v in attrs.items():
        pattern = r'\s+' + re.escape(k) + r'''=(?:"[^"]*"|'[^']*')'''
        tag = re.sub(pattern, "", tag)
        end = " />" if tag.endswith("/>") else ">"
        tag = re.sub(r'\s*/?>$', "", tag) + f' {k}="{esc(v)}"' + end
    return tag

def linked_images(s, posts):
    # Related posts, homepage news, and AI news cards link to article pages.
    soup = BeautifulSoup(s, "html.parser")
    containers = soup.select(".related-posts li, .news-card, .ai-news-preview li")
    replacements = {}
    for c in containers:
        a = c.select_one("h2 a, h3 a, a[href]")
        p = posts.get(href_from(a))
        if not p:
            continue
        im = c.find("img")
        if im:
            src = f'/assets/photos/{p["image"]}-thumb.webp'
            original = im.get("src", "")
            if original:
                replacements.setdefault(original, src)
    return replacements

def update_post(s, p, posts):
    # Replace the article cover while keeping its position in the page.
    hero = image_tag(p["image"], cls="post-cover", eager=True)
    cover_pattern = r'<img\b[^>]*class="post-cover"[^>]*>'
    if re.search(cover_pattern, s):
        s = re.sub(r'<picture\b[^>]*>\s*(?:<source\b[^>]*>\s*)*<img\b[^>]*class="post-cover"[^>]*>\s*</picture>', lambda _: hero, s, flags=re.S)
        s = re.sub(cover_pattern, lambda _: hero, s, count=1)
    else:
        m = re.search(r'<header\b[^>]*class="[^"]*\bpost-head\b[^"]*"[^>]*>.*?</header>', s, re.S)
        if m:
            s = s[:m.end()] + "\n" + hero + s[m.end():]
        else:
            h = re.search(r"</h1>", s)
            if h:
                s = s[:h.end()] + "\n" + hero + s[h.end():]

    def related(m):
        block = m.group(0)
        link = re.search(r'<a\b[^>]*href="([^"]+)"', block)
        rp = posts.get(link.group(1)) if link else None
        if rp:
            new = image_tag(rp["image"], cls="related-cover", thumb=True, alt="")
            if re.search(r"<img\b", block):
                block = re.sub(r"<img\b[^>]*>", lambda _: new, block, count=1)
            else:
                block = block.replace(link.group(0), link.group(0) + new, 1)
        return block
    s = re.sub(r'(<aside class="related-posts".*?</aside>)', lambda m: re.sub(r'<li>.*?</li>', related, m.group(0), flags=re.S), s, flags=re.S)

    def meta(m):
        text = m.group(0)
        for old_name, new_name in sorted(DATA["labelAliases"].items(), key=lambda x: -len(x[0])):
            text = text.replace(" · " + old_name, " · " + new_name)
        return text
    s = re.sub(r'<p class="post-meta">.*?</p>', meta, s, flags=re.S)

    def structured(m):
        try:
            data = json.loads(m.group(2))
        except ValueError:
            return m.group(0)
        changed = False
        def walk(o):
            nonlocal changed
            if isinstance(o, dict):
                if o.get("@type") in ("BlogPosting", "Article", "NewsArticle"):
                    new = "https://moorecode.com/assets/photos/" + p["image"] + ".webp"
                    if o.get("image") != new:
                        o["image"] = new
                        changed = True
                    label = CATS[p["category"]]
                    if o.get("articleSection") != label:
                        o["articleSection"] = label
                        changed = True
                for v in o.values():
                    walk(v)
            elif isinstance(o, list):
                for v in o:
                    walk(v)
        walk(data)
        if not changed:
            return m.group(0)
        return m.group(1) + json.dumps(data, indent=2, ensure_ascii=False).replace("<", "\\u003c") + m.group(3)
    # Keep structured publication metadata stable; social previews use the new image tags.
    return s

def replace_containing(s, start_pattern, tag, transform):
    result = []
    pos = 0
    for m in re.finditer(start_pattern, s, re.S):
        if m.start() < pos:
            continue
        depth = 0
        end = None
        for t in re.finditer(r'</?' + tag + r'\b[^>]*>', s[m.start():], re.I):
            if t.group(0).startswith("</"):
                depth -= 1
            else:
                depth += 1
            if depth == 0:
                end = m.start() + t.end()
                break
        if end is None:
            raise ValueError("Unclosed " + tag)
        result.append(s[pos:m.start()])
        result.append(transform(s[m.start():end]))
        pos = end
    result.append(s[pos:])
    return "".join(result)

APPS = {
 "WaffleInvoice":"waffleinvoice", "VenueBill":"venuebill", "Drifta":"drifta",
 "Debtless":"debtless", "No Tipper":"no-tipper", "TurfPlanner":"turfplanner",
 "Front Step Sites":"front-step-sites", "DogDaycareManager":"dogdaycaremanager"
}

def main_pages(s, f, posts):
    illustrations = {"index.html":"printing-1", "about.html":"printing-7", "consulting.html":"meeting-3", "hobbies.html":"printing-5"}
    if f in illustrations:
        def illustration(m):
            if f == "hobbies.html":
                return image_tag("printing-5")
            if f == "index.html":
                return '<figure class="hero-photo">' + image_tag("printing-1", eager=True) + '<figcaption>Software, 3D printing, and other things I like to build.</figcaption></figure>'
            return image_tag(illustrations[f], cls="page-head-visual", eager=True)
        s = re.sub(r'<img\b[^>]*src="/assets/illustrations/[^"]+"[^>]*>', illustration, s)

    if f == "index.html":
        s = s.replace('<section class="hero">', '<section class="hero home-hero">', 1)
        if 'class="hero-copy"' not in s:
            m = re.search(r'(<section class="hero home-hero">)(.*?)(<figure class="hero-photo">)', s, re.S)
            if m:
                copy = m.group(2).strip()
                copy = copy.replace('<p class="intro">', '<p class="intro">')
                copy = copy.replace("MooreCode is a personal website by Logan Moore for his iOS and web apps, consulting work, and hands-on projects.", "Solo developer, maker,<br>and lifelong tinkerer.")
                copy = re.sub(r'\s*<p class="tagline">.*?</p>', '', copy)
                s = s[:m.start()] + m.group(1) + '\n  <div class="hero-copy">\n<p class="byline">Southside, Alabama</p>\n' + copy + "\n  </div>\n  " + m.group(3) + s[m.end():]
        def home_product(block):
            name = re.search(r"<h3[^>]*>.*?<a[^>]*>(.*?)</a>", block, re.S)
            if name and name.group(1) in APPS and "product-shot" not in block:
                k = APPS[name.group(1)]
                block = re.sub(r'<img\b[^>]*>\s*', '', block, count=1)
                block = re.sub(r"<li\b[^>]*>", '<li class="product-featured">\n' + image_tag("app-"+k, cls="product-shot"), block, count=1)
            return block
        s = replace_containing(s, r'<ul class="proof-list has-logos">', "ul", lambda b: replace_containing(b, r"<li\b[^>]*>", "li", home_product))
        if "coverage-photo" not in s:
            s = s.replace('<section class="coverage" aria-labelledby="coverage-heading">', '<section class="coverage" aria-labelledby="coverage-heading">\n' + image_tag("printing-5", cls="coverage-photo"), 1)
        s = s.replace("Channels are on the way. Project builds, light shows, and maker content.", "Moore Family Lights holiday shows and Free Flower Farm videos from Alabama.")
        s = s.replace(">Coming soon ›</span>", ">Watch the channels →</span>")

    if f == "about.html" and "about-photo" not in s:
        m = re.search(r'<section class="prose">', s)
        if m:
            s = s[:m.start()] + '<section class="prose about-body">\n' + image_tag("flowers-2", cls="about-photo") + s[m.end():]

    if f == "hobbies.html":
        s = re.sub(r'<section class="hobby">', '<section class="hobby">', s)
        for title, img in [("Arduino &amp; Robotics","workshop-2"), ("Gardening, Landscaping &amp; Turf","flowers-3")]:
            source = img if img in PHOTOS else "flowers-2"
            pattern = r'(<h3>' + re.escape(title) + r'</h3>)'
            if f'data-hobby="{source}"' not in s:
                tag = image_tag(source, cls="hobby-photo").replace(" />", f' data-hobby="{source}" />')
                s = re.sub(pattern, lambda m: m.group(1) + "\n" + tag, s, count=1)

    if f == "projects.html":
        def project(block):
            name = re.search(r"<h3[^>]*>(.*?)</h3>", block, re.S)
            if name:
                n = BeautifulSoup(name.group(1), "html.parser").get_text(" ", strip=True)
                if n in APPS and "project-shot" not in block:
                    tag = image_tag("app-"+APPS[n], cls="project-shot", thumb=True)
                    block = re.sub(r"(<li\b[^>]*>)", lambda m: m.group(1) + "\n" + tag, block, count=1)
            return block
        s = replace_containing(s, r'<li class="card"[^>]*>', "li", project)

    if f == "youtube.html":
        def channel(block):
            return block.replace("<section>", '<section class="channel-section">', 1)
        s = replace_containing(s, r"<section>", "section", lambda b: channel(b) if 'class="channel-header"' in b else b)
        s = s.replace("grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));", "grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr));")

    if f in ("index.html", "ai-news/index.html"):
        def linked(block):
            soup = BeautifulSoup(block, "html.parser")
            a = soup.select_one("h2 a, h3 a, a[href]")
            p = posts.get(href_from(a))
            if not p:
                return block
            cls = "news-card-img" if f.startswith("ai-news/") else ""
            new = image_tag(p["image"], cls=cls, thumb=True)
            if re.search(r"<img\b", block):
                block = re.sub(r"<img\b[^>]*>", lambda _: new, block, count=1)
            return block
        if f == "index.html":
            s = replace_containing(s, r'<section class="ai-news-preview"[^>]*>', "section", lambda b: replace_containing(b, r"<li\b[^>]*>", "li", linked))
        else:
            s = replace_containing(s, r'<article class="news-card"[^>]*>', "article", linked)
    return s


def finish_pages(s, f, posts):
    if f == "index.html":
        hero = """<div class="hero-copy">
<p class="byline">Logan Moore · Southside, Alabama</p>
<h1>A life spent<br>making <em>things.</em></h1>
<p class="intro">MooreCode is a personal website by Logan Moore for useful software and hands-on projects.</p>
<div class="cta">
  <a class="btn primary" href="/projects.html">Explore my work →</a>
  <a class="btn ghost" href="/blog/">Read the writing →</a>
</div>
<p class="sub">Solo iOS and web developer, consultant, and lifelong tinkerer. Grounded in faith and family, with a few projects in the workshop.</p>
</div>"""
        s = re.sub(r'<div class="hero-copy">.*?</div>\s*(?=<figure class="hero-photo">)', lambda _: hero + "\n  ", s, count=1, flags=re.S)

        def reorder(block):
            items = re.findall(r'<li\b[^>]*>.*?</li>', block, re.S)
            featured = ["WaffleInvoice", "Drifta", "VenueBill"]
            def rank(item):
                m = re.search(r'<h3[^>]*>.*?<a[^>]*>(.*?)</a>', item, re.S)
                name = m.group(1) if m else ""
                if name in featured:
                    return (0, featured.index(name))
                return (1 if "product-featured" in item else 2, 0)
            ordered = sorted(items, key=rank)
            if not items:
                return block
            start = block.index(items[0])
            end = block.rindex("</li>") + len("</li>")
            return block[:start] + "\n    ".join(ordered) + block[end:]
        s = replace_containing(s, r'<ul class="proof-list has-logos">', "ul", reorder)
        s = s.replace('<section class="portfolio-proof" aria-labelledby="products-heading">', '<section id="projects" class="portfolio-proof" aria-labelledby="products-heading">')

        if 'class="home-writing"' not in s:
            candidates = [
                "/blog/a-small-software-tool-does-not-need-to-become-everything.html",
                "/blog/3d-printing-filament-pla-petg-tpu.html",
                "/blog/api-response-compatible-changes.html",
            ]
            chosen = [posts[k] for k in candidates if k in posts]
            if chosen:
                first = chosen[0]
                next_links = "".join(f'<a href="{esc(x["href"])}">{esc(x["title"])}<span aria-hidden="true">→</span></a>' for x in chosen[1:])
                writing = f"""<section class="home-writing" aria-labelledby="home-writing-heading">
  <div class="section-heading"><h2 id="home-writing-heading">From the notebook</h2><a class="arrow" href="/blog/">All writing →</a></div>
  <div class="writing-split">
    <a class="writing-photo" href="{esc(first["href"])}" tabindex="-1" aria-hidden="true">{image_tag(first["image"], alt="")}</a>
    <div>
      <p class="byline">{esc(CATS[first["category"]])}</p>
      <h3><a href="{esc(first["href"])}">{esc(first["title"])}</a></h3>
      <p>{esc(first["excerpt"])}</p>
      <a class="arrow" href="{esc(first["href"])}">Read the post →</a>
      <div class="writing-next">{next_links}</div>
    </div>
  </div>
</section>

"""
                s = s.replace('<section class="coverage"', writing + '<section class="coverage"', 1)

        faq = re.search(r'<section class="page-faq" aria-labelledby="home-faq-heading">.*?</section>', s, re.S)
        if faq and s[faq.end():s.index("</main>")].strip():
            block = faq.group(0)
            s = s[:faq.start()] + s[faq.end():].lstrip("\n")
            s = s.replace("</main>", block + "\n\n</main>", 1)

        def news_excerpt(block):
            soup = BeautifulSoup(block, "html.parser")
            link = soup.select_one("h3 a")
            post = posts.get(href_from(link))
            if post:
                block = re.sub(r'(</h3>\s*)<p>.*?</p>', lambda m: m.group(1) + "<p>" + esc(post["excerpt"]) + "</p>", block, count=1, flags=re.S)
            return block
        s = replace_containing(s, r'<section class="ai-news-preview"[^>]*>', "section", lambda b: replace_containing(b, r"<li\b[^>]*>", "li", news_excerpt))

    if f == "hobbies.html" and 'class="page-head-visual"' not in s:
        tag = image_tag("printing-5", cls="page-head-visual", eager=True)
        s = replace_containing(s, r'<section class="page-head">', "section", lambda b: b.replace("</section>", tag + "\n</section>"))

    return s

def main():
    files = subprocess.check_output(["git","ls-files","*.html"], cwd=ROOT, text=True).splitlines()
    files = [f for f in files if not f.startswith("node_modules/")]
    posts = collect()
    changed = 0
    for f in files:
        path = ROOT / f
        original = path.read_text()
        s = common(original, f, posts)
        href = "/" + f
        if href in posts:
            s = update_post(s, posts[href], posts)
        if f == "blog/index.html":
            s = update_index(s, posts)
        s = main_pages(s, f, posts)
        s = finish_pages(s, f, posts)
        if s != original:
            path.write_text(s)
            changed += 1
    print(f"Applied site design to {changed} pages; {len(posts)} blog posts.")

if __name__ == "__main__":
    main()
