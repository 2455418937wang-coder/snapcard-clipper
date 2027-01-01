import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const EXT_DIR = path.join(ROOT, 'extension');

function walk(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full));
    else files.push(full);
  }
  return files;
}

test('manifest v3 uses minimal permissions and valid locale lengths', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(EXT_DIR, 'manifest.json'), 'utf8'));
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.permissions.sort(), ['activeTab', 'clipboardWrite', 'contextMenus', 'scripting', 'storage']);
  assert.equal(manifest.host_permissions, undefined);

  for (const locale of ['zh_CN', 'en']) {
    const msgs = JSON.parse(fs.readFileSync(path.join(EXT_DIR, '_locales', locale, 'messages.json'), 'utf8'));
    assert.ok(msgs.extDesc.message.length > 0 && msgs.extDesc.message.length <= 132);
  }
});

test('extension source has no eval, inline handlers, innerHTML XSS sinks, or private keys', () => {
  const files = walk(EXT_DIR).filter((f) => /\.(js|html|json)$/.test(f));
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT, file);
    assert.ok(!/\beval\s*\(/.test(text), `eval found in ${rel}`);
    assert.ok(!/new\s+Function\s*\(/.test(text), `new Function found in ${rel}`);
    assert.ok(!/\.innerHTML\s*=/.test(text), `innerHTML sink found in ${rel}`);
    assert.ok(!/\bonclick\s*=/.test(text), `inline onclick found in ${rel}`);
    assert.ok(!/"d"\s*:\s*"[A-Za-z0-9_-]{30,}"/.test(text), `private key field d leaked in ${rel}`);
  }
});

test('store assets and extension icons exist with exact PNG dimensions', () => {
  const expected = [
    ['extension/icons/icon16.png', 16, 16],
    ['extension/icons/icon32.png', 32, 32],
    ['extension/icons/icon48.png', 48, 48],
    ['extension/icons/icon128.png', 128, 128],
    ['store-assets/icon-300x300.png', 300, 300],
    ['store-assets/tile-440x280.png', 440, 280],
    ['store-assets/tile-1400x560.png', 1400, 560],
    ['store-assets/screenshot-1-1280x800.png', 1280, 800],
    ['store-assets/screenshot-2-1280x800.png', 1280, 800],
    ['store-assets/screenshot-3-1280x800.png', 1280, 800],
    ['store-assets/screenshot-4-1280x800.png', 1280, 800],
  ];
  for (const [rel, w, h] of expected) {
    const full = path.join(ROOT, rel);
    assert.ok(fs.existsSync(full), `Missing asset: ${rel}`);
    const buf = fs.readFileSync(full);
    assert.equal(buf.readUInt32BE(0), 0x89504e47, `Invalid PNG header: ${rel}`);
    assert.equal(buf.readUInt32BE(16), w, `Width mismatch for ${rel}`);
    assert.equal(buf.readUInt32BE(20), h, `Height mismatch for ${rel}`);
  }
});
