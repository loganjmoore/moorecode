#!/usr/bin/env python3
"""Update all existing blog posts with improved template elements."""

import os
import re
import glob
from pathlib import Path

def estimate_reading_time(html_content):
    """Estimate reading time based on word count in prose sections."""
    # Extract text from prose section
    prose_match = re.search(r'<section class="prose">(.*?)</section>', html_content, re.DOTALL)
    if not prose_match:
        return 4  # default
    
    # Strip HTML tags
    text = re.sub(r'<[^>]+>', ' ', prose_match.group(1))
    words = len(text.split())
    minutes = max(2, round(words / 200))  # 200 words per minute
    return minutes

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
    # Remove question prefix
    title = re.sub(r'^(How do you|What is|When should|Why does|Can you|Should you)\s+', '', full_title, flags=re.IGNORECASE)
    # Truncate if too long
    if len(title) > 40:
        title = title[:37].rsplit(' ', 1)[0] + '...'
    return title

def add_breadcrumb_jsonld(content, url):
    """Add BreadcrumbList to existing JSON-LD graph."""
    # Extract headline for short title
    headline_match = re.search(r'"headline":\s*"([^"]+)"', content)
    headline = headline_match.group(1) if headline_match else "Article"
    short_title = get_short_title(headline)
    
    breadcrumb_json = f''',
    {{
      "@type": "BreadcrumbList",
      "@id": "{url}#breadcrumb",
      "itemListElement": [
        {{"@type": "ListItem", "position": 1, "name": "Home", "item": "https://moorecode.com/"}},
        {{"@type": "ListItem", "position": 2, "name": "Blog", "item": "https://moorecode.com/blog/"}},
        {{"@type": "ListItem", "position": 3, "name": "{short_title}"}}
      ]
    }}'''
    
    # Find the last item in @graph before Person and insert after it
    # Look for pattern: }], then whitespace, then {"@type": "Person"
    pattern = r'(\}\s*\]\s*\},)\s*(\{\s*"@type":\s*"Person")'
    if re.search(pattern, content, re.DOTALL):
        return re.sub(pattern, r'\1' + breadcrumb_json + r',\n    \2', content, count=1, flags=re.DOTALL)
    
    # Alternative: insert before Person entity
    pattern2 = r'(\s*)(\{\s*"@type":\s*"Person",\s*"@id":\s*"https://moorecode\.com/#logan")'
    return re.sub(pattern2, breadcrumb_json + r',\1\2', content, count=1, flags=re.DOTALL)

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
    
    # Get short title for breadcrumb
    title_match = re.search(r'<title>([^|<]+)', content)
    full_title = title_match.group(1).strip() if title_match else "Article"
    short_title = get_short_title(full_title)
    
    # 1. Add og:image and twitter:image if cover exists
    if cover_path:
        og_image_tag = f'<meta property="og:image" content="https://moorecode.com{cover_path}" />'
        twitter_image_tag = f'<meta name="twitter:image" content="https://moorecode.com{cover_path}" />'
        
        # Add after twitter:card if not already present
        if 'og:image' not in content:
            content = re.sub(
                r'(<meta name="twitter:card" content="summary"[^/]*/?>)',
                f'\\1\n{og_image_tag}\n{twitter_image_tag}',
                content
            )
            # Also upgrade to summary_large_image if we have an image
            content = content.replace('content="summary"', 'content="summary_large_image"')
    
    # 2. Add BreadcrumbList JSON-LD
    if 'BreadcrumbList' not in content:
        content = add_breadcrumb_jsonld(content, url)
    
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
    
    for post in posts:
        if os.path.basename(post) == 'index.html':
            continue
        
        if update_post(post):
            updated += 1
            print(f"Updated: {os.path.basename(post)}")
        else:
            skipped += 1
    
    print(f"\nTotal: {updated} updated, {skipped} skipped (already had author-box)")

if __name__ == '__main__':
    main()
