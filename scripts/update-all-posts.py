#!/usr/bin/env python3
"""
Update all blog posts with:
- Related posts section (3 posts from same category with cover thumbnails)
- Prev/next links
- TOC for posts with 3+ h2s
"""

import os
import re
import json
from pathlib import Path
from collections import defaultdict
from datetime import datetime

ROOT = Path(__file__).resolve().parent.parent
BLOG_DIR = ROOT / 'blog'
COVERS_DIR = BLOG_DIR / 'covers'

def extract_post_metadata(filepath):
    """Extract metadata from a blog post HTML file."""
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()
    
    # Extract JSON-LD
    json_ld_match = re.search(r'<script type="application/ld\+json">\s*(\{.*?\})\s*</script>', content, re.DOTALL)
    if not json_ld_match:
        return None
    
    try:
        data = json.loads(json_ld_match.group(1))
    except json.JSONDecodeError:
        return None
    
    # Find BlogPosting or NewsArticle in @graph
    post_data = None
    graph = data.get('@graph', [])
    for item in graph:
        if item.get('@type') in ['BlogPosting', 'NewsArticle']:
            post_data = item
            break
    
    if not post_data:
        return None
    
    # Extract title
    title_match = re.search(r'<title>([^<]+)</title>', content)
    title = title_match.group(1).replace(' | MooreCode', '').strip() if title_match else ''
    
    # Extract h2s for TOC
    h2s = re.findall(r'<h2[^>]*>([^<]+)</h2>', content)
    
    slug = filepath.stem
    
    return {
        'slug': slug,
        'filepath': filepath,
        'title': title,
        'headline': post_data.get('headline', title),
        'description': post_data.get('description', ''),
        'category': post_data.get('articleSection', 'General'),
        'date': post_data.get('datePublished', ''),
        'h2s': h2s,
        'content': content
    }

def get_cover_path(slug):
    """Find cover image for a post."""
    for ext in ['.webp', '.jpg', '.svg', '.png']:
        cover_file = COVERS_DIR / f'{slug}{ext}'
        if cover_file.exists():
            return f'/blog/covers/{slug}{ext}'
    return None

def generate_toc(h2s):
    """Generate table of contents HTML for posts with 3+ h2s."""
    if len(h2s) < 3:
        return None
    
    items = []
    for h2 in h2s:
        # Create anchor-safe ID
        anchor = re.sub(r'[^a-z0-9]+', '-', h2.lower()).strip('-')
        items.append(f'    <li><a href="#{anchor}">{h2}</a></li>')
    
    return f'''<nav class="toc" aria-label="Table of contents">
  <h2>Contents</h2>
  <ol>
{chr(10).join(items)}
  </ol>
</nav>'''

def generate_related_posts(current_slug, category, all_posts):
    """Generate related posts section with 3 posts from same category."""
    same_category = [p for p in all_posts if p['category'] == category and p['slug'] != current_slug]
    
    # Sort by date descending, take first 3
    same_category.sort(key=lambda x: x['date'], reverse=True)
    related = same_category[:3]
    
    if not related:
        # Fallback to any category
        all_other = [p for p in all_posts if p['slug'] != current_slug]
        all_other.sort(key=lambda x: x['date'], reverse=True)
        related = all_other[:3]
    
    if not related:
        return None
    
    items = []
    for post in related:
        cover = get_cover_path(post['slug'])
        cover_html = f'<img src="{cover}" alt="" width="120" height="63" loading="lazy" class="related-cover" />' if cover else ''
        items.append(f'''  <li>
    <a href="/blog/{post['slug']}.html">
      {cover_html}
      <span class="related-title">{post['headline']}</span>
    </a>
  </li>''')
    
    return f'''<aside class="related-posts" aria-labelledby="related-heading">
  <h2 id="related-heading">Related posts</h2>
  <ul>
{chr(10).join(items)}
  </ul>
</aside>'''

def generate_prev_next(current_slug, sorted_posts):
    """Generate prev/next navigation links."""
    slugs = [p['slug'] for p in sorted_posts]
    try:
        idx = slugs.index(current_slug)
    except ValueError:
        return None
    
    links = []
    
    # Previous (newer) post
    if idx > 0:
        prev_post = sorted_posts[idx - 1]
        links.append(f'<a href="/blog/{prev_post["slug"]}.html" class="prev-link" rel="prev"><span class="nav-label">Previous</span><span class="nav-title">{prev_post["headline"]}</span></a>')
    
    # Next (older) post
    if idx < len(sorted_posts) - 1:
        next_post = sorted_posts[idx + 1]
        links.append(f'<a href="/blog/{next_post["slug"]}.html" class="next-link" rel="next"><span class="nav-label">Next</span><span class="nav-title">{next_post["headline"]}</span></a>')
    
    if not links:
        return None
    
    return f'''<nav class="prev-next" aria-label="Post navigation">
  {chr(10).join(f"  {link}" for link in links)}
</nav>'''

