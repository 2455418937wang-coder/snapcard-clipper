import { setPendingClip } from '../lib/storage.js';
import { cleanUrl, getDomain, isScriptableUrl } from '../lib/url-utils.js';

const MENU_SELECTION_CARD = 'snapcard-selection-card';
const MENU_PAGE_MARKDOWN = 'snapcard-page-markdown';

function registerMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_SELECTION_CARD,
      title: chrome.i18n.getMessage('ctxSelectionCard') || '用 SnapCard 生成金句卡片',
      contexts: ['selection'],
    });
    chrome.contextMenus.create({
      id: MENU_PAGE_MARKDOWN,
      title: chrome.i18n.getMessage('ctxPageMarkdown') || '用 SnapCard 提取整页 Markdown',
      contexts: ['page'],
    });
  });
}

chrome.runtime.onInstalled.addListener(() => {
  registerMenus();
});

async function openStudioWithTab(tab, initialMode, fallbackSelection = '') {
  try {
    if (tab?.id && isScriptableUrl(tab.url || '')) {
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content/content-extract.js'],
      });
      const extracted = results?.[0]?.result;
      if (extracted) {
        await setPendingClip({
          ...extracted,
          initialMode,
          selectionText: extracted.selectionText || fallbackSelection,
        });
      }
    } else if (fallbackSelection) {
      await setPendingClip({
        title: tab?.title || '网页摘录',
        url: cleanUrl(tab?.url || ''),
        domain: getDomain(tab?.url || ''),
        siteName: getDomain(tab?.url || ''),
        author: '',
        selectionText: fallbackSelection,
        hasSelection: true,
        initialMode,
      });
    }
  } catch {
    if (fallbackSelection) {
      await setPendingClip({
        title: tab?.title || '网页摘录',
        url: cleanUrl(tab?.url || ''),
        domain: getDomain(tab?.url || ''),
        selectionText: fallbackSelection,
        hasSelection: true,
        initialMode,
      });
    }
  }

  await chrome.tabs.create({ url: chrome.runtime.getURL('studio/studio.html') });
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === MENU_SELECTION_CARD) {
    await openStudioWithTab(tab, 'card', String(info.selectionText || '').trim());
  } else if (info.menuItemId === MENU_PAGE_MARKDOWN) {
    await openStudioWithTab(tab, 'markdown');
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'quick-clip-card') return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  await openStudioWithTab(tab, 'card');
});
