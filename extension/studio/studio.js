import { STORE_LINKS } from '../lib/constants.js';
import { canvasToPngBlob, renderQuoteCard } from '../lib/card-renderer.js';
import { formatMarkdownDocument, splitQuoteChunks } from '../lib/markdown.js';
import { createZip } from '../lib/mini-zip.js';
import {
  activateLicense,
  consumePendingClip,
  deactivateLicense,
  loadLicenseState,
  loadPrefs,
  savePrefs,
} from '../lib/storage.js';
import { CARD_RATIOS, CARD_THEMES, FONT_STACKS, getRatioById, getThemeById } from '../lib/themes.js';
import { slugifyFilename } from '../lib/url-utils.js';

const els = {
  canvas: document.getElementById('studioCanvas'),
  openLicenseBtn: document.getElementById('openLicenseBtn'),
  privacyLink: document.getElementById('privacyLink'),
  studioLockPill: document.getElementById('studioLockPill'),
  studioLockText: document.getElementById('studioLockText'),
  studioLockUnlockBtn: document.getElementById('studioLockUnlockBtn'),
  slideIndicator: document.getElementById('slideIndicator'),
  prevSlideBtn: document.getElementById('prevSlideBtn'),
  nextSlideBtn: document.getElementById('nextSlideBtn'),
  addSlideBtn: document.getElementById('addSlideBtn'),
  removeSlideBtn: document.getElementById('removeSlideBtn'),
  slideStrip: document.getElementById('slideStrip'),
  slideTextInput: document.getElementById('slideTextInput'),
  splitDeckBtn: document.getElementById('splitDeckBtn'),
  metaTitleInput: document.getElementById('metaTitleInput'),
  metaAuthorInput: document.getElementById('metaAuthorInput'),
  metaDomainInput: document.getElementById('metaDomainInput'),
  metaDateInput: document.getElementById('metaDateInput'),
  chunkSizeInput: document.getElementById('chunkSizeInput'),
  chunkSizeLabel: document.getElementById('chunkSizeLabel'),
  studioThemeGrid: document.getElementById('studioThemeGrid'),
  studioRatioSelect: document.getElementById('studioRatioSelect'),
  studioFontSelect: document.getElementById('studioFontSelect'),
  studioFontSize: document.getElementById('studioFontSize'),
  accentColorInput: document.getElementById('accentColorInput'),
  resetAccentBtn: document.getElementById('resetAccentBtn'),
  studioShowMeta: document.getElementById('studioShowMeta'),
  studioRemoveWatermark: document.getElementById('studioRemoveWatermark'),
  studioCopyPngBtn: document.getElementById('studioCopyPngBtn'),
  studioDownloadPngBtn: document.getElementById('studioDownloadPngBtn'),
  studioExportZipBtn: document.getElementById('studioExportZipBtn'),
  studioCopyMdBtn: document.getElementById('studioCopyMdBtn'),
  studioToast: document.getElementById('studioToast'),
  modal: document.getElementById('studioLicenseModal'),
  closeModal: document.getElementById('closeStudioModal'),
  afdianLink: document.getElementById('studioAfdianLink'),
  xianyuLink: document.getElementById('studioXianyuLink'),
  licenseForm: document.getElementById('studioLicenseForm'),
  licenseInput: document.getElementById('studioLicenseInput'),
  licenseFeedback: document.getElementById('studioLicenseFeedback'),
  activateBtn: document.getElementById('studioActivateBtn'),
  licenseActive: document.getElementById('studioLicenseActive'),
  activeId: document.getElementById('studioActiveId'),
  deactivateBtn: document.getElementById('studioDeactivateBtn'),
};

const state = {
  license: { isPro: false, id: null, key: '' },
  prefs: null,
  slides: ['真正高效的阅读，不是囤积 100 篇未读网页，而是把**最击中你的那一句**变成可以反复回顾、随时分享的知识卡片。'],
  currentIndex: 0,
  sourceUrl: '',
  articleBlocks: [],
  toastTimer: null,
};

