"""Render the December 21 editorial batch into the existing static publishing surfaces.

The source format intentionally supports only paragraphs, headings, unordered lists,
and links. It is not a general Markdown implementation.
"""
from pathlib import Path
import html
import json
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
DATE = "2026-12-21"
SITE = "https://moorecode.com"
MANIFEST = ROOT / f"docs/seo-articles-{DATE}.json"
CHECK = "--check" in sys.argv
manifest = json.loads(MANIFEST.read_text())
outputs = {}


def esc(value):
    return html.escape(value, quote=True).replace("&#x27;", "&#39;")


def inline(value):
    return re.sub(r"\[([^\]]+)\]\((/[^\s)]+)\)",
                  lambda m: f'<a href="{m[2]}">{m[1]}</a>', esc(value))


def plain(value):
    return re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", value)


articles = []
for source in sorted((ROOT / f"docs/article-batch-{DATE}").glob("*.txt")):
    for raw in re.split(r"(?m)^@ ", source.read_text())[1:]:
        header, body = raw.split("\n\n", 1)
        slug, title, category = [s.strip() for s in header.split("|")]
        assert re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug), slug
        blocks = re.split(r"\n\s*\n", body.strip())
        description = plain(blocks[0]).split(". ")[0].rstrip(".") + "."
        rendered, faq = [], []
        for i, block in enumerate(blocks):
            if block.startswith("### "):
                rendered.append(f"<h3>{inline(block[4:])}</h3>")
                assert i + 1 < len(blocks) and not blocks[i + 1].startswith(("#", "-"))
                faq.append({"@type": "Question", "name": plain(block[4:]), "acceptedAnswer": {
                    "@type": "Answer", "text": plain(blocks[i + 1])}})
            elif block.startswith("## "):
                rendered.append(f"<h2>{inline(block[3:])}</h2>")
            elif block.startswith("- "):
                assert all(line.startswith("- ") for line in block.splitlines()), slug
                rendered.append("<ul>\n" + "\n".join(f"  <li>{inline(line[2:])}</li>" for line in block.splitlines()) + "\n</ul>")
            else:
                assert "\n" not in block, f"Unexpected wrapped source paragraph: {slug}"
                rendered.append(f'<p{" class=\"lede\"" if i == 0 else ""}>{inline(block)}</p>')
        assert len(faq) >= 3, slug
        assert "—" not in raw, slug
        words = len(re.findall(r"\b\w+(?:['’-]\w+)*\b", plain(body)))
        assert 600 <= words <= 1000, (slug, words)
        articles.append({"slug": slug, "title": title, "description": description,
                         "category": category, "source": str(source.relative_to(ROOT)),
                         "wordCount": words, "body": "\n\n".join(rendered), "faq": faq})

assert len(articles) == 100, f"Expected exactly 100 articles, found {len(articles)}"
assert len({a['slug'] for a in articles}) == 100
assert len({a['title'].casefold() for a in articles}) == 100
existing = {x['path'] for x in manifest['existingInventory']}
assert not existing & {f"blog/{a['slug']}.html" for a in articles}

