import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeReadingStats,
  formatMarkdownDocument,
  renderBlocks,
  splitQuoteChunks,
} from '../extension/lib/markdown.js';

test('renderBlocks converts rich AST nodes cleanly to GFM Markdown', () => {
  const blocks = [
    { t: 'heading', level: 2, c: [{ t: 'text', v: '核心观点' }] },
    {
      t: 'p',
      c: [
        { t: 'text', v: '支持 ' },
        { t: 'strong', c: [{ t: 'text', v: '加粗' }] },
        { t: 'text', v: '、' },
        { t: 'code', v: 'inline()`' },
        { t: 'text', v: ' 和 ' },
        { t: 'a', href: 'https://example.com/a?utm_source=test', c: [{ t: 'text', v: '链接' }] },
      ],
    },
    {
      t: 'blockquote',
      c: [{ t: 'p', c: [{ t: 'text', v: '少即是多。' }] }],
    },
    {
      t: 'list',
      ordered: false,
      items: [
        { checked: true, c: [{ t: 'p', c: [{ t: 'text', v: '已完成项' }] }] },
        { checked: false, c: [{ t: 'p', c: [{ t: 'text', v: '待办项' }] }] },
      ],
    },
    { t: 'pre', lang: 'js', v: 'const x = 1;\nconsole.log(x);' },
    {
      t: 'table',
      rows: [
        [[{ t: 'text', v: '列A' }], [{ t: 'text', v: '列B|竖线' }]],
        [[{ t: 'text', v: '1' }], [{ t: 'text', v: '2' }]],
      ],
    },
  ];

  const md = renderBlocks(blocks);
  assert.match(md, /^## 核心观点/m);
  assert.match(md, /\*\*加粗\*\*/);
  assert.match(md, /``inline\(\)` ``|``inline\(\)` ``|``inline\(\)`/);
  assert.match(md, /\[链接\]\(https:\/\/example\.com\/a\)/);
  assert.match(md, /> 少即是多。/);
  assert.match(md, /- \[x\] 已完成项/);
  assert.match(md, /- \[ \] 待办项/);
  assert.match(md, /```js\nconst x = 1;\nconsole\.log\(x\);\n```/);
  assert.match(md, /\| 列A \| 列B\\\|竖线 \|/);
});

test('formatMarkdownDocument outputs Obsidian YAML + callout and Notion clean header', () => {
  const clip = {
    title: '知识 "复利" 笔记',
    url: 'https://example.com/post?fbclid=123',
    domain: 'example.com',
    author: 'Alice',
    mode: 'selection',
    quote: '输出是最好的输入。',
  };

  const obsidian = formatMarkdownDocument(clip, 'obsidian', { tags: 'reading, pkm', dateStr: '2027-01-01' });
  assert.match(obsidian, /^---\ntitle: "知识 \\"复利\\" 笔记"/);
  assert.match(obsidian, /source: "https:\/\/example\.com\/post"/);
  assert.match(obsidian, /created: 2027-01-01/);
  assert.match(obsidian, /  - reading/);
  assert.match(obsidian, /  - pkm/);
  assert.match(obsidian, /> \[!quote\] 网页摘录\n> 输出是最好的输入。/);

  const notion = formatMarkdownDocument(clip, 'notion', { dateStr: '2027-01-01' });
  assert.ok(!notion.startsWith('---'), 'Notion format should omit YAML frontmatter');
  assert.match(notion, /# 知识 "复利" 笔记/);
  assert.match(notion, /---/);

  const standard = formatMarkdownDocument(clip, 'standard', { dateStr: '2027-01-01' });
  assert.match(standard, /^# 知识 "复利" 笔记/m);
  assert.match(standard, /Author: Alice/);
});

test('computeReadingStats handles bilingual CJK + English accurately', () => {
  const stats = computeReadingStats('你好世界 hello world 2027');
  assert.equal(stats.wordCount, 7); // 4 CJK + 3 Latin/num tokens
  assert.equal(stats.readingMinutes, 1);
});

test('splitQuoteChunks respects paragraphs, sentences, and maxCards cap', () => {
  const text = [
    '第一段很短。',
    '第二段包含多句话。这是第二句话！这是第三句话？这是第四句话。这是第五句话。',
    '第三段是一个总结，确保不会把单词截断在 halfway through a sentence.',
  ].join('\n\n');

  const chunks = splitQuoteChunks(text, 60, 10);
  assert.ok(chunks.length >= 2);
  for (const c of chunks) assert.ok(c.length <= 60 || !c.includes('。'));
  const longParas = ['第一段'.repeat(16), '第二段'.repeat(16), '第三段'.repeat(16), '第四段'.repeat(16)].join('\n\n');
  assert.equal(splitQuoteChunks(longParas, 60, 2).length, 2);
});
