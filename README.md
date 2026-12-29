# moorecode

Source for [moorecode.com](https://moorecode.com) — Logan Moore's personal site.

Static site, deployed from the `main` branch through Render at [moorecode.com](https://moorecode.com).

## Site design

The shared dark design is in `style.css`. New blog and AI news pages should use the existing page structure, include `/style.css`, and load `/navigation.js`. The shared script applies the current branding to pages published with the older markup.

To refresh published pages, blog cards, and branding, run `python3 scripts/apply-site-design.py`. Categories, excerpts, and image assignments are stored in `scripts/site-design-data.json`; image sources and licenses are in `assets/photos/credits.json`. The browser fallback reads `assets/brand/site-design.json`.
