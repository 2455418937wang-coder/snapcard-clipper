const TRACKING_PARAMS = new Set([
  'fbclid',
  'gclid',
  'dclid',
  'msclkid',
  'twclid',
  'yclid',
  'spm',
  'scm',
  'from',
  'isappinstalled',
  'scene',
  'subscene',
  'clicktime',
  'enterid',
  'chksm',
  'mpshare',
  'share_source',
  'ref',
  'ref_src',
  'igshid',
]);

/**
 * Strip common tracking query params while preserving canonical URLs.
 * @param {string} rawUrl
 * @returns {string}
 */
export function cleanUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return rawUrl;
    }
    const keysToDelete = [];
    for (const key of parsed.searchParams.keys()) {
      const lower = key.toLowerCase();
      if (lower.startsWith('utm_') || lower.startsWith('mkt_') || TRACKING_PARAMS.has(lower)) {
        keysToDelete.push(key);
      }
    }
    for (const key of keysToDelete) {
      parsed.searchParams.delete(key);
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

/**
 * Extract readable hostname without leading www.
 * @param {string} rawUrl
 * @returns {string}
 */
export function getDomain(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  try {
    const { hostname } = new URL(rawUrl);
    return hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

/**
 * Return true only for safe http/https URLs.
 * @param {string} rawUrl
 * @returns {boolean}
 */
export function isSafeHttpUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Check if a tab URL is scriptable by browser extensions.
 * @param {string} rawUrl
 * @returns {boolean}
 */
export function isScriptableUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname === 'microsoftedge.microsoft.com' || parsed.hostname === 'chromewebstore.google.com') {
      return false;
    }
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'file:';
  } catch {
    return false;
  }
}

/**
 * Generate a safe filename slug preserving CJK characters and ASCII word tokens.
 * @param {string} input
 * @param {number} maxLen
 * @returns {string}
 */
export function slugifyFilename(input, maxLen = 40) {
  const base = String(input || 'snapcard')
    .normalize('NFKC')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
  const trimmed = base.slice(0, maxLen).replace(/-+$/g, '');
  return trimmed || 'snapcard';
}

/**
 * Resolve a potentially relative href/src against a base page URL.
 * @param {string} candidate
 * @param {string} baseUrl
 * @returns {string}
 */
export function resolveAbsoluteUrl(candidate, baseUrl) {
  if (!candidate || typeof candidate !== 'string') return '';
  const trimmed = candidate.trim();
  if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('javascript:') || trimmed.startsWith('vbscript:')) {
    return '';
  }
  try {
    const resolved = new URL(trimmed, baseUrl || undefined);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return '';
    return cleanUrl(resolved.toString());
  } catch {
    return '';
  }
}
