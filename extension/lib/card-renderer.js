import { getFontById, getRatioById, getThemeById } from './themes.js';

const NO_LINE_START = new Set([
  '，', '。', '！', '？', '；', '：', '、', '）', '】', '》', '”', '’', '」', '』',
  ',', '.', '!', '?', ';', ':', ')', ']', '}', '%',
]);

/**
 * Parse simple inline **bold** segments without losing plain text.
 * @param {string} line
 * @returns {Array<{ text: string, bold: boolean }>}
 */
export function parseBoldSegments(line) {
  const result = [];
  const regex = /\*\*([^*]+)\*\*/g;
  let lastIndex = 0;
  let match;
  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      result.push({ text: line.slice(lastIndex, match.index), bold: false });
    }
    result.push({ text: match[1], bold: true });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < line.length) {
    result.push({ text: line.slice(lastIndex), bold: false });
  }
  return result.length > 0 ? result : [{ text: '', bold: false }];
}

function tokenizeMixed(text) {
  // Keep Latin words intact; split CJK chars and punctuation individually for smooth wrapping
  const tokens = [];
  const regex = /[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*|[ \t]+|./gu;
  const matches = String(text || '').match(regex);
  if (!matches) return tokens;
  for (const m of matches) tokens.push(m);
  return tokens;
}

/**
 * Wrap mixed CJK + Latin paragraphs into styled lines honoring Kinsoku line-start punctuation rules.
 *
 * @param {string} text
 * @param {number} maxWidth
 * @param {(text: string, bold: boolean) => number} measureFn
 * @returns {Array<Array<{ text: string, bold: boolean }>>}
 */
export function wrapRichText(text, maxWidth, measureFn) {
  const lines = [];
  const paragraphs = String(text || '').replace(/\r\n/g, '\n').split('\n');

  for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
    const rawPara = paragraphs[pIdx];
    if (!rawPara.trim()) {
      lines.push([{ text: '', bold: false }]);
      continue;
    }

    const segments = parseBoldSegments(rawPara);
    const styledTokens = [];
    for (const seg of segments) {
      for (const tok of tokenizeMixed(seg.text)) {
        styledTokens.push({ text: tok, bold: seg.bold });
      }
    }

    let current = [];
    let currentWidth = 0;

    const pushRun = (tok) => {
      if (current.length > 0 && current[current.length - 1].bold === tok.bold) {
        current[current.length - 1].text += tok.text;
      } else {
        current.push({ text: tok.text, bold: tok.bold });
      }
    };

    const flushLine = () => {
      while (current.length > 0 && !current[0].text.trim()) {
        current.shift();
      }
      if (current.length > 0) {
        current[0].text = current[0].text.replace(/^[ \t]+/, '');
        const last = current[current.length - 1];
        last.text = last.text.replace(/[ \t]+$/, '');
        lines.push(current.filter((r) => r.text.length > 0));
      }
      current = [];
      currentWidth = 0;
    };

    for (const tok of styledTokens) {
      const tokWidth = measureFn(tok.text, tok.bold);
      if (currentWidth === 0 && !tok.text.trim()) continue;

      if (currentWidth + tokWidth <= maxWidth || (currentWidth > 0 && NO_LINE_START.has(tok.text))) {
        pushRun(tok);
        currentWidth += tokWidth;
        continue;
      }

      if (currentWidth > 0) {
        flushLine();
      }

      // If single token alone is wider than maxWidth, break char by char
      if (measureFn(tok.text, tok.bold) > maxWidth && tok.text.length > 1) {
        let chunk = '';
        for (const ch of tok.text) {
          if (measureFn(chunk + ch, tok.bold) > maxWidth && chunk.length > 0) {
            lines.push([{ text: chunk, bold: tok.bold }]);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        if (chunk) {
          pushRun({ text: chunk, bold: tok.bold });
          currentWidth = measureFn(chunk, tok.bold);
        }
      } else if (tok.text.trim()) {
        pushRun(tok);
        currentWidth = measureFn(tok.text, tok.bold);
      }
    }

    flushLine();
  }

  // Trim leading/trailing blank lines
  while (lines.length > 0 && lines[0].length === 1 && !lines[0][0].text) lines.shift();
  while (lines.length > 0 && lines[lines.length - 1].length === 1 && !lines[lines.length - 1][0].text) lines.pop();
  return lines;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function paintBackdrop(ctx, width, height, theme, accent) {
  const stops = theme.outerBg || ['#F6F7F9', '#ECEEF2'];
  const grad = ctx.createLinearGradient(0, 0, width, height);
  if (stops.length === 2) {
    grad.addColorStop(0, stops[0]);
    grad.addColorStop(1, stops[1]);
  } else {
    stops.forEach((c, idx) => grad.addColorStop(idx / (stops.length - 1), c));
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  if (theme.pattern === 'grid') {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1.5;
    const step = 48;
    for (let x = 0; x < width; x += step) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
    }
    for (let y = 0; y < height; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
    }
    ctx.restore();
  } else if (theme.pattern === 'dots') {
    ctx.save();
    ctx.fillStyle = 'rgba(15,23,42,0.045)';
    const step = 36;
    for (let x = step / 2; x < width; x += step) {
      for (let y = step / 2; y < height; y += step) {
        ctx.beginPath();
        ctx.arc(x, y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  } else if (theme.pattern === 'glow') {
    ctx.save();
    const g1 = ctx.createRadialGradient(width * 0.18, height * 0.16, 10, width * 0.18, height * 0.16, width * 0.65);
    g1.addColorStop(0, 'rgba(255,255,255,0.28)');
    g1.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, width, height);

    const g2 = ctx.createRadialGradient(width * 0.85, height * 0.88, 10, width * 0.85, height * 0.88, width * 0.55);
    g2.addColorStop(0, `${accent}44`);
    g2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}

/**
 * Render a crisp high-DPI SnapCard quote card onto an HTMLCanvasElement.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {object} config
 */
export function renderQuoteCard(canvas, config) {
  const ratio = getRatioById(config.ratioId);
  const theme = getThemeById(config.themeId);
  const font = getFontById(config.fontStyle);
  const accent = config.accentOverride || theme.accent;

  const width = ratio.width;
  const height = ratio.height;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.textBaseline = 'alphabetic';

  paintBackdrop(ctx, width, height, theme, accent);

  const isWide = width > height;
  const outerPad = isWide ? Math.round(height * 0.085) : Math.round(width * 0.072);
  const cardX = outerPad;
  const cardY = outerPad;
  const cardW = width - outerPad * 2;
  const cardH = height - outerPad * 2;

  // Card drop shadow
  ctx.save();
  ctx.shadowColor = theme.cardShadow;
  ctx.shadowBlur = isWide ? 40 : 54;
  ctx.shadowOffsetY = isWide ? 18 : 24;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, theme.innerRadius || 28);
  ctx.fillStyle = theme.cardBg;
  ctx.fill();
  ctx.restore();

  // Card crisp border
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, theme.innerRadius || 28);
  ctx.strokeStyle = theme.cardBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Editorial inner double frame for Pro archival themes
  if (theme.pattern === 'frame') {
    const inset = 18;
    drawRoundedRect(ctx, cardX + inset, cardY + inset, cardW - inset * 2, cardH - inset * 2, Math.max(8, (theme.innerRadius || 20) - 8));
    ctx.strokeStyle = `${accent}44`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  const padX = isWide ? 68 : 80;
  const padTop = isWide ? 56 : 82;
  const padBottom = isWide ? 50 : 72;
  const contentX = cardX + padX;
  const contentW = cardW - padX * 2;

  // Top row: accent bar + badge + optional slide counter
  const showMeta = config.showMeta !== false;
  const domain = String(config.domain || '').trim();
  const dateLabel = String(config.date || new Date().toISOString().slice(0, 10)).trim();
  const slideLabel = config.slideTotal > 1 ? `${config.slideIndex + 1} / ${config.slideTotal}` : '';

  let cursorY = cardY + padTop;

  // Top accent bar
  ctx.save();
  ctx.fillStyle = accent;
  drawRoundedRect(ctx, contentX, cursorY - (isWide ? 4 : 6), isWide ? 48 : 56, isWide ? 6 : 8, 99);
  ctx.fill();
  ctx.restore();

  if (showMeta && (domain || slideLabel)) {
    const pillText = domain ? domain.toUpperCase() : 'SNAPCARD NOTE';
    ctx.font = `700 ${isWide ? 18 : 24}px ${font.family}`;
    const pillMetrics = ctx.measureText(pillText);
    const pillPadX = isWide ? 16 : 20;
    const pillH = isWide ? 34 : 46;
    const pillW = Math.min(contentW - 160, pillMetrics.width + pillPadX * 2);
    const pillX = contentX + (isWide ? 66 : 76);
    const pillY = cursorY - (isWide ? 20 : 26);

    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
    ctx.fillStyle = theme.badgeBg;
    ctx.fill();

    ctx.fillStyle = theme.badgeText;
    ctx.fillText(pillText, pillX + pillPadX, pillY + pillH * 0.67, pillW - pillPadX * 2);
  }

  if (slideLabel) {
    ctx.font = `700 ${isWide ? 20 : 28}px ${font.family}`;
    ctx.fillStyle = theme.mutedColor;
    const sw = ctx.measureText(slideLabel).width;
    ctx.fillText(slideLabel, contentX + contentW - sw, cursorY + (isWide ? 5 : 4));
  }

  cursorY += isWide ? 72 : 112;

  // Large ambient watermark quote glyph placed cleanly below top pill
  ctx.save();
  ctx.font = `700 ${isWide ? 120 : 176}px Georgia, "Times New Roman", serif`;
  ctx.fillStyle = theme.quoteGlyph;
  ctx.fillText('“', contentX - 8, cursorY + (isWide ? 62 : 94));
  ctx.restore();

  // Footer reservation
  const footerHeight = isWide ? 72 : 104;
  const footerTopY = cardY + cardH - padBottom - footerHeight;
  const availableBodyH = Math.max(120, footerTopY - cursorY - (isWide ? 16 : 28));

  // Scale slider fontSize proportionally to canvas resolution so text reads boldly
  const rawQuote = String(config.quote || '输入或划选任意网页金句，即刻生成高清知识卡片。').trim();
  const baseFontSize = Number(config.fontSize) || 38;
  let fontSize = Math.round(baseFontSize * (isWide ? 1.05 : 1.48));
  const minFontSize = isWide ? 22 : 28;

  const measureWith = (size) => (txt, bold) => {
    ctx.font = `${bold ? '700' : '400'} ${size}px ${font.family}`;
    return ctx.measureText(txt).width;
  };

  let wrappedLines = [];
  let lineHeight = fontSize * 1.62;
  while (fontSize >= minFontSize) {
    wrappedLines = wrapRichText(rawQuote, contentW, measureWith(fontSize));
    lineHeight = fontSize * 1.62;
    const totalH = wrappedLines.reduce((h, line) => h + (line.length === 1 && !line[0].text ? lineHeight * 0.52 : lineHeight), 0);
    if (totalH <= availableBodyH) break;
    fontSize -= 2;
  }

  // Recompute total body height and vertically center gently inside available area
  const finalBodyH = wrappedLines.reduce((h, line) => h + (line.length === 1 && !line[0].text ? lineHeight * 0.52 : lineHeight), 0);
  let drawY = cursorY + Math.max(0, (availableBodyH - finalBodyH) * 0.42) + fontSize;

  // Clip body region safely so absurdly long pasted text cannot bleed over footer
  ctx.save();
  ctx.beginPath();
  ctx.rect(contentX - 4, cursorY - 6, contentW + 8, availableBodyH + 12);
  ctx.clip();

  for (const line of wrappedLines) {
    if (line.length === 1 && !line[0].text) {
      drawY += lineHeight * 0.52;
      continue;
    }
    let x = contentX;
    for (const run of line) {
      ctx.font = `${run.bold ? '700' : '400'} ${fontSize}px ${font.family}`;
      ctx.fillStyle = run.bold ? theme.titleColor : theme.textColor;
      ctx.fillText(run.text, x, drawY);
      x += ctx.measureText(run.text).width;
    }
    drawY += lineHeight;
  }
  ctx.restore();

  // Footer divider
  ctx.strokeStyle = theme.cardBorder;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(contentX, footerTopY);
  ctx.lineTo(contentX + contentW, footerTopY);
  ctx.stroke();

  // Footer metadata (title + author + date)
  const titleText = String(config.title || '').trim();
  const authorText = String(config.author || '').trim();
  const subParts = [authorText, dateLabel].filter(Boolean).join(' · ');

  const brandReservedW = config.showWatermark ? (isWide ? 190 : 230) : 0;
  const maxMetaW = contentW - brandReservedW - 16;

  if (showMeta && titleText) {
    ctx.font = `700 ${isWide ? 22 : 30}px ${font.family}`;
    ctx.fillStyle = theme.titleColor;
    const clippedTitle = titleText.length > 34 ? `${titleText.slice(0, 33)}…` : titleText;
    ctx.fillText(clippedTitle, contentX, footerTopY + (isWide ? 38 : 50), maxMetaW);
  }

  if (showMeta && subParts) {
    ctx.font = `500 ${isWide ? 18 : 24}px ${font.family}`;
    ctx.fillStyle = theme.mutedColor;
    ctx.fillText(subParts, contentX, footerTopY + (isWide ? 66 : 86), maxMetaW);
  }

  // Subtle brand mark (removable in Pro!)
  if (config.showWatermark) {
    ctx.save();
    ctx.font = `700 ${isWide ? 19 : 25}px ${font.family}`;
    const label = 'SnapCard';
    const lw = ctx.measureText(label).width;
    const bx = contentX + contentW - lw;
    const by = footerTopY + (isWide ? 52 : 70);

    // Mini dot emblem
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(bx - 16, by - 8, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = theme.mutedColor;
    ctx.fillText(label, bx, by);
    ctx.restore();
  }
}

/**
 * Convert canvas to PNG Blob.
 * @param {HTMLCanvasElement} canvas
 * @returns {Promise<Blob>}
 */
export function canvasToPngBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('无法导出 PNG 图片'));
    }, 'image/png', 1.0);
  });
}
