import { DEFAULT_CHUNK_CHARS, MAX_BATCH_CARDS } from './constants.js';
import { cleanUrl, getDomain } from './url-utils.js';

function normalizeInlineWhitespace(text) {
  return String(text || '').replace(/\u00a0/g, ' ').replace(/[ \t\r\n]+/g, ' ');
}

function escapeYamlString(value) {
  const str = String(value || '').replace(/\r?\n/g, ' ').trim();
  if (!str) return '""';
  return `"${str.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function escapeTableCell(value) {
  return String(value || '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
}

function renderInline(nodes) {
  if (!Array.isArray(nodes)) return '';
  let out = '';
  for (const node of nodes) {
    if (!node) continue;
    if (node.t === 'text') {
      out += normalizeInlineWhitespace(node.v);
    } else if (node.t === 'br') {
      out += '  \n';
    } else if (node.t === 'strong') {
      const inner = renderInline(node.c).trim();
      if (inner) out += `**${inner}**`;
    } else if (node.t === 'em') {
      const inner = renderInline(node.c).trim();
      if (inner) out += `*${inner}*`;
    } else if (node.t === 'del') {
      const inner = renderInline(node.c).trim();
      if (inner) out += `~~${inner}~~`;
    } else if (node.t === 'code') {
      const code = String(node.v || '').replace(/\r?\n/g, ' ');
      const ticks = code.includes('`') ? '``' : '`';
      out += `${ticks}${code}${ticks}`;
    } else if (node.t === 'a') {
      const label = renderInline(node.c).trim() || node.href || '';
      const href = cleanUrl(node.href || '');
      if (href && label) {
        out += label === href ? `<${href}>` : `[${label}](${href})`;
      } else {
        out += label;
      }
    } else if (node.t === 'img') {
      const src = cleanUrl(node.src || '');
      if (src) {
        const alt = normalizeInlineWhitespace(node.alt || '').trim().replace(/[\[\]]/g, '');
        out += `![${alt}](${src})`;
      }
    } else if (Array.isArray(node.c)) {
      out += renderInline(node.c);
    }
  }
  return out;
}

function renderList(node, depth = 0) {
  const indent = '  '.repeat(depth);
  const ordered = Boolean(node.ordered);
  let index = Number.isInteger(node.start) && node.start > 0 ? node.start : 1;
  const lines = [];

  for (const item of node.items || []) {
    const marker = ordered ? `${index++}. ` : '- ';
    const taskPrefix = item.checked === true ? '[x] ' : item.checked === false ? '[ ] ' : '';
    const inlineParts = [];
    const nestedBlocks = [];

    for (const child of item.c || []) {
      if (child.t === 'list') {
        nestedBlocks.push(renderList(child, depth + 1));
      } else if (child.t === 'pre') {
        const fence = '```';
        nestedBlocks.push(`${indent}  ${fence}${child.lang || ''}\n${String(child.v || '').trimEnd().split('\n').map((l) => `${indent}  ${l}`).join('\n')}\n${indent}  ${fence}`);
      } else if (child.t === 'p') {
        const txt = renderInline(child.c).trim();
        if (txt) inlineParts.push(txt);
      } else if (child.t === 'text') {
        const txt = normalizeInlineWhitespace(child.v).trim();
        if (txt) inlineParts.push(txt);
      } else {
        const rendered = renderBlock(child, depth + 1).trim();
        if (rendered) inlineParts.push(rendered);
      }
    }

    const head = inlineParts.join('\n' + indent + '  ').trim();
    if (head || taskPrefix) {
      lines.push(`${indent}${marker}${taskPrefix}${head}`);
    }
    for (const nested of nestedBlocks) {
      if (nested) lines.push(nested);
    }
  }

  return lines.join('\n');
}

function renderTable(node) {
  const rows = Array.isArray(node.rows) ? node.rows.filter((r) => Array.isArray(r) && r.length > 0) : [];
  if (rows.length === 0) return '';
  const width = Math.max(...rows.map((r) => r.length));
  const padded = rows.map((row) => {
    const cells = row.map((cell) => escapeTableCell(Array.isArray(cell) ? renderInline(cell) : String(cell || '')));
    while (cells.length < width) cells.push('');
    return cells;
  });
  const header = `| ${padded[0].join(' | ')} |`;
  const sep = `| ${Array(width).fill('---').join(' | ')} |`;
  const body = padded.slice(1).map((r) => `| ${r.join(' | ')} |`);
  return [header, sep, ...body].join('\n');
}

