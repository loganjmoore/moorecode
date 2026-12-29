import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

test('the real help builder retains published routes outside the current catalog', () => {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  const fixture = mkdtempSync(join(tmpdir(), 'moorecode-help-preservation-'));
  try {
    for (const dir of ['scripts', 'docs', 'help/previously-published']) mkdirSync(join(fixture, dir), { recursive: true });
    for (const file of ['scripts/build-help.mjs', 'docs/help.json', 'docs/page-photos.json', 'sitemap.xml', 'llms.txt']) copyFileSync(join(root, file), join(fixture, file));
    const retained = '<!doctype html><title>Previously published instructions</title><p>Retained source.</p>\n';
    const route = join(fixture, 'help/previously-published/index.html');
    writeFileSync(route, retained);
    execFileSync(process.execPath, [join(fixture, 'scripts/build-help.mjs')], { stdio: 'pipe' });
    assert.equal(readFileSync(route, 'utf8'), retained);
    assert.ok(existsSync(join(fixture, 'help/index.html')));
    execFileSync(process.execPath, [join(fixture, 'scripts/build-help.mjs'), '--check'], { stdio: 'pipe' });
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
});

test('regeneration retains existing consent configuration and adapters once on published help pages', () => {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  const fixture = mkdtempSync(join(tmpdir(), 'moorecode-help-analytics-'));
  try {
    for (const dir of ['scripts', 'docs', 'help']) mkdirSync(join(fixture, dir), { recursive: true });
    for (const file of ['scripts/build-help.mjs', 'docs/help.json', 'docs/page-photos.json', 'sitemap.xml', 'llms.txt']) copyFileSync(join(root, file), join(fixture, file));
    const config = '<script id="moore-analytics-config" type="application/json">{"product":"fixture.example","consentKind":"accepted"}</script>';
    const adapter = "<script defer src='/moore-product-analytics.js'></script>";
    const protection = '<script defer src="https://protection.example/click-shield.js"></script>';
    const tags = [config, adapter, protection];
    const slug = JSON.parse(readFileSync(join(fixture, 'docs/help.json'), 'utf8')).articles[0].slug;
    mkdirSync(join(fixture, 'help', slug), { recursive: true });
    const pages = ['help/index.html', 'help/' + slug + '/index.html'];
    for (const page of pages) writeFileSync(join(fixture, page), '<html><head>' + tags.join('\n') + '<script src="/unrelated.js"></script></head><body>Published</body></html>');
    const build = () => execFileSync(process.execPath, [join(fixture, 'scripts/build-help.mjs')], { stdio: 'pipe' });
    build();
    for (const page of pages) {
      const body = readFileSync(join(fixture, page), 'utf8');
      for (const tag of tags) assert.equal(body.split(tag).length - 1, 1, page + ': ' + tag);
      assert.ok(!body.includes('/unrelated.js'));
    }
    const first = pages.map(page => readFileSync(join(fixture, page), 'utf8'));
    build();
    assert.deepEqual(pages.map(page => readFileSync(join(fixture, page), 'utf8')), first);
    execFileSync(process.execPath, [join(fixture, 'scripts/build-help.mjs'), '--check'], { stdio: 'pipe' });
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
});