function showToast(msg) {
  els.studioToast.textContent = msg;
  els.studioToast.classList.remove('hidden');
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => els.studioToast.classList.add('hidden'), 2400);
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

function getLockedReason() {
  if (state.license.isPro) return null;
  const theme = getThemeById(state.prefs.themeId);
  const ratio = getRatioById(state.prefs.ratioId);
  if (theme.pro) return `「${theme.name}」为 Pro 高定主题`;
  if (ratio.pro) return `「${ratio.label}」为 Pro 专属比例`;
  if (els.studioRemoveWatermark.checked) return '移除角标水印为 Pro 功能';
  return null;
}

function renderCanvas(targetCanvas = els.canvas, slideIdx = state.currentIndex) {
  const showWatermark = state.license.isPro ? !els.studioRemoveWatermark.checked : true;
  renderQuoteCard(targetCanvas, {
    themeId: state.prefs.themeId,
    ratioId: state.prefs.ratioId,
    fontStyle: state.prefs.fontStyle,
    fontSize: Number(els.studioFontSize.value) || 40,
    accentOverride: state.prefs.accentOverride || '',
    showMeta: els.studioShowMeta.checked,
    showWatermark,
    quote: state.slides[slideIdx] || '',
    title: els.metaTitleInput.value,
    author: els.metaAuthorInput.value,
    domain: els.metaDomainInput.value,
    date: els.metaDateInput.value,
    slideIndex: slideIdx,
    slideTotal: state.slides.length,
  });

  const locked = getLockedReason();
  if (locked) {
    els.studioLockText.textContent = `${locked}（预览中）`;
    els.studioLockPill.classList.remove('hidden');
  } else {
    els.studioLockPill.classList.add('hidden');
  }
}

function renderSlideStrip() {
  els.slideIndicator.textContent = `卡片 ${state.currentIndex + 1} / ${state.slides.length}`;
  els.slideStrip.replaceChildren();
  state.slides.forEach((txt, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `slide-card${idx === state.currentIndex ? ' active' : ''}`;
    const num = document.createElement('div');
    num.className = 'slide-num';
    num.textContent = `第 ${idx + 1} 张`;
    const snippet = document.createElement('div');
    snippet.className = 'slide-snippet';
    snippet.textContent = txt.trim() || '（空白卡片）';
    btn.append(num, snippet);
    btn.addEventListener('click', () => {
      state.currentIndex = idx;
      els.slideTextInput.value = state.slides[idx];
      renderSlideStrip();
      renderCanvas();
    });
    els.slideStrip.appendChild(btn);
  });
}

function renderThemesAndSelects() {
  els.studioThemeGrid.replaceChildren();
  for (const theme of CARD_THEMES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `theme-tile${state.prefs.themeId === theme.id ? ' active' : ''}`;
    const sw = document.createElement('div');
    sw.className = 'theme-tile-swatch';
    sw.style.background = theme.swatch;
    if (theme.pro && !state.license.isPro) {
      const tag = document.createElement('span');
      tag.className = 'pro-tag';
      tag.textContent = 'PRO';
      sw.appendChild(tag);
    }
    const name = document.createElement('span');
    name.className = 'theme-tile-name';
    name.textContent = theme.name;
    btn.append(sw, name);
    btn.addEventListener('click', () => {
      state.prefs.themeId = theme.id;
      if (!state.prefs.accentOverride) els.accentColorInput.value = theme.accent;
      if (!theme.pro || state.license.isPro) savePrefs({ themeId: theme.id });
      renderThemesAndSelects();
      renderCanvas();
    });
    els.studioThemeGrid.appendChild(btn);
  }

  els.studioRatioSelect.replaceChildren();
  for (const r of CARD_RATIOS) {
    const opt = document.createElement('option');
    opt.value = r.id;
    opt.textContent = r.pro && !state.license.isPro ? `${r.label} (Pro)` : r.label;
    opt.selected = state.prefs.ratioId === r.id;
    els.studioRatioSelect.appendChild(opt);
  }

  els.studioFontSelect.replaceChildren();
  for (const f of Object.values(FONT_STACKS)) {
    const opt = document.createElement('option');
    opt.value = f.id;
    opt.textContent = f.label;
    opt.selected = state.prefs.fontStyle === f.id;
    els.studioFontSelect.appendChild(opt);
  }
}

