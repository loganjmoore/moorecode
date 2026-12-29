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
    for (const file of ['scripts/build-help.mjs', 'docs/help.json', 'sitemap.xml', 'llms.txt']) copyFileSync(join(root, file), join(fixture, file));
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
