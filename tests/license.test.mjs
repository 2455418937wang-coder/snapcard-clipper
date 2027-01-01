import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { verifyLicenseKey } from '../extension/lib/license.js';
import { LICENSE_PUBLIC_KEY_JWK } from '../extension/lib/public-key.js';
import { signLicenseKey } from '../scripts/keygen.mjs';

async function makeTempKeyPair() {
  return crypto.webcrypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify']
  );
}

test('embedded public key never exposes private component d', () => {
  assert.equal(LICENSE_PUBLIC_KEY_JWK.kty, 'EC');
  assert.equal(LICENSE_PUBLIC_KEY_JWK.crv, 'P-256');
  assert.equal('d' in LICENSE_PUBLIC_KEY_JWK, false, 'Private key field d must NEVER be embedded');
});

test('verifyLicenseKey accepts valid ECDSA P-256 key and normalizes whitespace', async () => {
  const kp = await makeTempKeyPair();
  const pubJwk = await crypto.webcrypto.subtle.exportKey('jwk', kp.publicKey);
  const key = await signLicenseKey(kp.privateKey, 'SC-0099-TEST01');
  const pasted = `  ${key.slice(0, 40)}\n${key.slice(40)}  `;

  const result = await verifyLicenseKey(pasted, { publicKeyJwk: pubJwk });
  assert.equal(result.valid, true);
  assert.equal(result.id, 'SC-0099-TEST01');
  assert.equal(result.plan, 'pro');
});

test('verifyLicenseKey rejects tampered payload, forged signature, wrong key, and invalid format', async () => {
  const kp1 = await makeTempKeyPair();
  const kp2 = await makeTempKeyPair();
  const pub1 = await crypto.webcrypto.subtle.exportKey('jwk', kp1.publicKey);
  const keyFromKp2 = await signLicenseKey(kp2.privateKey, 'SC-0001-OTHER');
  const validKey = await signLicenseKey(kp1.privateKey, 'SC-0001-GOOD');
  const [prefix, payload, sig] = validKey.split('.');

  const forgedPayload = Buffer.from(JSON.stringify({ v: 1, p: 'pro', i: 'HACKED' })).toString('base64url');
  assert.equal((await verifyLicenseKey(`${prefix}.${forgedPayload}.${sig}`, { publicKeyJwk: pub1 })).valid, false);
  assert.equal((await verifyLicenseKey(keyFromKp2, { publicKeyJwk: pub1 })).valid, false);
  assert.equal((await verifyLicenseKey(`${prefix}.${payload}.${sig.slice(0, -1)}${sig.endsWith('A') ? 'B' : 'A'}`, { publicKeyJwk: pub1 })).valid, false);
  assert.equal((await verifyLicenseKey('', { publicKeyJwk: pub1 })).valid, false);
  assert.equal((await verifyLicenseKey('NOT-A-KEY', { publicKeyJwk: pub1 })).valid, false);
});
