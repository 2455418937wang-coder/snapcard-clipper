import assert from 'node:assert/strict';
import test from 'node:test';
import { parseBoldSegments, wrapRichText } from '../extension/lib/card-renderer.js';
import { CARD_RATIOS, CARD_THEMES, FONT_STACKS } from '../extension/lib/themes.js';

test('themes and ratios contain expected free/pro mix with unique ids', () => {
  const themeIds = new Set(CARD_THEMES.map((t) => t.id));
  assert.equal(themeIds.size, CARD_THEMES.length);
  assert.equal(CARD_THEMES.filter((t) => !t.pro).length, 4);
  assert.equal(CARD_THEMES.filter((t) => t.pro).length, 6);

  const ratioIds = new Set(CARD_RATIOS.map((r) => r.id));
  assert.equal(ratioIds.size, CARD_RATIOS.length);
  assert.equal(CARD_RATIOS.filter((r) => !r.pro).length, 3);
  assert.equal(CARD_RATIOS.filter((r) => r.pro).length, 1);

  assert.ok(Object.keys(FONT_STACKS).length >= 3);
});

test('parseBoldSegments extracts inline bold markers', () => {
  assert.deepEqual(parseBoldSegments('Keep **focus** on **impact**.'), [
    { text: 'Keep ', bold: false },
    { text: 'focus', bold: true },
    { text: ' on ', bold: false },
    { text: 'impact', bold: true },
    { text: '.', bold: false },
  ]);
});

test('wrapRichText keeps Latin words intact and avoids CJK punctuation at line start', () => {
  const measure = (txt) => [...txt].reduce((w, ch) => w + (/[\u4e00-\u9fff，。！？]/.test(ch) ? 2 : 1), 0);
  const lines = wrapRichText('你好世界。hello world', 8, measure);
  const flat = lines.map((l) => l.map((r) => r.text).join(''));

  for (const line of flat) {
    assert.ok(!/^[，。！？]/.test(line), `Line must not start with forbidden punctuation: "${line}"`);
  }
  assert.ok(flat.some((l) => l.includes('hello')), 'Latin word should stay intact');
});
