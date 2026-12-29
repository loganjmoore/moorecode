#!/usr/bin/env python3
"""Update all existing blog posts with improved template elements."""

import os
import re
import json
import glob
from pathlib import Path

def estimate_reading_time(html_content):
    """Estimate reading time based on word count in prose sections."""
    prose_match = re.search(r'<section class="prose">(.*?)</section>', html_content, re.DOTALL)
    if not prose_match:
        return 4
    text = re.sub(r'<[^>]+>', ' ', prose_match.group(1))
    words = len(text.split())
    return max(2, round(words / 200))

def get_cover_path(slug):
    """Find cover image for a post."""
    base = f"/blog/covers/{slug}"
    for ext in ['.webp', '.jpg', '.svg']:
        path = f"/workspace{base}{ext}"
        if os.path.exists(path):
            return base + ext
    return None

def get_short_title(full_title):
    """Create a short breadcrumb title from full title."""
    title = re.sub(r'^(How do you|What is|When should|Why does|Can you|Should you)\s+', '', full_title, flags=re.IGNORECASE)
    if len(title) > 40:
        title = title[:37].rsplit(' ', 1)[0] + '...'
    return title

def update_jsonld(content, url, short_title):
    """Add BreadcrumbList to JSON-LD graph."""
    # Find and parse JSON-LD
    jsonld_match = re.search(r'<script type="application/ld\+json">\s*(.*?)\s*</script>', content, re.DOTALL)
    if not jsonld_match:
        return content
    
    try:
        jsonld = json.loads(jsonld_match.group(1))
    except json.JSONDecodeError:
        return content
    
    if '@graph' not in jsonld:
        return content
    
    # Check if BreadcrumbList already exists
    for item in jsonld['@graph']:
        if item.get('@type') == 'BreadcrumbList':
            return content
    
    # Create BreadcrumbList
    breadcrumb = {
        "@type": "BreadcrumbList",
        "@id": f"{url}#breadcrumb",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Home", "item": "https://moorecode.com/"},
            {"@type": "ListItem", "position": 2, "name": "Blog", "item": "https://moorecode.com/blog/"},
            {"@type": "ListItem", "position": 3, "name": short_title}
        ]
    }
    
    # Insert before Person entity
    new_graph = []
    for item in jsonld['@graph']:
        if item.get('@type') == 'Person' and '@id' in item and 'logan' in item['@id']:
            new_graph.append(breadcrumb)
        new_graph.append(item)
    
    jsonld['@graph'] = new_graph
    
    # Format JSON with proper indentation
    new_jsonld = json.dumps(jsonld, indent=2, ensure_ascii=False)
    
    # Replace in content
    old_script = jsonld_match.group(0)
    new_script = f'<script type="application/ld+json">\n{new_jsonld}\n</script>'
    
    return content.replace(old_script, new_script)

def update_post(filepath):
    """Update a single blog post with improved template."""
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()
    
    # Skip if already has author-box (already updated)
    if 'author-box' in content:
        return False
    
    filename = os.path.basename(filepath)
    slug = filename.replace('.html', '')
    url = f"https://moorecode.com/blog/{filename}"
    
    # Get cover path
    cover_path = get_cover_path(slug)
    
    # Get reading time
    reading_time = estimate_reading_time(content)
    
    # Get title for breadcrumb
    title_match = re.search(r'<title>([^|<]+)', content)
    full_title = title_match.group(1).strip() if title_match else "Article"
    short_title = get_short_title(full_title)
    
    # 1. Add og:image and twitter:image if cover exists
    if cover_path and 'og:image' not in content:
        og_image_tag = f'<meta property="og:image" content="https://moorecode.com{cover_path}" />'
        twitter_image_tag = f'<meta name="twitter:image" content="https://moorecode.com{cover_path}" />'
        
        content = re.sub(
            r'(<meta name="twitter:card" content="summary"[^/]*/?>)',
            f'\\1\n{og_image_tag}\n{twitter_image_tag}',
            content
        )
        content = content.replace('content="summary"', 'content="summary_large_image"')
    
    # 2. Add BreadcrumbList JSON-LD
    content = update_jsonld(content, url, short_title)
    
    # 3. Add reading time to post-meta
    post_meta_match = re.search(r'(<p class="post-meta">)([^<]+)(</p>)', content)
    if post_meta_match and 'min read' not in post_meta_match.group(2):
        old_meta = post_meta_match.group(2).strip()
        new_meta = f"{old_meta} · {reading_time} min read"
        content = content.replace(
            post_meta_match.group(0),
            f'{post_meta_match.group(1)}{new_meta}{post_meta_match.group(3)}'
        )
    
    # 4. Add breadcrumb nav before post-head
    if '<nav class="breadcrumb"' not in content:
        breadcrumb_html = f'''<nav class="breadcrumb" aria-label="Breadcrumb">
  <ol>
    <li><a href="/">Home</a></li>
    <li><a href="/blog/">Blog</a></li>
    <li aria-current="page">{short_title}</li>
  </ol>
</nav>
'''
        content = re.sub(
            r'(<article>)\s*(<header class="post-head">)',
            f'\\1\n{breadcrumb_html}\\2',
            content
        )
    
    # 5. Add author box before </article>
    author_box = '''<aside class="author-box">
  <p><strong>About the author:</strong> Logan Moore is a solo iOS and web developer based in Southside, Alabama. He builds focused software for small businesses and writes about practical development topics on the <a href="/blog/">MooreCode blog</a>.</p>
</aside>

'''
    content = re.sub(
        r'(</section>)\s*(</article>)',
        f'\\1\n\n{author_box}\\2',
        content
    )
    
    # Write updated content
    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(content)
    
    return True

def main():
    blog_dir = '/workspace/blog'
    posts = glob.glob(f'{blog_dir}/*.html')
    
    updated = 0
    skipped = 0
    
    for post in sorted(posts):
        if os.path.basename(post) == 'index.html':
            continue
        
        if update_post(post):
            updated += 1
            print(f"Updated: {os.path.basename(post)}")
        else:
            skipped += 1
    
    print(f"\nTotal: {updated} updated, {skipped} skipped")

if __name__ == '__main__':
    main()
