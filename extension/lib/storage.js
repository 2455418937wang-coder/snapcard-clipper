import { MAX_HISTORY_ITEMS, STORAGE_KEYS } from './constants.js';
import { verifyLicenseKey } from './license.js';

export const DEFAULT_PREFS = Object.freeze({
  themeId: 'editorial-paper',
  ratioId: '3:4',
  fontStyle: 'sans',
  fontSize: 38,
  showMeta: true,
  showWatermark: true,
  markdownFormat: 'standard',
  includeFrontmatterTags: 'clipping, snapcard',
  accentOverride: '',
});

function hasChromeStorage() {
  return typeof chrome !== 'undefined' && Boolean(chrome.storage && chrome.storage.local);
}

export async function loadPrefs() {
  if (!hasChromeStorage()) return { ...DEFAULT_PREFS };
  const result = await chrome.storage.local.get(STORAGE_KEYS.prefs);
  return { ...DEFAULT_PREFS, ...(result[STORAGE_KEYS.prefs] || {}) };
}

export async function savePrefs(partial) {
  const next = { ...(await loadPrefs()), ...partial };
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [STORAGE_KEYS.prefs]: next });
  }
  return next;
}

/**
 * Load & cryptographically re-verify stored license key.
 * Storing fake boolean flags in storage cannot spoof Pro status.
 */
export async function loadLicenseState() {
  if (!hasChromeStorage()) {
    return { isPro: false, id: null, key: '', message: '未激活' };
  }
  const result = await chrome.storage.local.get(STORAGE_KEYS.license);
  const storedKey = result[STORAGE_KEYS.license];
  if (!storedKey || typeof storedKey !== 'string') {
    return { isPro: false, id: null, key: '', message: '免费版' };
  }
  const verified = await verifyLicenseKey(storedKey);
  if (!verified.valid) {
    return { isPro: false, id: null, key: '', message: verified.message };
  }
  return { isPro: true, id: verified.id, key: verified.key, message: verified.message };
}

export async function activateLicense(rawKey) {
  const verified = await verifyLicenseKey(rawKey);
  if (!verified.valid) {
    return { isPro: false, ...verified };
  }
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [STORAGE_KEYS.license]: verified.key });
  }
  return { isPro: true, ...verified };
}

export async function deactivateLicense() {
  if (hasChromeStorage()) {
    await chrome.storage.local.remove(STORAGE_KEYS.license);
  }
  return { isPro: false, id: null, key: '', message: '已移除授权' };
}

export async function loadHistory() {
  if (!hasChromeStorage()) return [];
  const result = await chrome.storage.local.get(STORAGE_KEYS.history);
  return Array.isArray(result[STORAGE_KEYS.history]) ? result[STORAGE_KEYS.history] : [];
}

export async function pushHistory(entry) {
  const current = await loadHistory();
  const normalized = {
    id: entry.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: String(entry.title || '无标题剪藏').slice(0, 120),
    url: String(entry.url || ''),
    domain: String(entry.domain || ''),
    author: String(entry.author || ''),
    quote: String(entry.quote || '').slice(0, 4000),
    markdown: String(entry.markdown || '').slice(0, 60000),
    mode: entry.mode === 'article' ? 'article' : 'selection',
    savedAt: entry.savedAt || Date.now(),
  };

  // Deduplicate exact same URL + first 100 chars of quote
  const fingerprint = `${normalized.url}::${normalized.mode}::${normalized.quote.slice(0, 100)}`;
  const deduped = current.filter(
    (item) => `${item.url}::${item.mode}::${String(item.quote || '').slice(0, 100)}` !== fingerprint
  );
  const next = [normalized, ...deduped].slice(0, MAX_HISTORY_ITEMS);
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [STORAGE_KEYS.history]: next });
  }
  return next;
}

export async function removeHistoryItem(id) {
  const current = await loadHistory();
  const next = current.filter((item) => item.id !== id);
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [STORAGE_KEYS.history]: next });
  }
  return next;
}

export async function clearHistory() {
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [STORAGE_KEYS.history]: [] });
  }
  return [];
}

export async function setPendingClip(clipData) {
  if (typeof chrome !== 'undefined' && chrome.storage?.session) {
    await chrome.storage.session.set({ [STORAGE_KEYS.pendingClip]: clipData });
    return;
  }
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [STORAGE_KEYS.pendingClip]: clipData });
  }
}

export async function consumePendingClip() {
  if (typeof chrome !== 'undefined' && chrome.storage?.session) {
    const res = await chrome.storage.session.get(STORAGE_KEYS.pendingClip);
    if (res[STORAGE_KEYS.pendingClip]) {
      await chrome.storage.session.remove(STORAGE_KEYS.pendingClip);
      return res[STORAGE_KEYS.pendingClip];
    }
  }
  if (hasChromeStorage()) {
    const res = await chrome.storage.local.get(STORAGE_KEYS.pendingClip);
    if (res[STORAGE_KEYS.pendingClip]) {
      await chrome.storage.local.remove(STORAGE_KEYS.pendingClip);
      return res[STORAGE_KEYS.pendingClip];
    }
  }
  return null;
}
