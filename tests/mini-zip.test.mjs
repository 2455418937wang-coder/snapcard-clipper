import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { crc32, createZip } from '../extension/lib/mini-zip.js';
import { inspectZip } from '../scripts/verify-zip.mjs';

test('crc32 matches standard IEEE 802.3 test vector', () => {
  const bytes = new TextEncoder().encode('123456789');
  assert.equal(crc32(bytes), 0xcbf43926);
});

test('createZip produces verifiable archive with UTF-8 names and forward slashes', () => {
  const zipBytes = createZip([
    { name: 'folder\\金句卡片-01.txt', data: new TextEncoder().encode('你好 SnapCard') },
    { name: 'manifest.json', data: new TextEncoder().encode('{"ok":true}') },
  ]);

  const tmpFile = path.join(os.tmpdir(), `snapcard-test-${Date.now()}.zip`);
  fs.writeFileSync(tmpFile, zipBytes);
  try {
    const info = inspectZip(tmpFile);
    assert.equal(info.entries.length, 2);
    assert.equal(info.entries[0].name, 'folder/金句卡片-01.txt');
    assert.equal(info.entries[1].name, 'manifest.json');
  } finally {
    fs.unlinkSync(tmpFile);
  }
});
