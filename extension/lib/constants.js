export const APP_NAME = 'SnapCard Clipper';
export const APP_VERSION = '1.0.0';

export const STORE_LINKS = Object.freeze({
  afdian: 'https://ifdian.net/item/b330d68c04ca11f2833e525400c8052f',
  xianyu: 'https://www.goofish.com/item?id=1110698019365',
  github: 'https://github.com/2455418937wang-coder/snapcard-clipper',
  privacy: 'https://github.com/2455418937wang-coder/snapcard-clipper/blob/main/PRIVACY.md',
});

export const STORAGE_KEYS = Object.freeze({
  license: 'snapcard_license_key',
  prefs: 'snapcard_prefs',
  history: 'snapcard_history',
  pendingClip: 'snapcard_pending_clip',
});

export const MAX_HISTORY_ITEMS = 20;
export const MAX_BATCH_CARDS = 24;
export const DEFAULT_CHUNK_CHARS = 220;