function syncLicenseUI() {
  if (state.license.isPro) {
    els.openLicenseBtn.textContent = 'PRO 永久授权已激活';
    els.openLicenseBtn.classList.add('active-pro');
    els.licenseForm.classList.add('hidden');
    els.licenseActive.classList.remove('hidden');
    els.activeId.textContent = `授权编号：${state.license.id}`;
    els.studioRemoveWatermark.checked = !state.prefs.showWatermark;
    els.splitDeckBtn.textContent = '智能拆分长文';
    els.studioExportZipBtn.textContent = '打包导出全部卡片 (.zip)';
  } else {
    els.openLicenseBtn.textContent = '升级 Pro 永久买断';
    els.openLicenseBtn.classList.remove('active-pro');
    els.licenseForm.classList.remove('hidden');
    els.licenseActive.classList.add('hidden');
    els.studioRemoveWatermark.checked = false;
    els.splitDeckBtn.textContent = '智能拆分长文 (Pro)';
    els.studioExportZipBtn.textContent = '打包导出全部卡片 (.zip · Pro)';
  }
  renderThemesAndSelects();
  renderCanvas();
}

function openModal(msg = '') {
  els.licenseFeedback.classList.add('hidden');
  if (msg && !state.license.isPro) {
    els.licenseFeedback.textContent = msg;
    els.licenseFeedback.className = 'feedback error';
  }
  els.modal.classList.remove('hidden');
}

function closeModal() {
  els.modal.classList.add('hidden');
}

function performBatchSplit() {
  if (!state.license.isPro) {
    openModal('长文智能拆分并批量生成系列卡片为 Pro 专属功能。');
    return;
  }
  const limit = Number(els.chunkSizeInput.value) || 220;
  const sourceText = els.slideTextInput.value.trim() || state.slides.join('\n\n');
  const chunks = splitQuoteChunks(sourceText, limit);
  if (chunks.length === 0) {
    showToast('请先输入需要拆分的正文内容');
    return;
  }
  state.slides = chunks;
  state.currentIndex = 0;
  els.slideTextInput.value = state.slides[0];
  renderSlideStrip();
  renderCanvas();
  showToast(`已拆分为 ${chunks.length} 张系列卡片`);
}

async function exportBatchZip() {
  if (!state.license.isPro) {
    openModal('批量打包导出全部 PNG 为 ZIP 属于 Pro 专属功能。');
    return;
  }
  const offscreen = document.createElement('canvas');
  const entries = [];
  const slug = slugifyFilename(els.metaTitleInput.value || 'snapcard-deck');

  for (let i = 0; i < state.slides.length; i++) {
    renderCanvas(offscreen, i);
    const blob = await canvasToPngBlob(offscreen);
    const data = new Uint8Array(await blob.arrayBuffer());
    entries.push({
      name: `${slug}-${String(i + 1).padStart(2, '0')}.png`,
      data,
    });
  }

  const zipBytes = createZip(entries);
  const zipBlob = new Blob([zipBytes], { type: 'application/zip' });
  downloadBlob(zipBlob, `${slug}-deck-${state.slides.length}cards.zip`);
  showToast(`已导出 ${state.slides.length} 张卡片 ZIP 包`);
}

