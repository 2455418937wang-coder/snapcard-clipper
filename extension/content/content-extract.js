/**
 * Self-contained DOM extractor injected on demand via chrome.scripting.executeScript.
 * Produces a sanitized AST so popup/studio can render clean Markdown without regex hacks.
 * Zero network calls, zero persistent listeners.
 */
(() => {
  if (globalThis.__snapcardExtract) {
    return globalThis.__snapcardExtract();
  }

  const IGNORE_TAGS = new Set([
    'SCRIPT', 'STYLE', 'NOSCRIPT', 'IFRAME', 'OBJECT', 'EMBED',
    'SVG', 'CANVAS', 'FORM', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA',
    'NAV', 'FOOTER', 'ASIDE', 'HEADER', 'DIALOG', 'TEMPLATE',
  ]);

  const JUNK_CLASS_RE = /(comment|sidebar|nav|footer|header|menu|breadcrumb|share|social|advert|banner|cookie|modal|popup|recommend|related|toolbar|pagination)/i;

  function cleanHref(raw) {
    if (!raw) return '';
    try {
      const u = new URL(raw, location.href);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
      for (const k of [...u.searchParams.keys()]) {
        if (/^(utm_|mkt_|fbclid|gclid|spm|scm|from|isappinstalled|scene|chksm|ref$)/i.test(k)) {
          u.searchParams.delete(k);
        }
      }
      return u.toString();
    } catch {
      return '';
    }
  }

  function isHidden(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.hidden || el.getAttribute('aria-hidden') === 'true') return true;
    const style = getComputedStyle(el);
    return style.display === 'none' || style.visibility === 'hidden';
  }

  function extractInline(node) {
    const out = [];
    if (!node) return out;
    if (node.nodeType === 3) {
      const txt = node.nodeValue || '';
      if (txt) out.push({ t: 'text', v: txt });
      return out;
    }
    if (node.nodeType !== 1) return out;
    const tag = node.tagName;
    if (IGNORE_TAGS.has(tag) || isHidden(node)) return out;

    if (tag === 'BR') return [{ t: 'br' }];
    if (tag === 'CODE') return [{ t: 'code', v: node.textContent || '' }];
    if (tag === 'IMG') {
      const src = cleanHref(node.getAttribute('src') || node.getAttribute('data-src') || node.getAttribute('data-original') || '');
      if (src) out.push({ t: 'img', src, alt: node.getAttribute('alt') || '' });
      return out;
    }

    const children = [];
    for (const child of node.childNodes) children.push(...extractInline(child));

    if (tag === 'STRONG' || tag === 'B') return [{ t: 'strong', c: children }];
    if (tag === 'EM' || tag === 'I') return [{ t: 'em', c: children }];
    if (tag === 'DEL' || tag === 'S') return [{ t: 'del', c: children }];
    if (tag === 'A') {
      const href = cleanHref(node.getAttribute('href') || '');
      return href ? [{ t: 'a', href, c: children }] : children;
    }
    return children;
  }

  function detectLang(el) {
    const candidates = [el, el.querySelector('code')].filter(Boolean);
    for (const c of candidates) {
      const cls = c.className || '';
      const m = String(cls).match(/(?:language|lang)-([a-zA-Z0-9_+-]+)/);
      if (m) return m[1];
      const dataLang = c.getAttribute('data-lang') || c.getAttribute('data-language');
      if (dataLang) return dataLang;
    }
    return '';
  }

  function extractList(listEl) {
    const ordered = listEl.tagName === 'OL';
    const startAttr = Number.parseInt(listEl.getAttribute('start') || '1', 10);
    const items = [];
    for (const li of listEl.children) {
      if (li.tagName !== 'LI' || isHidden(li)) continue;
      const checkbox = li.querySelector(':scope > input[type="checkbox"]');
      const checked = checkbox ? Boolean(checkbox.checked) : undefined;
      const c = [];
      let inlineBuf = [];
      const flushInline = () => {
        if (inlineBuf.length > 0) {
          c.push({ t: 'p', c: inlineBuf });
          inlineBuf = [];
        }
      };
      for (const child of li.childNodes) {
        if (child.nodeType === 1 && (child.tagName === 'UL' || child.tagName === 'OL')) {
          flushInline();
          c.push(extractList(child));
        } else if (child.nodeType === 1 && child.tagName === 'PRE') {
          flushInline();
          c.push({ t: 'pre', lang: detectLang(child), v: child.textContent || '' });
        } else if (child.nodeType === 1 && child.tagName === 'P') {
          flushInline();
          c.push({ t: 'p', c: extractInline(child) });
        } else if (child.nodeType === 1 && child.tagName === 'INPUT') {
          continue;
        } else {
          inlineBuf.push(...extractInline(child));
        }
      }
      flushInline();
      items.push({ checked, c });
    }
    return { t: 'list', ordered, start: Number.isNaN(startAttr) ? 1 : startAttr, items };
  }

  function extractTable(tableEl) {
    const rows = [];
    for (const tr of tableEl.querySelectorAll('tr')) {
      const cells = [];
      for (const cell of tr.querySelectorAll(':scope > th, :scope > td')) {
        cells.push(extractInline(cell));
      }
      if (cells.length > 0) rows.push(cells);
    }
    return { t: 'table', rows };
  }

  function extractBlocks(root) {
    const blocks = [];
    let inlineAcc = [];

    const flushInlineAcc = () => {
      const hasContent = inlineAcc.some((n) => (n.t === 'text' ? n.v.trim() : true));
      if (hasContent) {
        blocks.push({ t: 'p', c: inlineAcc });
      }
      inlineAcc = [];
    };

    for (const child of root.childNodes) {
      if (child.nodeType === 3) {
        const v = child.nodeValue || '';
        if (v.trim()) inlineAcc.push({ t: 'text', v });
        continue;
      }
      if (child.nodeType !== 1) continue;
      const tag = child.tagName;
      if (IGNORE_TAGS.has(tag) || isHidden(child)) continue;

      if (/^H[1-6]$/.test(tag)) {
        flushInlineAcc();
        blocks.push({ t: 'heading', level: Number(tag[1]), c: extractInline(child) });
      } else if (tag === 'P') {
        flushInlineAcc();
        const inline = extractInline(child);
        if (inline.length > 0) blocks.push({ t: 'p', c: inline });
      } else if (tag === 'BLOCKQUOTE') {
        flushInlineAcc();
        const inner = extractBlocks(child);
        if (inner.length > 0) blocks.push({ t: 'blockquote', c: inner });
      } else if (tag === 'PRE') {
        flushInlineAcc();
        blocks.push({ t: 'pre', lang: detectLang(child), v: child.textContent || '' });
      } else if (tag === 'UL' || tag === 'OL') {
        flushInlineAcc();
        blocks.push(extractList(child));
      } else if (tag === 'TABLE') {
        flushInlineAcc();
        blocks.push(extractTable(child));
      } else if (tag === 'HR') {
        flushInlineAcc();
        blocks.push({ t: 'hr' });
      } else if (tag === 'FIGURE') {
        flushInlineAcc();
        const img = child.querySelector('img');
        const cap = child.querySelector('figcaption');
        if (img) {
          const src = cleanHref(img.getAttribute('src') || img.getAttribute('data-src') || '');
          blocks.push({
            t: 'figure',
            src,
            alt: img.getAttribute('alt') || '',
            caption: cap ? (cap.textContent || '').trim() : '',
          });
        } else {
          blocks.push(...extractBlocks(child));
        }
      } else if (tag === 'IMG') {
        flushInlineAcc();
        const src = cleanHref(child.getAttribute('src') || child.getAttribute('data-src') || child.getAttribute('data-original') || '');
        if (src) blocks.push({ t: 'img', src, alt: child.getAttribute('alt') || '' });
      } else if (tag === 'SECTION' || tag === 'ARTICLE' || tag === 'DIV' || tag === 'MAIN') {
        const clsId = `${child.className || ''} ${child.id || ''}`;
        if (JUNK_CLASS_RE.test(clsId) && (child.textContent || '').trim().length < 400) {
          continue;
        }
        flushInlineAcc();
        blocks.push(...extractBlocks(child));
      } else {
        inlineAcc.push(...extractInline(child));
      }
    }

    flushInlineAcc();
    return blocks;
  }

  function findMainContainer() {
    const selectors = [
      '#js_content',                  // WeChat Official Account
      '.RichContent-inner',          // Zhihu
      '.article-content',            // Juejin / blogs
      '.markdown-body',              // GitHub
      '.body.markup',                // Substack
      'article .post-content',
      'article',
      '[role="main"]',
      'main',
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el && (el.innerText || '').trim().length > 120) return el;
    }

    // Readability-lite fallback: highest text-density container
    let best = document.body;
    let bestScore = 0;
    for (const el of document.querySelectorAll('div, section')) {
      const clsId = `${el.className || ''} ${el.id || ''}`;
      if (JUNK_CLASS_RE.test(clsId)) continue;
      const pCount = el.querySelectorAll(':scope > p').length;
      const textLen = (el.innerText || '').trim().length;
      const linkLen = [...el.querySelectorAll('a')].reduce((s, a) => s + (a.innerText || '').length, 0);
      if (textLen < 160) continue;
      const density = 1 - Math.min(0.9, linkLen / Math.max(1, textLen));
      const score = (pCount * 80 + textLen * 0.6) * density;
      if (score > bestScore) {
        bestScore = score;
        best = el;
      }
    }
    return best;
  }

  function readMeta(names) {
    for (const name of names) {
      const el = document.querySelector(`meta[property="${name}"], meta[name="${name}"]`);
      const content = el && el.getAttribute('content');
      if (content && content.trim()) return content.trim();
    }
    return '';
  }

  function extract() {
    const selection = window.getSelection ? window.getSelection() : null;
    const selectionText = selection ? selection.toString().trim() : '';
    let selectionBlocks = [];
    if (selection && selection.rangeCount > 0 && selectionText) {
      const wrapper = document.createElement('div');
      for (let i = 0; i < selection.rangeCount; i++) {
        wrapper.appendChild(selection.getRangeAt(i).cloneContents());
      }
      selectionBlocks = extractBlocks(wrapper);
    }

    const container = findMainContainer();
    const articleBlocks = extractBlocks(container);
    const articleText = (container?.innerText || '').trim().slice(0, 4000);

    const title =
      readMeta(['og:title', 'twitter:title']) ||
      (document.querySelector('h1')?.innerText || '').trim() ||
      document.title ||
      'Untitled';

    const author =
      readMeta(['author', 'article:author', 'twitter:creator']) ||
      (document.querySelector('[rel="author"], #js_name, .AuthorInfo-name')?.textContent || '').trim();

    const siteName = readMeta(['og:site_name']) || location.hostname.replace(/^www\./i, '');
    const publishedAt = readMeta(['article:published_time', 'pubdate', 'publish_date']).slice(0, 10);
    const canonical = document.querySelector('link[rel="canonical"]')?.getAttribute('href');
    const url = cleanHref(canonical || location.href) || location.href;

    return {
      title: title.slice(0, 200),
      url,
      domain: location.hostname.replace(/^www\./i, ''),
      siteName,
      author: author.slice(0, 80),
      publishedAt,
      selectionText: selectionText.slice(0, 6000),
      selectionBlocks,
      articleBlocks,
      articlePreviewText: articleText,
      hasSelection: selectionText.length > 0,
    };
  }

  globalThis.__snapcardExtract = extract;
  return extract();
})();