template = (ROOT / "blog/acceptance-criteria-internal-business-tool.html").read_text()
old_title_full = "Acceptance criteria template for an internal business tool | MooreCode"
old_title_base = "Acceptance criteria template for an internal business tool"
old_description = "Write observable acceptance checks for an internal tool, including invalid inputs, permissions, exports, and handover evidence."
old_slug = "acceptance-criteria-internal-business-tool"
graph_pattern = r'(<script type="application/ld\+json">)\s*([\s\S]*?)(</script>)'
base_graph = json.loads(re.search(graph_pattern, template)[2])
old_breadcrumb_name = "Acceptance criteria template for an..."
for a in articles:
    url = f"{SITE}/blog/{a['slug']}.html"
    # Replace title in all locations (og:title, h1, alt text, <title>)
    page = template.replace(old_title_base, esc(a['title']))
    page = page.replace(old_description, esc(a['description'])).replace(old_slug, a['slug'])
    graph = json.loads(json.dumps(base_graph))
    post = graph['@graph'][0]
    post.update({'@id': url + '#post', 'headline': a['title'], 'description': a['description'],
                 'url': url, 'mainEntityOfPage': url, 'datePublished': DATE, 'dateModified': DATE,
                 'articleSection': a['category']})
    graph['@graph'][1].update({'@id': url + '#faq', 'mainEntity': a['faq']})
    # Update BreadcrumbList JSON-LD (match update-blog-posts.py logic)
    def get_short_title(full_title):
        title = re.sub(r'^(How do you|What is|When should|Why does|Can you|Should you)\s+', '', full_title, flags=re.IGNORECASE)
        if len(title) > 40:
            title = title[:37].rsplit(' ', 1)[0] + '...'
        return title
    breadcrumb = next((n for n in graph['@graph'] if n['@type'] == 'BreadcrumbList'), None)
    if breadcrumb:
        breadcrumb['@id'] = url + '#breadcrumb'
        breadcrumb_name = get_short_title(a['title'])
        breadcrumb['itemListElement'][2]['name'] = breadcrumb_name
    page = re.sub(graph_pattern, lambda m: m[1] + '\n' + json.dumps(graph, indent=2, ensure_ascii=False).replace('<', '\\u003c') + '\n' + m[3], page)
    page = re.sub(r'<p class="post-meta">.*?</p>',
                  lambda _: '<p class="post-meta">December 21, 2026 · By Logan Moore · ' + esc(a['category']) + '</p>',
                  page, count=1, flags=re.S)
    # Update visual breadcrumb (using same short title logic)
    visual_breadcrumb_name = get_short_title(a['title'])
    page = page.replace(f'<li aria-current="page">{old_breadcrumb_name}</li>',
                        f'<li aria-current="page">{esc(visual_breadcrumb_name)}</li>')
    page = re.sub(r'<section class="prose">[\s\S]*?</section>',
                  lambda _: '<section class="prose">\n' + a['body'] + '\n<p><a href="/blog/">Browse all MooreCode articles</a></p>\n</section>', page)
    outputs[f"blog/{a['slug']}.html"] = page

def replace_region(text, label, content, anchor):
    start, end = f'<!-- {label}:start -->', f'<!-- {label}:end -->'
    region = start + '\n' + content + '\n' + end
    if start in text:
        return re.sub(re.escape(start) + r'[\s\S]*?' + re.escape(end), lambda _: region, text)
    assert anchor in text, label
    return text.replace(anchor, anchor + '\n' + region, 1)

urls = [f"{SITE}/blog/{a['slug']}.html" for a in articles]
index = (ROOT / 'blog/index.html').read_text()
index_graph = json.loads(re.search(graph_pattern, index)[2])
blog = next(n for n in index_graph['@graph'] if n['@type'] == 'Blog')
existing_post_ids = {post['@id'] for post in blog['blogPost']}
blog['blogPost'] += [{'@id': url + '#post'} for url in urls if url + '#post' not in existing_post_ids]
published = {f"{SITE}/blog/{p.name}#post" for p in (ROOT / 'blog').glob('*.html') if p.name != 'index.html'}
published.update(url + '#post' for url in urls)
assert len(blog['blogPost']) == len(published)
assert {post['@id'] for post in blog['blogPost']} == published
index = re.sub(graph_pattern, lambda m: m[1] + '\n' + json.dumps(index_graph, indent=2, ensure_ascii=False) + '\n' + m[3], index)
cards = '\n\n'.join(f'''  <li class="post-card" data-topic="{re.sub(r'[^a-z0-9]+', '-', a['category'].lower()).strip('-')}" data-search="{esc((a['title'] + ' ' + a['description'] + ' ' + a['category']).lower())}">
    <div>
      <h2><a href="/blog/{a['slug']}.html">{esc(a['title'])}</a></h2>
      <p>{esc(a['description'])}</p>
      <a class="arrow" href="/blog/{a['slug']}.html">Read the post ›</a>
    </div>
  </li>''' for a in articles)
