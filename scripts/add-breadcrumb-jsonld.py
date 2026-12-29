#!/usr/bin/env python3
"""Add BreadcrumbList JSON-LD to blog posts that don't have it."""

import os
import re
import glob

def get_short_title(full_title):
    """Create a short breadcrumb title from full title."""
    title = re.sub(r'^(How do you|What is|When should|Why does|Can you|Should you)\s+', '', full_title, flags=re.IGNORECASE)
    if len(title) > 40:
        title = title[:37].rsplit(' ', 1)[0] + '...'
    return title

def add_breadcrumb_to_file(filepath):
    """Add BreadcrumbList JSON-LD to a file."""
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()
    
    if 'BreadcrumbList' in content:
        return False
    
    filename = os.path.basename(filepath)
    url = f"https://moorecode.com/blog/{filename}"
    
    # Get headline
    headline_match = re.search(r'"headline":\s*"([^"]+)"', content)
    headline = headline_match.group(1) if headline_match else "Article"
    short_title = get_short_title(headline).replace('"', '\\"')
    
    breadcrumb_block = f'''    {{
      "@type": "BreadcrumbList",
      "@id": "{url}#breadcrumb",
      "itemListElement": [
        {{"@type": "ListItem", "position": 1, "name": "Home", "item": "https://moorecode.com/"}},
        {{"@type": "ListItem", "position": 2, "name": "Blog", "item": "https://moorecode.com/blog/"}},
        {{"@type": "ListItem", "position": 3, "name": "{short_title}"}}
      ]
    }},
'''
    
    # Insert after "@graph": [ and the first entity (BlogPosting or FAQPage)
    # Find the closing of the first main entity before Person
    pattern = r'("@graph":\s*\[\s*\{[^}]*"@type":\s*"BlogPosting"[^}]*\})'
    
    # Simpler approach: insert before Person entity
    pattern = r'(\n\s*)(\{\s*"@type":\s*"Person")'
    if re.search(pattern, content):
        content = re.sub(pattern, r'\1' + breadcrumb_block + r'\2', content, count=1)
        
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(content)
        return True
    
    return False

def main():
    blog_dir = '/workspace/blog'
    posts = glob.glob(f'{blog_dir}/*.html')
    
    updated = 0
    for post in posts:
        if os.path.basename(post) == 'index.html':
            continue
        if add_breadcrumb_to_file(post):
            updated += 1
            print(f"Added BreadcrumbList: {os.path.basename(post)}")
    
    print(f"\nTotal: {updated} files updated")

if __name__ == '__main__':
    main()
