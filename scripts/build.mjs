import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createZip } from '../extension/lib/mini-zip.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const EXT_DIR = path.join(ROOT, 'extension');
const DIST_DIR = path.join(ROOT, 'dist');

const FORBIDDEN_PATTERNS = [
  /\.jwk$/i,
  /\.pem$/i,
  /private/i,
  /license-batch/i,
  /\.DS_Store$/i,
  /Thumbs\.db$/i,
  /\.map$/i,
];

function collectFiles(dir, baseDir = dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, baseDir));
    } else if (entry.isFile()) {
      const rel = path.relative(baseDir, full).replace(/\\/g, '/');
      results.push({ full, rel });
    }
  }
  return results.sort((a, b) => a.rel.localeCompare(b.rel));
}

function validateManifest() {
  const manifestPath = path.join(EXT_DIR, 'manifest.json');
  if (!fs.existsSync(manifestPath)) throw new Error('Missing extension/manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  if (manifest.manifest_version !== 3) throw new Error('manifest_version must be 3');
  if (!/^\d+\.\d+\.\d+$/.test(manifest.version)) throw new Error(`Invalid version: ${manifest.version}`);

  // Verify locales exist and description length <= 132 chars
  for (const locale of ['zh_CN', 'en']) {
    const msgPath = path.join(EXT_DIR, '_locales', locale, 'messages.json');
    if (!fs.existsSync(msgPath)) throw new Error(`Missing locale file: ${msgPath}`);
    const msgs = JSON.parse(fs.readFileSync(msgPath, 'utf8'));
    const desc = msgs?.extDesc?.message || '';
    if (!desc || desc.length > 132) {
      throw new Error(`Locale ${locale} extDesc length invalid (${desc.length}, max 132)`);
    }
  }

  // Verify all declared icons and entrypoints exist
  const iconPaths = Object.values(manifest.icons || {});
  const actionIconPaths = Object.values(manifest.action?.default_icon || {});
  for (const rel of [
    ...iconPaths,
    ...actionIconPaths,
    manifest.action?.default_popup,
    manifest.background?.service_worker,
  ]) {
    if (!rel) continue;
    const target = path.join(EXT_DIR, rel);
    if (!fs.existsSync(target)) throw new Error(`Manifest references missing file: ${rel}`);
  }

  // Verify no broad host permissions
  if (Array.isArray(manifest.host_permissions) && manifest.host_permissions.length > 0) {
    throw new Error(`Unexpected host_permissions found: ${manifest.host_permissions.join(', ')}`);
  }

  return manifest;
}

function main() {
  const manifest = validateManifest();
  const files = collectFiles(EXT_DIR);
  const entries = [];

  for (const file of files) {
    for (const pat of FORBIDDEN_PATTERNS) {
      if (pat.test(file.rel)) {
        throw new Error(`Forbidden file detected in extension package: ${file.rel}`);
      }
    }
    const content = fs.readFileSync(file.full);
    // Double-check no private JWK leaked into JS/JSON
    if (/\.(js|json|mjs|html|css)$/i.test(file.rel)) {
      const text = content.toString('utf8');
      if (/"d"\s*:\s*"[A-Za-z0-9_-]{30,}"/.test(text) || text.includes('PRIVATE KEY')) {
        throw new Error(`Potential private key material detected in: ${file.rel}`);
      }
    }
    entries.push({
      name: file.rel,
      data: new Uint8Array(content),
      date: new Date('2027-01-01T00:00:00Z'), // Reproducible timestamp
    });
  }

  fs.mkdirSync(DIST_DIR, { recursive: true });
  const zipBytes = createZip(entries);
  const outName = `snapcard-clipper-v${manifest.version}.zip`;
  const outPath = path.join(DIST_DIR, outName);
  fs.writeFileSync(outPath, zipBytes);

  const kb = (zipBytes.length / 1024).toFixed(1);
  console.log(`Built ${outName} (${entries.length} files, ${kb} KB)`);
  console.log(`  Path: ${outPath}`);
}

main();
