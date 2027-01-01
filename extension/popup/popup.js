import { STORE_LINKS } from '../lib/constants.js';
import { canvasToPngBlob, renderQuoteCard } from '../lib/card-renderer.js';
import { computeReadingStats, formatMarkdownDocument } from '../lib/markdown.js';
import {
  activateLicense,
  clearHistory,
  deactivateLicense,
  loadHistory,
  loadLicenseState,
  loadPrefs,
  pushHistory,
  removeHistoryItem,
  savePrefs,
  setPendingClip,
} from '../lib/storage.js';
import { CARD_RATIOS, CARD_THEMES, FONT_STACKS, getRatioById, getThemeById } from '../lib/themes.js';
import { isScriptableUrl, slugifyFilename } from '../lib/url-utils.js';

const els = {
  pageChip: document.getElementById('pageChip'),
  licenseBadgeBtn: document.getElementById('licenseBadgeBtn'),
  openStudioBtn: document.getElementById('openStudioBtn'),
  tabs: [...document.querySelectorAll('.tab')],
  panels: {
    card: document.getElementById('panel-card'),
    markdown: document.getElementById('panel-markdown'),
    history: document.getElementById('panel-history'),
  },
  canvas: document.getElementById('cardCanvas'),
  proPreviewBanner: document.getElementById('proPreviewBanner'),
  proPreviewLabel: document.getElementById('proPreviewLabel'),
  proPreviewUnlockBtn: document.getElementById('proPreviewUnlockBtn'),
  ratioGroup: document.getElementById('ratioGroup'),
  fontGroup: document.getElementById('fontGroup'),
  themeStrip: document.getElementById('themeStrip'),
  fontSizeInput: document.getElementById('fontSizeInput'),
  showMetaToggle: document.getElementById('showMetaToggle'),
  removeWatermarkToggle: document.getElementById('removeWatermarkToggle'),
  quoteInput: document.getElementById('quoteInput'),
  titleInput: document.getElementById('titleInput'),
  authorInput: document.getElementById('authorInput'),
  copyImageBtn: document.getElementById('copyImageBtn'),
  downloadPngBtn: document.getElementById('downloadPngBtn'),
  batchExportBtn: document.getElementById('batchExportBtn'),
  clipModeGroup: document.getElementById('clipModeGroup'),
  mdFormatGroup: document.getElementById('mdFormatGroup'),
  mdStats: document.getElementById('mdStats'),
  mdOutput: document.getElementById('mdOutput'),
  sendToCardBtn: document.getElementById('sendToCardBtn'),
  downloadMdBtn: document.getElementById('downloadMdBtn'),
  copyMdBtn: document.getElementById('copyMdBtn'),
  historyList: document.getElementById('historyList'),
  clearHistoryBtn: document.getElementById('clearHistoryBtn'),
  toast: document.getElementById('toast'),
  upgradeModal: document.getElementById('upgradeModal'),
  closeModalBtn: document.getElementById('closeModalBtn'),
  afdianLink: document.getElementById('afdianLink'),
  xianyuLink: document.getElementById('xianyuLink'),
  licenseInput: document.getElementById('licenseInput'),
  licenseFeedback: document.getElementById('licenseFeedback'),
  activateBtn: document.getElementById('activateBtn'),
  licenseActivateBox: document.getElementById('licenseActivateBox'),
  licenseActiveBox: document.getElementById('licenseActiveBox'),
  activeLicenseId: document.getElementById('activeLicenseId'),
  deactivateBtn: document.getElementById('deactivateBtn'),
};

const state = {
  license: { isPro: false, id: null, key: '' },
  prefs: null,
  extracted: {
    title: 'SnapCard Clipper',
    url: '',
    domain: 'snapcard.local',
    siteName: '',
    author: '',
    publishedAt: '',
    selectionText: '',
    selectionBlocks: [],
    articleBlocks: [],
    articlePreviewText: '',
    hasSelection: false,
  },
  clipMode: 'selection',
  markdownFormat: 'standard',
  toastTimer: null,
};

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.remove('hidden');
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => els.toast.classList.add('hidden'), 2200);
}

