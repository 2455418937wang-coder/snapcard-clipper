import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cleanUrl,
  getDomain,
  isSafeHttpUrl,
  isScriptableUrl,
  resolveAbsoluteUrl,
  slugifyFilename,
} from '../extension/lib/url-utils.js';

test('cleanUrl strips tracking params while preserving meaningful query params', () => {
  const input = 'https://example.com/post?id=42&utm_source=x&utm_medium=social&fbclid=abc&spm=1.2.3&page=2';
  assert.equal(cleanUrl(input), 'https://example.com/post?id=42&page=2');
});

test('getDomain strips leading www', () => {
  assert.equal(getDomain('https://www.zhihu.com/question/123'), 'zhihu.com');
  assert.equal(getDomain('not-a-url'), '');
});

test('isSafeHttpUrl only allows http/https', () => {
  assert.equal(isSafeHttpUrl('https://ifdian.net/item/123'), true);
  assert.equal(isSafeHttpUrl('http://example.com'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('chrome://settings'), false);
});

test('isScriptableUrl blocks browser store and internal URLs', () => {
  assert.equal(isScriptableUrl('https://example.com/article'), true);
  assert.equal(isScriptableUrl('edge://extensions'), false);
  assert.equal(isScriptableUrl('https://microsoftedge.microsoft.com/addons'), false);
  assert.equal(isScriptableUrl('https://chromewebstore.google.com/detail/abc'), false);
});

test('resolveAbsoluteUrl rejects dangerous schemes and cleans tracking params', () => {
  assert.equal(resolveAbsoluteUrl('/posts/1?utm_campaign=x', 'https://blog.example.com/index'), 'https://blog.example.com/posts/1');
  assert.equal(resolveAbsoluteUrl('javascript:void(0)', 'https://example.com'), '');
  assert.equal(resolveAbsoluteUrl('data:image/png;base64,abc', 'https://example.com'), '');
});

test('slugifyFilename keeps CJK and strips Windows illegal characters', () => {
  assert.equal(slugifyFilename('如何构建:知识/卡片?*系统  2027'), '如何构建-知识-卡片-系统-2027');
  assert.equal(slugifyFilename('   '), 'snapcard');
});