def add_h2_ids(content, h2s):
    """Add IDs to h2 elements for TOC linking."""
    for h2 in h2s:
        anchor = re.sub(r'[^a-z0-9]+', '-', h2.lower()).strip('-')
        # Only add id if not already present
        pattern = f'<h2>({re.escape(h2)})</h2>'
        replacement = f'<h2 id="{anchor}">\\1</h2>'
        content = re.sub(pattern, replacement, content)
    return content

def update_post(post, all_posts, sorted_posts):
    """Update a single post with TOC, related posts, and prev/next."""
    content = post['content']
    modified = False
    
    # Check if already has these elements
    has_toc = 'class="toc"' in content
    has_related = 'class="related-posts"' in content
    has_prev_next = 'class="prev-next"' in content
    
    # Generate TOC if needed (3+ h2s and not already present)
    toc_html = None
    if len(post['h2s']) >= 3 and not has_toc:
        toc_html = generate_toc(post['h2s'])
        content = add_h2_ids(content, post['h2s'])
        modified = True
    
    # Generate related posts if not present
    related_html = None
    if not has_related:
        related_html = generate_related_posts(post['slug'], post['category'], all_posts)
        modified = True
    
    # Generate prev/next if not present
    prev_next_html = None
    if not has_prev_next:
        prev_next_html = generate_prev_next(post['slug'], sorted_posts)
        modified = True
    
    if not modified:
        return content, False
    
    # Insert TOC after post-cover image (if exists) or after post-head header
    if toc_html:
        if '<img class="post-cover"' in content:
            content = re.sub(
                r'(<img class="post-cover"[^>]+/>)\s*\n',
                f'\\1\n\n{toc_html}\n\n',
                content
            )
        else:
            # Insert after </header> in post-head
            content = re.sub(
                r'(</header>)\s*(<img class="post-cover"|<section class="prose">)',
                f'\\1\n\n{toc_html}\n\n\\2',
                content
            )
    
    # Insert related posts and prev/next before author-box
    insert_before_author = ''
    if related_html:
        insert_before_author += related_html + '\n\n'
    if prev_next_html:
        insert_before_author += prev_next_html + '\n\n'
    
    if insert_before_author:
        content = re.sub(
            r'(<aside class="author-box">)',
            f'{insert_before_author}\\1',
            content
        )
    
    return content, True

def main():
    # Collect all posts
    post_files = list(BLOG_DIR.glob('*.html'))
    post_files = [f for f in post_files if f.name != 'index.html']
    
    print(f'Found {len(post_files)} blog posts')
    
    all_posts = []
    for filepath in post_files:
        meta = extract_post_metadata(filepath)
        if meta:
            all_posts.append(meta)
    
    print(f'Extracted metadata from {len(all_posts)} posts')
    
    # Sort by date descending (newest first)
    sorted_posts = sorted(all_posts, key=lambda x: x['date'], reverse=True)
    
    # Count posts needing TOC
    need_toc = sum(1 for p in all_posts if len(p['h2s']) >= 3 and 'class="toc"' not in p['content'])
    print(f'Posts that need TOC (3+ h2s): {need_toc}')
    
    # Update each post
    updated = 0
    for post in all_posts:
        new_content, was_modified = update_post(post, all_posts, sorted_posts)
        if was_modified:
            with open(post['filepath'], 'w', encoding='utf-8') as f:
                f.write(new_content)
            updated += 1
            print(f'  Updated: {post["slug"]}')
    
    print(f'\nUpdated {updated} posts')
    
    # Verification counts
    print('\n=== Verification ===')
    
    toc_count = 0
    related_count = 0
    prev_next_count = 0
    
    for filepath in post_files:
        with open(filepath, 'r', encoding='utf-8') as f:
            content = f.read()
        if 'class="toc"' in content:
            toc_count += 1
        if 'class="related-posts"' in content:
            related_count += 1
        if 'class="prev-next"' in content:
            prev_next_count += 1
    
    total = len(post_files)
    print(f'Posts with TOC: {toc_count}/{total}')
    print(f'Posts with related posts: {related_count}/{total}')
    print(f'Posts with prev/next: {prev_next_count}/{total}')

if __name__ == '__main__':
    main()