function currentCardUsesLockedFeature() {
  const theme = getThemeById(state.prefs.themeId);
  const ratio = getRatioById(state.prefs.ratioId);
  const wantsNoWatermark = els.removeWatermarkToggle.checked;
  if (state.license.isPro) return null;
  if (theme.pro) return `「${theme.name}」为 Pro 高定主题`;
  if (ratio.pro) return `「${ratio.label}」为 Pro 专属比例`;
  if (wantsNoWatermark) return '移除角标水印为 Pro 专属功能';
  return null;
}

function renderCard() {
  const lockedReason = currentCardUsesLockedFeature();
  const showWatermark = state.license.isPro ? !els.removeWatermarkToggle.checked : true;

  renderQuoteCard(els.canvas, {
    themeId: state.prefs.themeId,
    ratioId: state.prefs.ratioId,
    fontStyle: state.prefs.fontStyle,
    fontSize: Number(els.fontSizeInput.value) || 38,
    showMeta: els.showMetaToggle.checked,
    showWatermark,
    quote: els.quoteInput.value,
    title: els.titleInput.value,
    author: els.authorInput.value,
    domain: state.extracted.domain || '',
    date: state.extracted.publishedAt || new Date().toISOString().slice(0, 10),
    slideIndex: 0,
    slideTotal: 1,
  });

  if (lockedReason) {
    els.proPreviewLabel.textContent = `${lockedReason}（预览中）`;
    els.proPreviewBanner.classList.remove('hidden');
  } else {
    els.proPreviewBanner.classList.add('hidden');
  }
}

function renderControls() {
  // Ratios
  els.ratioGroup.replaceChildren();
  for (const ratio of CARD_RATIOS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `seg-btn${state.prefs.ratioId === ratio.id ? ' active' : ''}`;
    btn.textContent = ratio.pro && !state.license.isPro ? `${ratio.shortLabel}*` : ratio.shortLabel;
    btn.title = ratio.pro && !state.license.isPro ? `${ratio.label}（Pro）` : ratio.label;
    btn.addEventListener('click', () => {
      state.prefs.ratioId = ratio.id;
      if (!ratio.pro || state.license.isPro) {
        savePrefs({ ratioId: ratio.id });
      }
      renderControls();
      renderCard();
    });
    els.ratioGroup.appendChild(btn);
  }

  // Fonts
  els.fontGroup.replaceChildren();
  for (const font of Object.values(FONT_STACKS)) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `seg-btn${state.prefs.fontStyle === font.id ? ' active' : ''}`;
    btn.textContent = font.label;
    btn.addEventListener('click', () => {
      state.prefs.fontStyle = font.id;
      savePrefs({ fontStyle: font.id });
      renderControls();
      renderCard();
    });
    els.fontGroup.appendChild(btn);
  }

  // Themes
  els.themeStrip.replaceChildren();
  for (const theme of CARD_THEMES) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = `theme-chip${state.prefs.themeId === theme.id ? ' active' : ''}`;

    const swatch = document.createElement('div');
    swatch.className = 'theme-swatch';
    swatch.style.background = theme.swatch;

    if (theme.pro && !state.license.isPro) {
      const badge = document.createElement('span');
      badge.className = 'lock-dot';
      badge.textContent = 'PRO';
      swatch.appendChild(badge);
    }

    const label = document.createElement('span');
    label.className = 'theme-name';
    label.textContent = theme.name;

    chip.append(swatch, label);
    chip.addEventListener('click', () => {
      state.prefs.themeId = theme.id;
      if (!theme.pro || state.license.isPro) {
        savePrefs({ themeId: theme.id });
      }
      renderControls();
      renderCard();
    });
    els.themeStrip.appendChild(chip);
  }
}

function updateLicenseUI() {
  if (state.license.isPro) {
    els.licenseBadgeBtn.textContent = 'PRO 已激活';
    els.licenseBadgeBtn.classList.add('active-pro');
    els.licenseActivateBox.classList.add('hidden');
    els.licenseActiveBox.classList.remove('hidden');
    els.activeLicenseId.textContent = `授权编号：${state.license.id}`;
    els.removeWatermarkToggle.checked = !state.prefs.showWatermark;
  } else {
    els.licenseBadgeBtn.textContent = '升级 Pro';
    els.licenseBadgeBtn.classList.remove('active-pro');
    els.licenseActivateBox.classList.remove('hidden');
    els.licenseActiveBox.classList.add('hidden');
    els.removeWatermarkToggle.checked = false;
  }
  renderControls();
  renderCard();
}

