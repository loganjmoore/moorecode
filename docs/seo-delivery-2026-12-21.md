# December 21 article batch

Added exactly 100 new articles dated 2026-12-21. The site now has 170 blog articles. All 70 prior blog articles and all other pre-existing HTML pages except the blog index remain byte-for-byte unchanged against `b5fb82cf4874162c63b3e760783233c8d7bbf8ea`.

The articles cover separate software engineering, indie app building, maker assembly, and static-web/practical-tech questions. Each has a direct opening answer, topic definition, H2 sections, practical checklist, worked hypothetical example, and at least three visible FAQs mirrored in structured data. Rendered article text is 627-757 words per page. There are no new product pricing, integration, customer-result, or testimonial claims.

## Publishing and editing

- Authoritative editorial sources: `docs/article-batch-2026-12-21/*.txt`.
- Inventory and article metadata: `docs/seo-articles-2026-12-21.json`.
- Regenerate: `rtk proxy python3 scripts/build-article-batch.py`.
- Check for stale generated output: `rtk proxy python3 scripts/build-article-batch.py --check`.
- Outputs follow the existing static HTML article layout, including canonical, Open Graph, BlogPosting, FAQPage, author, navigation, and consented analytics markup.
- Every article appears in the blog cards, exactly one topic-navigation group, Blog JSON-LD, RSS, sitemap, and llms.txt.
- There is no package.json, framework build, or separate route/prerender registry. The generated HTML files are the deployable pages.
- Existing 50/70 assertions were updated to account for both batches and 170 total articles. The previous batch's own content and metadata assertions remain intact.

## Verification

| Check | Result |
| --- | --- |
| Article build and reproducibility check | PASS: exactly 100 pages and synchronized discovery records |
| `node scripts/build-help.mjs --check` | PASS: 22 help articles remain current |
| `node --test tests/posthog/*.test.mjs tests/seo/*.test.mjs` | PASS: all 13 tests/suites reported by Node |
| `python3 tests/portfolio_paths.py` | PASS: 9 tests |
| `python3 scripts/verify-article-batch.py` | PASS: exact addition count, prior HTML preservation, valid RSS and sitemap XML |
| Unique new titles, H1s, canonicals, FAQ consistency, dates, discovery | PASS |
| Entire sitemap internal link/asset/fragment crawl | PASS: 4,391 references, zero broken targets |
| Local HTTP serving | PASS: all 100 new URLs returned 200 and exactly matched built file bytes |
| Substantial repeated paragraphs | PASS: none introduced against existing or new article bodies |
| Editorial intent review and five-word sequence comparison | PASS: no duplicate intent identified; highest shared sequence fraction below 0.62% |
| Browser script and shared JavaScript syntax | PASS |
| `git diff --check` | PASS |
| Rendered desktop/mobile verification | BLOCKED: Chrome exited with SIGABRT in this restricted environment; the browser-access host was unavailable |

HTTP receipts and the lexical overlap review are in `docs/seo-evidence-2026-12-21/`. Lexical similarity is supplementary evidence, not a mathematical guarantee of semantic uniqueness. The existing-content inventory, new titles, opening answers, and outlines were also reviewed for intent overlap.

## Visual verification limitation

No rendered screenshots or visual pass are claimed. The existing CSS, navigation layout, article shell, and footer were reused. The Impeccable detector was attempted; its available output contained warnings about the incumbent Inter font and single-family typography, which the product design contract explicitly preserves. Detector output was truncated, so it is not treated as a complete visual audit.

A repeatable browser check is available as `scripts/check-article-batch-browser.mjs`. With a local server on port 4173, set `PLAYWRIGHT_ENTRY` to an installed Playwright `index.mjs` and run the script. It checks all 100 pages at 390px and 1280px, representative JavaScript-disabled reading journeys, index navigation, overflow, and screenshot evidence. Browser tooling was installed under `/tmp/moorecode-seo-browser`, not added to the site's dependencies.

No commit, push, deployment, or publication was performed. Changes remain in the working tree for review.