if '<!-- articles-2026-12-21:start -->' in index:
    index = replace_region(index, 'articles-2026-12-21', cards, '<ul class="blog-list">')
else:
    # The current index presents these articles in crawlable topic groups.
    # Do not insert a second hundred-card list into its featured-post layout.
    for a in articles:
        assert f'href="/blog/{a["slug"]}.html"' in index, a['slug']
groups = []
for category in dict.fromkeys(a['category'] for a in articles):
    identifier = re.sub(r'[^a-z0-9]+', '-', category.lower()).strip('-') + '-2026-12-21'
    links = '\n'.join(f'      <li><a href="/blog/{a["slug"]}.html">{esc(a["title"])}</a></li>' for a in articles if a['category'] == category)
    groups.append(f'  <section aria-labelledby="{identifier}">\n    <h2 id="{identifier}">{esc(category)}</h2>\n    <ul>\n{links}\n    </ul>\n  </section>')
topic_anchor = re.search(r'<nav class="topic-groups"[^>]*>', index)[0]
if '<!-- article-topics-2026-12-21:start -->' in index:
    index = replace_region(index, 'article-topics-2026-12-21', '\n'.join(groups), topic_anchor)
index = index.replace('collection of seventy practical guides', 'collection of 182 practical guides')
outputs['blog/index.html'] = index

feed = (ROOT / 'feed.xml').read_text()
items = '\n'.join(f'''    <item>
      <title>{esc(a['title'])}</title>
      <link>{url}</link>
      <guid isPermaLink="true">{url}</guid>
      <pubDate>Mon, 21 Dec 2026 12:00:00 +0000</pubDate>
      <description>{esc(a['description'])}</description>
    </item>''' for a, url in zip(articles, urls))
outputs['feed.xml'] = replace_region(feed, 'articles-2026-12-21', items,
    '<atom:link href="https://moorecode.com/feed.xml" rel="self" type="application/rss+xml" />')

sitemap = (ROOT / 'sitemap.xml').read_text()
sitemap = '\n'.join(line for line in sitemap.split('\n') if not any(f'<loc>{url}</loc>' in line for url in urls))
# Rebuilding this historical batch must not backdate later updates to the index.
sitemap = re.sub(r'(<loc>https://moorecode.com/blog/</loc><lastmod>)(\d{4}-\d{2}-\d{2})',
                 lambda match: match[1] + max(DATE, match[2]), sitemap)
entries = '\n'.join(f'  <url><loc>{url}</loc><lastmod>{DATE}</lastmod></url>' for url in urls) + '\n'
anchor = '  <url><loc>https://moorecode.com/help/</loc>'
assert anchor in sitemap
sitemap = sitemap.replace(anchor, entries + anchor, 1)
outputs['sitemap.xml'] = sitemap

llms = (ROOT / 'llms.txt').read_text()
section = '\n## December 21 engineering and maker articles\n\n'
llms = re.sub(re.escape(section) + r'[\s\S]*?(?=\n## Help center)', '', llms)
lines = '\n'.join(f"- [{a['title']}]({url}): {a['description']}" for a, url in zip(articles, urls))
assert '\n## Help center' in llms
outputs['llms.txt'] = llms.replace('\n## Help center', section + lines + '\n\n## Help center', 1)
manifest['articles'] = [{k: v for k, v in a.items() if k not in ('body', 'faq')} for a in articles]
outputs[str(MANIFEST.relative_to(ROOT))] = json.dumps(manifest, indent=2, ensure_ascii=False) + '\n'

