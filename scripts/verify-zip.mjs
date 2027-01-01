import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32 } from '../extension/lib/mini-zip.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const ZIP_PATH = path.join(DIST_DIR, `snapcard-clipper-v${PKG.version}.zip`);

export function inspectZip(zipPath) {
  if (!fs.existsSync(zipPath)) throw new Error(`ZIP not found: ${zipPath}`);
  const buf = fs.readFileSync(zipPath);
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);

  // Locate EOCD record from tail
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error('Invalid ZIP: missing End of Central Directory');

  const entryCount = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  const decoder = new TextDecoder();

  const entries = [];
  let ptr = cdOffset;
  for (let i = 0; i < entryCount; i++) {
    if (view.getUint32(ptr, true) !== 0x02014b50) throw new Error('Invalid ZIP central directory signature');
    const method = view.getUint16(ptr + 10, true);
    const expectedCrc = view.getUint32(ptr + 16, true);
    const compSize = view.getUint32(ptr + 20, true);
    const uncompSize = view.getUint32(ptr + 24, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localOffset = view.getUint32(ptr + 42, true);
    const name = decoder.decode(buf.subarray(ptr + 46, ptr + 46 + nameLen));

    if (name.includes('\\')) throw new Error(`ZIP entry contains backslash: ${name}`);
    if (method !== 0) throw new Error(`Unexpected compression method ${method} on ${name}`);

    if (view.getUint32(localOffset, true) !== 0x04034b50) {
      throw new Error(`Invalid local header for ${name}`);
    }
    const localNameLen = view.getUint16(localOffset + 26, true);
    const localExtraLen = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const data = buf.subarray(dataStart, dataStart + compSize);
    const actualCrc = crc32(data);
    if (actualCrc !== expectedCrc) {
      throw new Error(`CRC mismatch on ${name}: expected ${expectedCrc.toString(16)}, got ${actualCrc.toString(16)}`);
    }
    if (data.length !== uncompSize) throw new Error(`Size mismatch on ${name}`);

    entries.push({ name, size: uncompSize, crc: actualCrc.toString(16).padStart(8, '0') });
    ptr += 46 + nameLen + extraLen + commentLen;
  }

  return { sizeBytes: buf.length, entries };
}

if (fileURLToPath(import.meta.url) === path.resolve(process.argv[1] || '')) {
  const result = inspectZip(ZIP_PATH);
  const names = new Set(result.entries.map((e) => e.name));
  const required = [
    'manifest.json',
    '_locales/zh_CN/messages.json',
    '_locales/en/messages.json',
    'icons/icon16.png',
    'icons/icon32.png',
    'icons/icon48.png',
    'icons/icon128.png',
    'background/service-worker.js',
    'content/content-extract.js',
    'popup/popup.html',
    'studio/studio.html',
    'lib/public-key.js',
  ];
  for (const r of required) {
    if (!names.has(r)) throw new Error(`Missing required entry in ZIP: ${r}`);
  }
  console.log(`ZIP verified OK: ${ZIP_PATH}`);
  console.log(`  Entries: ${result.entries.length} | Size: ${(result.sizeBytes / 1024).toFixed(1)} KB`);
  console.log(`  All CRC-32 checksums, forward slashes, and required MV3 entries valid.`);
}