function renderBlock(node, depth = 0) {
  if (!node) return '';
  switch (node.t) {
    case 'heading': {
      const level = Math.min(6, Math.max(1, Number(node.level) || 2));
      const text = renderInline(node.c).trim();
      return text ? `${'#'.repeat(level)} ${text}` : '';
    }
    case 'p': {
      const text = renderInline(node.c).replace(/[ \t]+\n/g, '\n').trim();
      return text;
    }
    case 'blockquote': {
      const inner = renderBlocks(node.c, depth + 1);
      if (!inner) return '';
      return inner
        .split('\n')
        .map((line) => (line.trim() ? `> ${line}` : '>'))
        .join('\n');
    }
    case 'pre': {
      const code = String(node.v || '').replace(/\r\n/g, '\n').replace(/\n+$/, '');
      const lang = String(node.lang || '').replace(/[^a-zA-Z0-9_+-]/g, '');
      const fence = code.includes('```') ? '````' : '```';
      return `${fence}${lang}\n${code}\n${fence}`;
    }
    case 'list':
      return renderList(node, depth);
    case 'table':
      return renderTable(node);
    case 'hr':
      return '---';
    case 'figure': {
      const parts = [];
      const src = cleanUrl(node.src || '');
      if (src) {
        const alt = normalizeInlineWhitespace(node.alt || node.caption || '').trim().replace(/[\[\]]/g, '');
        parts.push(`![${alt}](${src})`);
      }
      if (node.caption) {
        parts.push(`*${normalizeInlineWhitespace(node.caption).trim()}*`);
      }
      return parts.join('\n\n');
    }
    case 'img': {
      const src = cleanUrl(node.src || '');
      if (!src) return '';
      const alt = normalizeInlineWhitespace(node.alt || '').trim().replace(/[\[\]]/g, '');
      return `![${alt}](${src})`;
    }
    default:
      if (Array.isArray(node.c)) return renderInline(node.c).trim();
      return normalizeInlineWhitespace(node.v || '').trim();
  }
}

export function renderBlocks(blocks, depth = 0) {
  if (!Array.isArray(blocks)) return '';
  const chunks = [];
  for (const block of blocks) {
    const rendered = renderBlock(block, depth);
    if (rendered && rendered.trim()) {
      chunks.push(rendered.trim());
    }
  }
  return chunks.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Count CJK characters + Latin words for accurate bilingual reading metrics.
 * @param {string} text
 * @returns {{ wordCount: number, readingMinutes: number }}
 */
export function computeReadingStats(text) {
  const source = String(text || '');
  const cjkChars = (source.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g) || []).length;
  const nonCjk = source.replace(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g, ' ');
  const latinWords = (nonCjk.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) || []).length;
  const wordCount = cjkChars + latinWords;
  const readingMinutes = Math.max(1, Math.ceil(cjkChars / 380 + latinWords / 220));
  return { wordCount, readingMinutes };
}

/**
 * Format extracted clip data into Standard Markdown, Obsidian (YAML + Callout), or Notion Markdown.
 *
 * @param {object} clip
 * @param {'standard'|'obsidian'|'notion'} format
 * @param {{ tags?: string, dateStr?: string }} [options]
 * @returns {string}
 */
