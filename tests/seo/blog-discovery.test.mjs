import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

test('published blog cards remain discoverable through real search and topic controls', () => {
  const html = readFileSync(new URL('../../blog/index.html', import.meta.url), 'utf8');
  const cards = [...html.matchAll(/<li class="post-card"([^>]*)>([\s\S]*?)<\/li>/g)].map(([, attrs, body]) => ({
    attrs, body, hidden: false,
    getAttribute(name) { return this.attrs.match(new RegExp(name + '="([^"]*)"'))?.[1] ?? null; },
    classList: { toggle() {} },
  }));
  const published = readdirSync(new URL('../../blog/', import.meta.url)).filter(name => name.endsWith('.html') && name !== 'index.html');
  assert.equal(cards.length, published.length);
  const filters = [...html.matchAll(/class="blog-chip" data-filter="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(filters, ['all', 'software-engineering', 'indie-apps', 'web-publishing', '3d-printing', 'business', 'ai-news']);
  for (const card of cards) {
    assert.ok(card.getAttribute('data-topic'), 'every displayed article needs a filter topic');
    assert.ok(card.getAttribute('data-search'), 'every displayed article needs searchable text');
  }
  const element = () => ({ value: '', handlers: {}, addEventListener(name, cb) { this.handlers[name] = cb; }, setAttribute() {} });
  const search = element();
  const count = element();
  const chip = element();
  chip.getAttribute = () => 'software-engineering';
  const elements = { 'blog-posts': { querySelectorAll: () => cards }, 'blog-search': search, 'blog-count': count };
  runInNewContext(readFileSync(new URL('../../blog/blog-index.js', import.meta.url), 'utf8'), {
    document: { getElementById: id => elements[id], querySelectorAll: () => [chip], documentElement: { classList: { add() {} } } },
  });
  search.value = 'duplicate form';
  search.handlers.input();
  assert.ok(cards.some(card => !card.hidden && card.body.includes('prevent-double-submit.html')));
  assert.ok(cards.filter(card => !card.hidden).every(card => ['duplicate', 'form'].every(word => card.getAttribute('data-search').includes(word))));
  search.value = '';
  chip.handlers.click();
  assert.ok(cards.some(card => !card.hidden && card.body.includes('prevent-double-submit.html')));
  assert.ok(cards.filter(card => !card.hidden).every(card => card.getAttribute('data-topic') === 'software-engineering'));
});
