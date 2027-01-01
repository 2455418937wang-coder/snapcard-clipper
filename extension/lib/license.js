import { LICENSE_PUBLIC_KEY_JWK } from './public-key.js';

const PREFIX = 'SNAP1';
let cachedPublicKeyPromise = null;

function fromBase64Url(input) {
  if (typeof input !== 'string' || !/^[A-Za-z0-9_-]+$/.test(input)) {
    throw new Error('INVALID_BASE64URL');
  }
  const padded = input.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat((4 - (input.length % 4)) % 4);
  if (typeof atob === 'function') {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }
  return new Uint8Array(Buffer.from(padded, 'base64'));
}

async function getPublicKey(overrideJwk) {
  if (overrideJwk) {
    return globalThis.crypto.subtle.importKey(
      'jwk',
      overrideJwk,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    );
  }
  if (!cachedPublicKeyPromise) {
    cachedPublicKeyPromise = globalThis.crypto.subtle.importKey(
      'jwk',
      LICENSE_PUBLIC_KEY_JWK,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    );
  }
  return cachedPublicKeyPromise;
}

/**
 * Normalize pasted license key text (strip surrounding spaces and line breaks).
 * @param {string} rawKey
 * @returns {string}
 */
export function normalizeLicenseKey(rawKey) {
  return String(rawKey || '').replace(/\s+/g, '').trim();
}

/**
 * Verify an offline SnapCard Pro License Key via ECDSA P-256 (SHA-256).
 * Format: SNAP1.<base64url(payloadJSON)>.<base64url(rawP1363Sig64)>
 *
 * @param {string} rawKey
 * @param {{ publicKeyJwk?: JsonWebKey }} [options]
 * @returns {Promise<{ valid: boolean, reason?: string, message: string, id?: string, plan?: string, key?: string }>}
 */
export async function verifyLicenseKey(rawKey, options = {}) {
  const key = normalizeLicenseKey(rawKey);
  if (!key) {
    return { valid: false, reason: 'EMPTY', message: '请输入 License Key 激活码。' };
  }

  const parts = key.split('.');
  if (parts.length !== 3 || parts[0] !== PREFIX) {
    return { valid: false, reason: 'FORMAT', message: '激活码格式无效，应以 SNAP1. 开头并包含三段内容。' };
  }

  const [, payloadB64, sigB64] = parts;
  let payloadBytes;
  let sigBytes;
  try {
    payloadBytes = fromBase64Url(payloadB64);
    sigBytes = fromBase64Url(sigB64);
  } catch {
    return { valid: false, reason: 'ENCODING', message: '激活码编码已损坏，请检查是否完整复制。' };
  }

  if (sigBytes.length !== 64) {
    return { valid: false, reason: 'SIGNATURE_LENGTH', message: '激活码签名长度异常。' };
  }

  try {
    const publicKey = await getPublicKey(options.publicKeyJwk);
    const signingInput = new TextEncoder().encode(`${PREFIX}.${payloadB64}`);
    const ok = await globalThis.crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      publicKey,
      sigBytes,
      signingInput
    );
    if (!ok) {
      return { valid: false, reason: 'SIGNATURE_INVALID', message: '签名校验未通过，激活码无效或已被篡改。' };
    }
  } catch {
    return { valid: false, reason: 'CRYPTO_ERROR', message: '当前环境无法完成加密校验，请重试。' };
  }

  let payload;
  try {
    payload = JSON.parse(new TextDecoder().decode(payloadBytes));
  } catch {
    return { valid: false, reason: 'PAYLOAD_JSON', message: '激活码载荷解析失败。' };
  }

  if (!payload || payload.v !== 1 || payload.p !== 'pro' || typeof payload.i !== 'string' || !payload.i.trim()) {
    return { valid: false, reason: 'PAYLOAD_SCHEMA', message: '激活码授权信息不匹配（需要 Pro v1 授权）。' };
  }

  return {
    valid: true,
    id: payload.i.trim(),
    plan: payload.p,
    key,
    message: `已激活 Pro 永久授权（${payload.i.trim()}）`,
  };
}