export function formatMarkdownDocument(clip, format = 'standard', options = {}) {
  const title = String(clip?.title || 'Untitled Clip').trim();
  const url = cleanUrl(clip?.url || '');
  const domain = clip?.domain || getDomain(url);
  const author = String(clip?.author || '').trim();
  const siteName = String(clip?.siteName || domain || '').trim();
  const publishedAt = String(clip?.publishedAt || '').trim();
  const dateStr = options.dateStr || new Date().toISOString().slice(0, 10);

  let body = '';
  if (Array.isArray(clip?.blocks) && clip.blocks.length > 0) {
    body = renderBlocks(clip.blocks);
  } else if (clip?.markdown) {
    body = String(clip.markdown).trim();
  } else if (clip?.quote) {
    body = String(clip.quote).trim();
  }

  const { wordCount, readingMinutes } = computeReadingStats(body || clip?.quote || '');
  const isSelection = clip?.mode === 'selection';

  if (format === 'obsidian') {
    const tagList = String(options.tags || 'clipping, snapcard')
      .split(/[,，\s]+/)
      .map((t) => t.replace(/^#/, '').trim())
      .filter(Boolean);
    const fm = [
      '---',
      `title: ${escapeYamlString(title)}`,
      url ? `source: ${escapeYamlString(url)}` : null,
      author ? `author: ${escapeYamlString(author)}` : null,
      siteName ? `site: ${escapeYamlString(siteName)}` : null,
      publishedAt ? `published: ${escapeYamlString(publishedAt)}` : null,
      `created: ${dateStr}`,
      `type: ${isSelection ? 'highlight' : 'article'}`,
      `word_count: ${wordCount}`,
      `reading_time: "${readingMinutes} min"`,
      'tags:',
      ...(tagList.length > 0 ? tagList : ['clipping']).map((t) => `  - ${t}`),
      '---',
    ].filter(Boolean);

    const calloutBody = isSelection && body
      ? `> [!quote] 网页摘录\n${body.split('\n').map((l) => (l.trim() ? `> ${l}` : '>')).join('\n')}`
      : body;

    const metaLine = [
      siteName ? `来源：${url ? `[${siteName}](${url})` : siteName}` : (url ? `来源：[原文链接](${url})` : ''),
      author ? `作者：${author}` : '',
      `字数：${wordCount} · 约 ${readingMinutes} 分钟`,
    ].filter(Boolean).join(' ｜ ');

    return `${fm.join('\n')}\n\n# ${title}\n\n${metaLine ? `> [!info] 剪藏信息\n> ${metaLine}\n\n` : ''}${calloutBody}\n`.trim();
  }

  if (format === 'notion') {
    const metaLines = [
      url ? `🔗 **来源**：[${siteName || domain || url}](${url})` : '',
      author ? `✍️ **作者**：${author}` : '',
      `🗓️ **剪藏日期**：${dateStr} · **字数**：${wordCount}（约 ${readingMinutes} 分钟）`,
    ].filter(Boolean);
    return [
      `# ${title}`,
      '',
      metaLines.map((l) => `> ${l}`).join('\n'),
      '',
      '---',
      '',
      body,
    ].join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  // Standard clean GFM Markdown
  const metaParts = [];
  if (author) metaParts.push(`Author: ${author}`);
  if (url) metaParts.push(`Source: [${siteName || domain || url}](${url})`);
  metaParts.push(`Clipped: ${dateStr}`);
  metaParts.push(`${wordCount} words · ${readingMinutes} min read`);

  return [
    `# ${title}`,
    '',
    `> ${metaParts.join(' | ')}`,
    '',
    body,
  ].join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Split long plain/markdown text into balanced quote card chunks for Batch Export.
 * Prefers paragraph boundaries, then sentence boundaries, never cutting mid-word.
 *
 * @param {string} rawText
 * @param {number} maxChars
 * @param {number} maxCards
 * @returns {string[]}
 */
export function splitQuoteChunks(rawText, maxChars = DEFAULT_CHUNK_CHARS, maxCards = MAX_BATCH_CARDS) {
  const cleaned = String(rawText || '')
    .replace(/\r\n/g, '\n')
    .replace(/^---[\s\S]*?---\s*/m, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (!cleaned) return [];
  const limit = Math.max(60, Math.min(800, Number(maxChars) || DEFAULT_CHUNK_CHARS));

  const paragraphs = cleaned
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks = [];
  let buffer = '';

  const flushBuffer = () => {
    if (buffer.trim()) {
      chunks.push(buffer.trim());
      buffer = '';
    }
  };

  for (const para of paragraphs) {
    if (chunks.length >= maxCards) break;
    if (!buffer && para.length <= limit) {
      buffer = para;
      continue;
    }
    if (buffer && buffer.length + 2 + para.length <= limit) {
      buffer = `${buffer}\n\n${para}`;
      continue;
    }
    if (para.length <= limit) {
      flushBuffer();
      buffer = para;
      continue;
    }

    // Paragraph exceeds limit: split by sentences
    flushBuffer();
    const sentences = para.match(/[^。！？.!?\n]+[。！？.!?\n]*|[^\n]+/g) || [para];
    let sBuf = '';
    for (const sentence of sentences) {
      const s = sentence.trim();
      if (!s) continue;
      if (chunks.length >= maxCards) break;

      if (!sBuf && s.length <= limit) {
        sBuf = s;
      } else if (sBuf && sBuf.length + (/[A-Za-z0-9]$/.test(sBuf) ? 1 : 0) + s.length <= limit) {
        sBuf += (/[A-Za-z0-9]$/.test(sBuf) && /^[A-Za-z0-9]/.test(s) ? ' ' : '') + s;
      } else if (s.length <= limit) {
        chunks.push(sBuf.trim());
        sBuf = s;
      } else {
        if (sBuf) {
          chunks.push(sBuf.trim());
          sBuf = '';
        }
        // Hard wrap ultra-long sentence cleanly at word/char boundary
        let start = 0;
        while (start < s.length && chunks.length < maxCards) {
          let end = Math.min(s.length, start + limit);
          if (end < s.length) {
            const lastSpace = s.lastIndexOf(' ', end);
            if (lastSpace > start + limit * 0.55) end = lastSpace;
          }
          chunks.push(s.slice(start, end).trim());
          start = end;
        }
      }
    }
    if (sBuf.trim() && chunks.length < maxCards) {
      chunks.push(sBuf.trim());
    }
  }

  flushBuffer();
  return chunks.slice(0, maxCards);
}