function bindEvents() {
  els.privacyLink.href = STORE_LINKS.privacy;
  els.afdianLink.href = STORE_LINKS.afdian;
  els.xianyuLink.href = STORE_LINKS.xianyu;

  els.openLicenseBtn.addEventListener('click', () => openModal());
  els.studioLockUnlockBtn.addEventListener('click', () => openModal());
  els.closeModal.addEventListener('click', closeModal);
  els.modal.addEventListener('click', (e) => {
    if (e.target === els.modal) closeModal();
  });

  els.slideTextInput.addEventListener('input', () => {
    state.slides[state.currentIndex] = els.slideTextInput.value;
    renderSlideStrip();
    renderCanvas();
  });

  for (const el of [els.metaTitleInput, els.metaAuthorInput, els.metaDomainInput, els.metaDateInput]) {
    el.addEventListener('input', () => renderCanvas());
  }

  els.chunkSizeInput.addEventListener('input', () => {
    els.chunkSizeLabel.textContent = `约 ${els.chunkSizeInput.value} 字 / 张`;
  });

  els.splitDeckBtn.addEventListener('click', performBatchSplit);

  els.prevSlideBtn.addEventListener('click', () => {
    if (state.currentIndex > 0) {
      state.currentIndex--;
      els.slideTextInput.value = state.slides[state.currentIndex];
      renderSlideStrip();
      renderCanvas();
    }
  });

  els.nextSlideBtn.addEventListener('click', () => {
    if (state.currentIndex < state.slides.length - 1) {
      state.currentIndex++;
      els.slideTextInput.value = state.slides[state.currentIndex];
      renderSlideStrip();
      renderCanvas();
    }
  });

  els.addSlideBtn.addEventListener('click', () => {
    state.slides.push('在此输入下一张卡片的金句…');
    state.currentIndex = state.slides.length - 1;
    els.slideTextInput.value = state.slides[state.currentIndex];
    renderSlideStrip();
    renderCanvas();
  });

  els.removeSlideBtn.addEventListener('click', () => {
    if (state.slides.length <= 1) {
      showToast('至少保留一张卡片');
      return;
    }
    state.slides.splice(state.currentIndex, 1);
    state.currentIndex = Math.max(0, Math.min(state.currentIndex, state.slides.length - 1));
    els.slideTextInput.value = state.slides[state.currentIndex];
    renderSlideStrip();
    renderCanvas();
  });

  els.studioRatioSelect.addEventListener('change', () => {
    state.prefs.ratioId = els.studioRatioSelect.value;
    const r = getRatioById(state.prefs.ratioId);
    if (!r.pro || state.license.isPro) savePrefs({ ratioId: r.id });
    renderCanvas();
  });

  els.studioFontSelect.addEventListener('change', () => {
    state.prefs.fontStyle = els.studioFontSelect.value;
    savePrefs({ fontStyle: state.prefs.fontStyle });
    renderCanvas();
  });

  els.studioFontSize.addEventListener('input', () => {
    savePrefs({ fontSize: Number(els.studioFontSize.value) });
    renderCanvas();
  });

  els.accentColorInput.addEventListener('input', () => {
    state.prefs.accentOverride = els.accentColorInput.value;
    renderCanvas();
  });

  els.resetAccentBtn.addEventListener('click', () => {
    state.prefs.accentOverride = '';
    els.accentColorInput.value = getThemeById(state.prefs.themeId).accent;
    renderCanvas();
  });

  els.studioShowMeta.addEventListener('change', () => {
    savePrefs({ showMeta: els.studioShowMeta.checked });
    renderCanvas();
  });

  els.studioRemoveWatermark.addEventListener('change', () => {
    if (els.studioRemoveWatermark.checked && !state.license.isPro) {
      els.studioRemoveWatermark.checked = false;
      openModal('移除角标水印为 Pro 专属功能。');
      return;
    }
    state.prefs.showWatermark = !els.studioRemoveWatermark.checked;
    savePrefs({ showWatermark: state.prefs.showWatermark });
    renderCanvas();
  });

  els.studioCopyPngBtn.addEventListener('click', async () => {
    const locked = getLockedReason();
    if (locked) return openModal(`${locked}，请激活 Pro 后导出。`);
    try {
      const blob = await canvasToPngBlob(els.canvas);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      showToast('已复制当前高清 PNG');
    } catch {
      showToast('复制失败，请点击下载 PNG');
    }
  });

  els.studioDownloadPngBtn.addEventListener('click', async () => {
    const locked = getLockedReason();
    if (locked) return openModal(`${locked}，请激活 Pro 后导出。`);
    const blob = await canvasToPngBlob(els.canvas);
    const filename = `${slugifyFilename(els.metaTitleInput.value || 'snapcard')}-${String(state.currentIndex + 1).padStart(2, '0')}.png`;
    downloadBlob(blob, filename);
    showToast(`已下载 ${filename}`);
  });

  els.studioExportZipBtn.addEventListener('click', exportBatchZip);

  els.studioCopyMdBtn.addEventListener('click', async () => {
    const md = formatMarkdownDocument(
      {
        title: els.metaTitleInput.value || 'SnapCard Note',
        url: state.sourceUrl,
        domain: els.metaDomainInput.value,
        author: els.metaAuthorInput.value,
        mode: state.articleBlocks.length > 0 && state.slides.length === 1 ? 'article' : 'selection',
        blocks: state.articleBlocks.length > 0 && state.slides.length === 1 ? state.articleBlocks : undefined,
        quote: state.slides.join('\n\n'),
      },
      'obsidian'
    );
    await navigator.clipboard.writeText(md);
    showToast('已复制 Obsidian 格式 Markdown');
  });

  els.activateBtn.addEventListener('click', async () => {
    const res = await activateLicense(els.licenseInput.value);
    els.licenseFeedback.textContent = res.message;
    els.licenseFeedback.className = `feedback ${res.valid ? 'ok' : 'error'}`;
    if (res.valid) {
      state.license = res;
      els.licenseInput.value = '';
      syncLicenseUI();
      showToast('Pro 永久授权激活成功！');
      setTimeout(closeModal, 900);
    }
  });

  els.deactivateBtn.addEventListener('click', async () => {
    state.license = await deactivateLicense();
    if (getThemeById(state.prefs.themeId).pro) state.prefs.themeId = 'editorial-paper';
    if (getRatioById(state.prefs.ratioId).pro) state.prefs.ratioId = '3:4';
    syncLicenseUI();
    showToast('已移除授权');
  });
}