function openUpgradeModal(reasonText = '') {
  els.licenseFeedback.classList.add('hidden');
  if (reasonText && !state.license.isPro) {
    els.licenseFeedback.textContent = reasonText;
    els.licenseFeedback.className = 'license-feedback error';
  }
  els.upgradeModal.classList.remove('hidden');
}

function closeUpgradeModal() {
  els.upgradeModal.classList.add('hidden');
}

function buildMarkdown() {
  const mode = state.clipMode;
  const blocks = mode === 'selection' ? state.extracted.selectionBlocks : state.extracted.articleBlocks;
  const quote = mode === 'selection' ? state.extracted.selectionText : state.extracted.articlePreviewText;
  const doc = formatMarkdownDocument(
    {
      title: state.extracted.title,
      url: state.extracted.url,
      domain: state.extracted.domain,
      siteName: state.extracted.siteName,
      author: state.extracted.author,
      publishedAt: state.extracted.publishedAt,
      mode,
      blocks,
      quote,
    },
    state.markdownFormat,
    { tags: state.prefs.includeFrontmatterTags }
  );
  els.mdOutput.value = doc;
  const stats = computeReadingStats(doc);
  els.mdStats.textContent = `${stats.wordCount} 字 · 约 ${stats.readingMinutes} 分钟阅读`;
}

function syncSegmentButtons(groupEl, attr, value) {
  for (const btn of groupEl.querySelectorAll('.seg-btn')) {
    btn.classList.toggle('active', btn.dataset[attr] === value);
  }
}

function switchTab(tabName) {
  for (const t of els.tabs) {
    const active = t.dataset.tab === tabName;
    t.classList.toggle('active', active);
    t.setAttribute('aria-selected', String(active));
  }
  for (const [name, panel] of Object.entries(els.panels)) {
    panel.classList.toggle('active', name === tabName);
  }
  if (tabName === 'history') renderHistory();
  if (tabName === 'markdown') buildMarkdown();
}

async function renderHistory() {
  const items = await loadHistory();
  els.historyList.replaceChildren();
  if (items.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'history-empty';
    empty.textContent = '暂无本地剪藏记录。生成卡片或复制 Markdown 后会自动保存于本机。';
    els.historyList.appendChild(empty);
    return;
  }

  for (const item of items) {
    const card = document.createElement('div');
    card.className = 'history-item';

    const title = document.createElement('div');
    title.className = 'history-item-title';
    title.textContent = item.title;

    const quote = document.createElement('div');
    quote.className = 'history-item-quote';
    quote.textContent = item.quote || item.markdown.slice(0, 140);

    const foot = document.createElement('div');
    foot.className = 'history-item-foot';
    const meta = document.createElement('span');
    meta.textContent = `${item.domain || '本地笔记'} · ${new Date(item.savedAt).toLocaleDateString('zh-CN')}`;

    const actions = document.createElement('div');
    actions.className = 'history-actions';

    const loadBtn = document.createElement('button');
    loadBtn.type = 'button';
    loadBtn.className = 'mini-btn';
    loadBtn.textContent = '载入卡片';
    loadBtn.addEventListener('click', () => {
      state.extracted.title = item.title;
      state.extracted.url = item.url;
      state.extracted.domain = item.domain;
      state.extracted.author = item.author;
      state.extracted.selectionText = item.quote || '';
      els.quoteInput.value = item.quote || '';
      els.titleInput.value = item.title || '';
      els.authorInput.value = item.author || '';
      switchTab('card');
      renderCard();
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'mini-btn danger';
    delBtn.textContent = '删除';
    delBtn.addEventListener('click', async () => {
      await removeHistoryItem(item.id);
      renderHistory();
    });

    actions.append(loadBtn, delBtn);
    foot.append(meta, actions);
    card.append(title, quote, foot);
    els.historyList.appendChild(card);
  }
}

async function saveCurrentToHistory(mode) {
  await pushHistory({
    title: els.titleInput.value || state.extracted.title,
    url: state.extracted.url,
    domain: state.extracted.domain,
    author: els.authorInput.value || state.extracted.author,
    quote: els.quoteInput.value,
    markdown: els.mdOutput.value,
    mode,
  });
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function extractFromActiveTab() {
  if (typeof chrome === 'undefined' || !chrome.tabs) {
    els.quoteInput.value = '在浏览器中划选任意网页金句，点击 SnapCard 即可一键生成高清卡片或干净 Markdown。';
    els.titleInput.value = 'SnapCard Clipper 演示';
    return;
  }
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id || !isScriptableUrl(tab.url || '')) {
      els.pageChip.textContent = '系统页面 · 可手动输入';
      els.quoteInput.value = '当前页面不支持脚本读取（如浏览器设置页/商店页）。你可以展开下方编辑框粘贴文字直接制卡，或打开完整工作台。';
      els.titleInput.value = tab?.title || 'SnapCard Note';
      return;
    }

    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content/content-extract.js'],
    });
    const data = results?.[0]?.result;
    if (!data) throw new Error('EMPTY_EXTRACT');

    state.extracted = data;
    els.pageChip.textContent = data.hasSelection ? `已划词 · ${data.domain}` : data.domain;
    state.clipMode = data.hasSelection ? 'selection' : 'article';
    syncSegmentButtons(els.clipModeGroup, 'mode', state.clipMode);

    const initialQuote = data.hasSelection
      ? data.selectionText
      : (data.articlePreviewText || data.title).slice(0, 260);
    els.quoteInput.value = initialQuote;
    els.titleInput.value = data.title;
    els.authorInput.value = data.author;
  } catch {
    els.pageChip.textContent = '请刷新页面后重试';
    els.quoteInput.value = '无法读取当前页面内容，可直接在此编辑任意文字生成金句卡片。';
    els.titleInput.value = 'SnapCard Clipper';
  }
}

