"""Audit the December 2026 article batch against its recorded Git baseline."""
from pathlib import Path
import json
import subprocess
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
batch = json.loads((ROOT / "docs/seo-articles-2026-12-21.json").read_text())
baseline = batch["baselineCommit"]


def git(*args):
    return subprocess.check_output(["rtk", "proxy", "git", *args], cwd=ROOT)


tracked = git("ls-tree", "-r", "--name-only", baseline).decode().splitlines()
before = {p for p in tracked if p.startswith("blog/") and p.endswith(".html") and p != "blog/index.html"}
after = {str(p.relative_to(ROOT)) for p in (ROOT / "blog").glob("*.html") if p.name != "index.html"}
expected = {f"blog/{a['slug']}.html" for a in batch["articles"]}
assert len(before) == 70
assert len(expected) == 100
assert after - before == expected
assert not before - after
assert not before & expected

# Existing content is preserved; the blog discovery page is the only HTML edit.
for filename in tracked:
    if filename.endswith(".html") and filename != "blog/index.html":
        assert (ROOT / filename).read_bytes() == git("show", f"{baseline}:{filename}"), filename

rss = ET.parse(ROOT / "feed.xml").getroot()
items = rss.findall("channel/item")
assert len(items) == 170
urls = [item.findtext("link") for item in items]
assert len(set(urls)) == 170
assert set(urls[:100]) == {"https://moorecode.com/" + p for p in expected}
for item in items[:100]:
    assert item.findtext("guid") == item.findtext("link")
    assert item.findtext("pubDate") == "Mon, 21 Dec 2026 12:00:00 +0000"

sm = ET.parse(ROOT / "sitemap.xml").getroot()
namespace = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
locations = [node.text for node in sm.findall("sm:url/sm:loc", namespace)]
assert len(locations) == len(set(locations))
assert {"https://moorecode.com/" + p for p in expected} <= set(locations)
print("Baseline audit passed: exactly 100 new blog articles, 70 existing blog articles unchanged, all other existing HTML unchanged; RSS and sitemap XML valid.")