async function init() {
  state.prefs = await loadPrefs();
  state.license = await loadLicenseState();

  const pending = await consumePendingClip();
  const today = new Date().toISOString().slice(0, 10);

  if (pending) {
    state.sourceUrl = pending.url || '';
    state.articleBlocks = Array.isArray(pending.articleBlocks) ? pending.articleBlocks : [];
    els.metaTitleInput.value = pending.title || 'SnapCard Note';
    els.metaAuthorInput.value = pending.author || '';
    els.metaDomainInput.value = pending.domain || '';
    els.metaDateInput.value = pending.publishedAt || today;
    const text = pending.selectionText || pending.articlePreviewText || '';
    if (text.trim()) {
      if (pending.initialMode === 'batch' && state.license.isPro) {
        const chunks = splitQuoteChunks(text, 220);
        state.slides = chunks.length > 0 ? chunks : [text];
      } else {
        state.slides = [text.trim()];
      }
    }
    if (pending.initialMode === 'markdown') {
      setTimeout(() => showToast('已载入整页正文，可点击右下角复制 Obsidian Markdown 或拆分制卡'), 250);
    }
  } else {
    els.metaTitleInput.value = '如何构建可持续的个人知识系统';
    els.metaAuthorInput.value = 'SnapCard Studio';
    els.metaDomainInput.value = 'snapcard.local';
    els.metaDateInput.value = today;
  }

  els.slideTextInput.value = state.slides[0];
  els.studioFontSize.value = String(state.prefs.fontSize || 40);
  els.studioShowMeta.checked = state.prefs.showMeta !== false;
  els.accentColorInput.value = state.prefs.accentOverride || getThemeById(state.prefs.themeId).accent;

  bindEvents();
  syncLicenseUI();
  renderSlideStrip();
  renderCanvas();
}

init();
