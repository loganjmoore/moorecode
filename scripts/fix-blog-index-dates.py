#!/usr/bin/env python3
"""Fix dates in blog index cards by pulling from post files."""

import re
from pathlib import Path
from datetime import datetime

BLOG_DIR = Path(__file__).parent.parent / 'blog'
INDEX_FILE = BLOG_DIR / 'index.html'

def format_date_human(date_iso):
    """Convert ISO date to human readable format."""
    try:
        dt = datetime.strptime(date_iso, '%Y-%m-%d')
        return dt.strftime('%B %d, %Y').replace(' 0', ' ')
    except (ValueError, TypeError):
        return ''

def get_post_date(slug):
    """Get date from a post file."""
    post_file = BLOG_DIR / f'{slug}.html'
    if not post_file.exists():
        return None, None
    
    with open(post_file, 'r', encoding='utf-8') as f:
        content = f.read()
    
    # Get date from JSON-LD
    date_match = re.search(r'"datePublished":\s*"(\d{4}-\d{2}-\d{2})"', content)
    if date_match:
        date_iso = date_match.group(1)
        return date_iso, format_date_human(date_iso)
    
    return None, None

def main():
    with open(INDEX_FILE, 'r', encoding='utf-8') as f:
        content = f.read()
    
    # Find cards with empty datetime
    pattern = re.compile(
        r'(<a class="post-card-media" href="/blog/([^"]+)\.html"[^>]*>.*?'
        r'<time datetime="">)</time>',
        re.DOTALL
    )
    
    fixed_count = 0
    
    def fix_date(match):
        nonlocal fixed_count
        slug = match.group(2)
        date_iso, date_human = get_post_date(slug)
        
        if date_iso and date_human:
            fixed_count += 1
            prefix = match.group(1).replace('datetime=""', f'datetime="{date_iso}"')
            return f'{prefix}{date_human}</time>'
        return match.group(0)
    
    new_content = pattern.sub(fix_date, content)
    
    if fixed_count > 0:
        with open(INDEX_FILE, 'w', encoding='utf-8') as f:
            f.write(new_content)
        print(f"Fixed dates in {fixed_count} post cards")
    else:
        print("No empty dates found to fix")

if __name__ == '__main__':
    main()
