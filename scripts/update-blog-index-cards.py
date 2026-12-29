#!/usr/bin/env python3
"""Update blog index to add cover images to all post cards."""

import os
import re
from pathlib import Path

BLOG_DIR = Path(__file__).parent.parent / 'blog'
INDEX_FILE = BLOG_DIR / 'index.html'

def format_date_human(date_iso):
    """Convert ISO date to human readable format."""
    from datetime import datetime
    try:
        dt = datetime.strptime(date_iso, '%Y-%m-%d')
        return dt.strftime('%B %d, %Y').replace(' 0', ' ')
    except (ValueError, TypeError):
        return ''

def get_post_data(slug):
    """Extract title, description, date, section from a post file."""
    post_file = BLOG_DIR / f'{slug}.html'
    if not post_file.exists():
        return None
    
    with open(post_file, 'r', encoding='utf-8') as f:
        content = f.read()
    
    # Get title
    title_match = re.search(r'<title>([^<|]+)', content)
    title = title_match.group(1).strip() if title_match else slug.replace('-', ' ').title()
    
    # Get description
    desc_match = re.search(r'<meta name="description" content="([^"]+)"', content)
    desc = desc_match.group(1).strip() if desc_match else ''
    
    # Get date from JSON-LD first (more reliable)
    date_match = re.search(r'"datePublished":\s*"(\d{4}-\d{2}-\d{2})"', content)
    if not date_match:
        # Try time element
        date_match = re.search(r'<time datetime="(\d{4}-\d{2}-\d{2})">', content)
    date_iso = date_match.group(1) if date_match else ''
    
    # Get human date
    if date_iso:
        date_human = format_date_human(date_iso)
    else:
        date_human = ''
    
    # Get section
    section_match = re.search(r'"articleSection":\s*"([^"]+)"', content)
    section = section_match.group(1) if section_match else 'Blog'
    
    return {
        'title': title,
        'description': desc,
        'date_iso': date_iso,
        'date_human': date_human,
        'section': section,
        'slug': slug
    }

def get_cover_path(slug):
    """Find cover image for a post, preferring webp."""
    covers_dir = BLOG_DIR / 'covers'
    for ext in ['.webp', '.jpg', '.svg']:
        cover_path = covers_dir / f'{slug}{ext}'
        if cover_path.exists():
            return f'/blog/covers/{slug}{ext}'
    return None

def create_post_card(post_data, cover_path, is_eager=False):
    """Create the full post card HTML."""
    slug = post_data['slug']
    title = post_data['title']
    desc = post_data['description']
    date_iso = post_data['date_iso']
    date_human = post_data['date_human']
    section = post_data['section']
    
    loading = 'eager' if is_eager else 'lazy'
    search_text = f"{title.lower()} {desc.lower()} {section.lower()}"
    topic = section.lower().replace(' ', '-')
    
    cover_html = ''
    if cover_path:
        cover_html = f'''<a class="post-card-media" href="/blog/{slug}.html" tabindex="-1" aria-hidden="true"><img src="{cover_path}" width="1200" height="630" alt="" loading="{loading}" decoding="async" /></a>
    '''
    
    return f'''  <li class="post-card" data-topic="{topic}" data-search="{search_text}">
    {cover_html}<div class="post-card-body">
      <p class="post-card-meta"><time datetime="{date_iso}">{date_human}</time><span class="post-card-topic">{section}</span></p>
      <h2><a href="/blog/{slug}.html">{title}</a></h2>
      <p>{desc}</p>
    </div>
  </li>
'''

def main():
    with open(INDEX_FILE, 'r', encoding='utf-8') as f:
        content = f.read()
    
    # Find old-style post cards (no cover image, have .arrow link)
    old_card_pattern = re.compile(
        r'<li class="post-card">\s*<div>\s*'
        r'<h2><a href="/blog/([^"]+)\.html">([^<]+)</a></h2>\s*'
        r'<p>([^<]+)</p>\s*'
        r'<a class="arrow"[^>]*>[^<]+</a>\s*'
        r'</div>\s*</li>',
        re.MULTILINE
    )
    
    updated_count = 0
    
    def replace_card(match):
        nonlocal updated_count
        slug = match.group(1)
        
        post_data = get_post_data(slug)
        if not post_data:
            return match.group(0)
        
        cover_path = get_cover_path(slug)
        new_card = create_post_card(post_data, cover_path)
        updated_count += 1
        return new_card
    
    new_content = old_card_pattern.sub(replace_card, content)
    
    if updated_count > 0:
        with open(INDEX_FILE, 'w', encoding='utf-8') as f:
            f.write(new_content)
        print(f"Updated {updated_count} post cards with covers")
    else:
        print("No old-style post cards found to update")

if __name__ == '__main__':
    main()