def preserve_published_structure(generated, name):
    """Keep the published article layout when regenerating a templated article."""
    import importlib.util
    spec = importlib.util.spec_from_file_location('site_design', ROOT / 'scripts/apply-site-design.py')
    design = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(design)
    posts = design.collect()
    result = {}
    for filename, page in generated.items():
        if not filename.startswith('blog/') or filename == 'blog/index.html':
            result[filename] = page
            continue
        current_path = ROOT / filename
        post = posts.get('/' + filename)
        if current_path.exists():
            current = current_path.read_text()
            # Published pages can contain independently added protection scripts.
            current_head = current.split('</head>')[0]
            for tag in re.findall(r'<script\b[^>]*>[\s\S]*?<\/script>', current_head, re.I):
                if re.search(r'click[\s_-]*shield', tag, re.I) and tag not in page:
                    page = page.replace('</head>', tag + '\n</head>', 1)

            old_prose = re.search(r'<section class="prose">[\s\S]*?</section>', current)
            new_prose = re.search(r'<section class="prose">[\s\S]*?</section>', page)
            if old_prose and new_prose:
                plain_old = re.sub(r'<nav class="toc"[\s\S]*?</nav>', '', old_prose.group(0))
                def normalized(value):
                    value = re.sub(r'<h2\b[^>]*>', '<h2>', value)
                    return re.sub(r'\s+', ' ', value).strip()
                if normalized(plain_old) == normalized(new_prose.group(0)):
                    page = page[:new_prose.start()] + old_prose.group(0) + page[new_prose.end():]
                else:
                    # Rebuild contents when the source article itself has changed.
                    body = new_prose.group(0)
                    entries = []
                    def add_id(match):
                        label = re.sub('<[^>]+>', '', match.group(1))
                        identifier = re.sub(r'[^a-z0-9]+', '-', html.unescape(label).lower()).strip('-')
                        base = identifier
                        suffix = 2
                        while any(identifier == entry[0] for entry in entries):
                            identifier = base + '-' + str(suffix)
                            suffix += 1
                        entries.append((identifier, label))
                        return '<h2 id="' + identifier + '">' + match.group(1) + '</h2>'
                    body = re.sub(r'<h2(?:\s[^>]*)?>(.*?)</h2>', add_id, body, flags=re.S)
                    if len(entries) >= 3:
                        toc = '<nav class="toc" aria-label="Table of contents">\n  <h2>Contents</h2>\n  <ol>\n'
                        toc += ''.join('    <li><a href="#' + identifier + '">' + label + '</a></li>\n' for identifier, label in entries)
                        toc += '  </ol>\n</nav>\n\n'
                        body = body.replace('<section class="prose">', '<section class="prose">\n' + toc, 1)
                    page = page[:new_prose.start()] + body + page[new_prose.end():]

            for pattern in [
                r'<aside class="related-posts"[\s\S]*?</aside>',
                r'<nav class="prev-next"[\s\S]*?</nav>',
            ]:
                old = re.search(pattern, current)
                new = re.search(pattern, page)
                if old and new:
                    page = page[:new.start()] + old.group(0) + page[new.end():]

            old_meta = re.search(r'<p class="post-meta">[\s\S]*?</p>', current)
            new_meta = re.search(r'<p class="post-meta">[\s\S]*?</p>', page)
            if old_meta and new_meta:
                page = page[:new_meta.start()] + old_meta.group(0) + page[new_meta.end():]

            page = design.common(page, filename, posts)
        else:
            page = design.common(page, filename, posts)
        if post:
            page = design.update_post(page, post, posts)
        result[filename] = page
    return result


outputs = preserve_published_structure(outputs, 'blog')

stale = [name for name, content in outputs.items() if not (ROOT / name).exists() or (ROOT / name).read_text() != content]
if CHECK:
    assert not stale, 'Stale article output: ' + ', '.join(stale)
else:
    for name, content in outputs.items():
        (ROOT / name).write_text(content)
print(f"{'Verified' if CHECK else 'Built'} 100 article pages and all five publishing records; {min(a['wordCount'] for a in articles)}-{max(a['wordCount'] for a in articles)} source words.")