async function openStudio(initialMode = 'card') {
  await setPendingClip({
    ...state.extracted,
    selectionText: els.quoteInput.value || state.extracted.selectionText,
    title: els.titleInput.value || state.extracted.title,
    author: els.authorInput.value || state.extracted.author,
    initialMode,
  });
  await chrome.tabs.create({ url: chrome.runtime.getURL('studio/studio.html') });
}

function bindEvents() {
  els.afdianLink.href = STORE_LINKS.afdian;
  els.xianyuLink.href = STORE_LINKS.xianyu;

  for (const tab of els.tabs) {
    tab.addEventListener('click', () => switchTab(tab.dataset.tab));
  }

  els.licenseBadgeBtn.addEventListener('click', () => openUpgradeModal());
  els.proPreviewUnlockBtn.addEventListener('click', () => openUpgradeModal());
  els.closeModalBtn.addEventListener('click', closeUpgradeModal);
  els.upgradeModal.addEventListener('click', (e) => {
    if (e.target === els.upgradeModal) closeUpgradeModal();
  });

  els.openStudioBtn.addEventListener('click', () => openStudio('card'));
  els.batchExportBtn.addEventListener('click', () => {
    if (!state.license.isPro) {
      openUpgradeModal('批量拆分长文并打包导出 ZIP 为 Pro 专属功能。');
      return;
    }
    openStudio('batch');
  });

  els.fontSizeInput.addEventListener('input', () => {
    savePrefs({ fontSize: Number(els.fontSizeInput.value) });
    renderCard();
  });
  els.showMetaToggle.addEventListener('change', () => {
    savePrefs({ showMeta: els.showMetaToggle.checked });
    renderCard();
  });
  els.removeWatermarkToggle.addEventListener('change', () => {
    if (els.removeWatermarkToggle.checked && !state.license.isPro) {
      els.removeWatermarkToggle.checked = false;
      openUpgradeModal('移除卡片角标水印为 Pro 专属功能。');
      return;
    }
    const showWatermark = !els.removeWatermarkToggle.checked;
    state.prefs.showWatermark = showWatermark;
    savePrefs({ showWatermark });
    renderCard();
  });

  for (const input of [els.quoteInput, els.titleInput, els.authorInput]) {
    input.addEventListener('input', renderCard);
  }

  els.copyImageBtn.addEventListener('click', async () => {
    const locked = currentCardUsesLockedFeature();
    if (locked) {
      openUpgradeModal(`${locked}，激活 Pro 后即可导出高清无限制图片。`);
      return;
    }
    try {
      const blob = await canvasToPngBlob(els.canvas);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      await saveCurrentToHistory('selection');
      showToast('已复制高清 PNG 图片');
    } catch {
      showToast('复制失败，请使用「下载 PNG」');
    }
  });

  els.downloadPngBtn.addEventListener('click', async () => {
    const locked = currentCardUsesLockedFeature();
    if (locked) {
      openUpgradeModal(`${locked}，激活 Pro 后即可导出高清图片。`);
      return;
    }
    const blob = await canvasToPngBlob(els.canvas);
    const filename = `snapcard-${slugifyFilename(els.titleInput.value || state.extracted.domain)}.png`;
    downloadBlob(blob, filename);
    await saveCurrentToHistory('selection');
    showToast(`已下载 ${filename}`);
  });

  els.clipModeGroup.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    state.clipMode = btn.dataset.mode;
    syncSegmentButtons(els.clipModeGroup, 'mode', state.clipMode);
    buildMarkdown();
  });

  els.mdFormatGroup.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    state.markdownFormat = btn.dataset.format;
    state.prefs.markdownFormat = state.markdownFormat;
    savePrefs({ markdownFormat: state.markdownFormat });
    syncSegmentButtons(els.mdFormatGroup, 'format', state.markdownFormat);
    buildMarkdown();
  });

  els.mdOutput.addEventListener('input', () => {
    const stats = computeReadingStats(els.mdOutput.value);
    els.mdStats.textContent = `${stats.wordCount} 字 · 约 ${stats.readingMinutes} 分钟阅读`;
  });

  els.copyMdBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(els.mdOutput.value);
      await saveCurrentToHistory(state.clipMode);
      showToast('已复制 Markdown 到剪贴板');
    } catch {
      els.mdOutput.select();
      showToast('请按 Ctrl+C 复制');
    }
  });

  els.downloadMdBtn.addEventListener('click', async () => {
    const blob = new Blob([els.mdOutput.value], { type: 'text/markdown;charset=utf-8' });
    const filename = `${slugifyFilename(state.extracted.title)}.md`;
    downloadBlob(blob, filename);
    await saveCurrentToHistory(state.clipMode);
    showToast(`已下载 ${filename}`);
  });

  els.sendToCardBtn.addEventListener('click', () => {
    const snippet = els.mdOutput.value.replace(/^---[\s\S]*?---\s*/m, '').trim().slice(0, 360);
    els.quoteInput.value = snippet;
    switchTab('card');
    renderCard();
  });

  els.clearHistoryBtn.addEventListener('click', async () => {
    await clearHistory();
    renderHistory();
    showToast('已清空本地历史记录');
  });

  els.activateBtn.addEventListener('click', async () => {
    const result = await activateLicense(els.licenseInput.value);
    els.licenseFeedback.textContent = result.message;
    els.licenseFeedback.className = `license-feedback ${result.valid ? 'ok' : 'error'}`;
    if (result.valid) {
      state.license = result;
      els.licenseInput.value = '';
      updateLicenseUI();
      showToast('Pro 永久授权激活成功！');
      setTimeout(closeUpgradeModal, 900);
    }
  });

  els.deactivateBtn.addEventListener('click', async () => {
    state.license = await deactivateLicense();
    const theme = getThemeById(state.prefs.themeId);
    const ratio = getRatioById(state.prefs.ratioId);
    if (theme.pro) state.prefs.themeId = 'editorial-paper';
    if (ratio.pro) state.prefs.ratioId = '3:4';
    updateLicenseUI();
    showToast('已移除授权');
  });
}

async function init() {
  state.prefs = await loadPrefs();
  state.license = await loadLicenseState();
  state.markdownFormat = state.prefs.markdownFormat || 'standard';

  // Ensure free user starts on unlocked defaults
  if (!state.license.isPro) {
    if (getThemeById(state.prefs.themeId).pro) state.prefs.themeId = 'editorial-paper';
    if (getRatioById(state.prefs.ratioId).pro) state.prefs.ratioId = '3:4';
  }

  els.fontSizeInput.value = String(state.prefs.fontSize || 38);
  els.showMetaToggle.checked = state.prefs.showMeta !== false;
  syncSegmentButtons(els.mdFormatGroup, 'format', state.markdownFormat);

  bindEvents();
  updateLicenseUI();
  await extractFromActiveTab();
  renderCard();
  buildMarkdown();
}

init();
