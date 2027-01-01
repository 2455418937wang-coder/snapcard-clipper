import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const TMP_DIR = path.join(ROOT, '.tmp-assets');
const ICONS_DIR = path.join(ROOT, 'extension', 'icons');
const STORE_DIR = path.join(ROOT, 'store-assets');

const EDGE_PATHS = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
];

function findBrowser() {
  for (const p of EDGE_PATHS) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Could not find Microsoft Edge or Google Chrome for asset rendering.');
}

function readPngSize(filePath) {
  const buf = fs.readFileSync(filePath);
  // PNG signature: 8 bytes, IHDR length: 4 bytes, 'IHDR': 4 bytes, width: 4 bytes BE, height: 4 bytes BE
  if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47) {
    throw new Error(`Not a valid PNG: ${filePath}`);
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    bytes: buf.length,
  };
}

function screenshotHtml(browserPath, htmlPath, outPath, width, height, transparent = false) {
  const args = [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    `--window-size=${width},${height}`,
    ...(transparent ? ['--default-background-color=00000000'] : []),
    `--screenshot=${outPath}`,
    pathToFileURL(htmlPath).href,
  ];
  execFileSync(browserPath, args, { stdio: 'ignore' });
}

function resizePngExact(srcPath, destPath, width, height) {
  const psScript = `
Add-Type -AssemblyName System.Drawing
$src = [System.Drawing.Image]::FromFile('${srcPath.replace(/'/g, "''")}')
$bmp = New-Object System.Drawing.Bitmap ${width}, ${height}, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
$g.Clear([System.Drawing.Color]::Transparent)
$g.DrawImage($src, 0, 0, ${width}, ${height})
$bmp.Save('${destPath.replace(/'/g, "''")}', [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose()
$bmp.Dispose()
$src.Dispose()
`;
  execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psScript], { stdio: 'inherit' });
}

function cropAndResizePng(srcPath, destPath, width, height) {
  const psScript = `
Add-Type -AssemblyName System.Drawing
$src = [System.Drawing.Image]::FromFile('${srcPath.replace(/'/g, "''")}')
$w = [Math]::Min($src.Width, ${width})
$h = [Math]::Min($src.Height, ${height})
$bmp = New-Object System.Drawing.Bitmap ${width}, ${height}, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.DrawImage($src, (New-Object System.Drawing.Rectangle 0, 0, ${width}, ${height}), (New-Object System.Drawing.Rectangle 0, 0, $w, $h), [System.Drawing.GraphicsUnit]::Pixel)
$bmp.Save('${destPath.replace(/'/g, "''")}', [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose()
$bmp.Dispose()
$src.Dispose()
`;
  execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psScript], { stdio: 'inherit' });
}

function iconHtml() {
  return `<!doctype html>
<html>
<head><meta charset="utf-8"><style>
  html, body { margin:0; padding:0; width:512px; height:512px; background:transparent; display:grid; place-items:center; overflow:hidden; }
  .badge {
    width:460px; height:460px; border-radius:112px;
    background: linear-gradient(145deg, #161822 0%, #24213A 46%, #7C2D12 100%);
    display:grid; place-items:center; position:relative;
    box-shadow: inset 0 2px 10px rgba(255,255,255,0.22);
    overflow:hidden;
  }
  .glow {
    position:absolute; width:340px; height:340px; border-radius:50%;
    background: radial-gradient(circle, rgba(255,122,89,0.58) 0%, rgba(192,38,211,0.34) 45%, rgba(0,0,0,0) 75%);
    top:-70px; right:-60px;
  }
  .card {
    position:relative; width:276px; height:308px; border-radius:40px;
    background: linear-gradient(180deg, #FFFFFF 0%, #FBF7F0 100%);
    box-shadow: 0 22px 44px rgba(0,0,0,0.36);
    transform: rotate(-5deg);
    padding:36px 34px; box-sizing:border-box;
    display:flex; flex-direction:column; justify-content:space-between;
  }
  .card-back {
    position:absolute; width:256px; height:282px; border-radius:36px;
    background: linear-gradient(135deg, #F97316 0%, #D946EF 60%, #4F46E5 100%);
    transform: rotate(9deg) translate(32px, 14px);
    opacity:0.95;
  }
  .bar { width:62px; height:12px; border-radius:99px; background:#E14938; }
  .quote { font-family: Georgia, serif; font-size:92px; line-height:0.6; color:#E14938; margin-top:10px; opacity:0.88; }
  .lines { display:flex; flex-direction:column; gap:18px; }
  .ln { height:16px; border-radius:99px; background:#1E1B24; }
  .ln.s { width:72%; background:#4B5563; }
  .ln.xs { width:42%; background:#9CA3AF; height:12px; }
  .foot { display:flex; align-items:center; justify-content:space-between; }
  .dot { width:18px; height:18px; border-radius:50%; background:linear-gradient(135deg,#F97316,#C026D3); }
</style></head>
<body>
  <div class="badge">
    <div class="glow"></div>
    <div class="card-back"></div>
    <div class="card">
      <div>
        <div class="bar"></div>
        <div class="quote">“</div>
      </div>
      <div class="lines">
        <div class="ln"></div>
        <div class="ln s"></div>
        <div class="ln xs"></div>
      </div>
      <div class="foot">
        <div class="ln xs" style="width:84px;height:10px;background:#D6D3D1;"></div>
        <div class="dot"></div>
      </div>
    </div>
  </div>
</body></html>`;
}

function commonStyles() {
  return `
  * { box-sizing: border-box; }
  html, body {
    margin:0; padding:0; overflow:hidden;
    font-family: "PingFang SC", "Microsoft YaHei", "Segoe UI", system-ui, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .pill {
    display:inline-flex; align-items:center; gap:6px;
    padding:6px 14px; border-radius:999px; font-size:13px; font-weight:700;
    background:rgba(255,255,255,0.14); border:1px solid rgba(255,255,255,0.22); color:#fff;
  }
  .pill.dark {
    background:#18181b; border-color:#18181b; color:#fff;
  }
  .pill.pro {
    background:linear-gradient(135deg,#f97316,#c026d3,#4f46e5); border:none; color:#fff;
  }
  `;
}

function tile440Html() {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  ${commonStyles()}
  body {
    width:440px; height:280px;
    background: radial-gradient(circle at 86% 20%, rgba(249,115,22,0.45), transparent 52%),
                radial-gradient(circle at 20% 85%, rgba(192,38,211,0.42), transparent 55%),
                linear-gradient(135deg, #0F111A 0%, #1E1B33 100%);
    color:#fff; padding:26px 26px; display:flex; align-items:center; justify-content:space-between;
  }
  .left { max-width:230px; }
  .logo { display:flex; align-items:center; gap:8px; margin-bottom:12px; }
  .logo-sq {
    width:26px; height:26px; border-radius:7px;
    background:linear-gradient(135deg,#f97316,#c026d3);
    display:grid; place-items:center; font-weight:900; font-size:14px;
  }
  h1 { margin:0 0 8px; font-size:26px; line-height:1.12; letter-spacing:-0.02em; }
  p { margin:0 0 14px; font-size:12.5px; color:rgba(255,255,255,0.78); line-height:1.5; }
  .tags { display:flex; gap:6px; flex-wrap:wrap; }
  .tag { font-size:10.5px; font-weight:600; padding:4px 8px; border-radius:6px; background:rgba(255,255,255,0.12); }
  .mini-card {
    width:146px; height:196px; border-radius:16px;
    background:#FFFDF9; color:#231F1A; padding:16px 14px;
    transform: rotate(5deg);
    box-shadow: 0 18px 40px rgba(0,0,0,0.45);
    display:flex; flex-direction:column; justify-content:space-between;
  }
  .bar { width:26px; height:4px; border-radius:99px; background:#C45B37; }
  .q { font-size:12px; line-height:1.55; font-weight:600; margin-top:8px; }
  .q b { color:#C45B37; }
  .mf { border-top:1px solid #E5DFD3; padding-top:8px; font-size:9.5px; color:#7A6E60; display:flex; justify-content:space-between; }
  </style></head><body>
    <div class="left">
      <div class="logo"><div class="logo-sq">S</div><span style="font-weight:700;font-size:13px;">SnapCard Clipper</span></div>
      <h1>金句转卡片<br>干净剪藏</h1>
      <p>划词/整页一键导出高清 PNG 与 Obsidian / Notion Markdown</p>
      <div class="tags"><span class="tag">纯本地零后端</span><span class="tag">Edge MV3</span></div>
    </div>
    <div class="mini-card">
      <div>
        <div class="bar"></div>
        <div class="q">把最击中你的那一句，变成<b>可收藏、可传播</b>的知识卡片。</div>
      </div>
      <div class="mf"><span>小红书 3:4</span><span style="color:#C45B37;">● SnapCard</span></div>
    </div>
  </body></html>`;
}

function tile1400Html() {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  ${commonStyles()}
  body {
    width:1400px; height:560px;
    background: radial-gradient(circle at 78% 18%, rgba(255,107,107,0.42), transparent 46%),
                radial-gradient(circle at 92% 85%, rgba(79,70,229,0.52), transparent 48%),
                radial-gradient(circle at 15% 15%, rgba(192,38,211,0.28), transparent 40%),
                linear-gradient(135deg, #0C0F1A 0%, #17152B 55%, #0B1020 100%);
    color:#fff; padding:56px 76px;
    display:flex; align-items:center; justify-content:space-between;
  }
  .left { max-width:650px; }
  .eyebrow { display:flex; gap:10px; margin-bottom:22px; }
  h1 { margin:0 0 18px; font-size:56px; line-height:1.1; letter-spacing:-0.03em; }
  p { margin:0 0 28px; font-size:21px; color:rgba(255,255,255,0.78); line-height:1.55; }
  .chips { display:flex; gap:12px; flex-wrap:wrap; }
  .chip { padding:10px 16px; border-radius:12px; background:rgba(255,255,255,0.09); border:1px solid rgba(255,255,255,0.16); font-size:15px; font-weight:600; }
  .deck { position:relative; width:500px; height:430px; }
  .c {
    position:absolute; width:252px; height:336px; border-radius:24px; padding:26px 24px;
    box-shadow:0 26px 60px rgba(0,0,0,0.48);
    display:flex; flex-direction:column; justify-content:space-between;
  }
  .c1 {
    left:0; top:56px; transform:rotate(-8deg);
    background:linear-gradient(145deg,#121214,#1B1813); color:#F3EFE4;
    border:1.5px solid rgba(212,175,55,0.48);
  }
  .c2 {
    left:124px; top:16px; transform:rotate(1deg); z-index:3;
    background:#FFFDF9; color:#231F1A;
  }
  .c3 {
    left:256px; top:66px; transform:rotate(9deg); z-index:2;
    background:linear-gradient(145deg,#F9FCFA,#E4ECE8); color:#1C2E29;
    border:1.5px solid rgba(47,111,94,0.28);
  }
  .c-bar { width:34px; height:5px; border-radius:99px; margin-bottom:16px; }
  .c-text { font-size:17px; line-height:1.65; font-weight:600; }
  .c-foot { font-size:12px; opacity:0.7; border-top:1px solid currentColor; padding-top:10px; display:flex; justify-content:space-between; }
  </style></head><body>
    <div class="left">
      <div class="eyebrow">
        <span class="pill">Microsoft Edge · Manifest V3</span>
        <span class="pill pro">100% 本地零后端</span>
      </div>
      <h1>SnapCard Clipper<br>网页金句图 &amp; Markdown 剪藏</h1>
      <p>划词或整页一键生成小红书 / X 高清知识卡片 PNG，并无缝输出 Obsidian、Notion 与标准 Markdown。</p>
      <div class="chips">
        <span class="chip">10 款精选卡片主题</span>
        <span class="chip">Obsidian YAML + Callout</span>
        <span class="chip">批量拆分导出 ZIP</span>
        <span class="chip">离线签名授权</span>
      </div>
    </div>
    <div class="deck">
      <div class="c c1">
        <div><div class="c-bar" style="background:#D4AF37;"></div><div class="c-text">黑金杂志<br><span style="font-weight:400;font-size:14px;">复利思维是知识工作者最被低估的杠杆。</span></div></div>
        <div class="c-foot"><span>PRO · 黑金</span><span>1 / 3</span></div>
      </div>
      <div class="c c2">
        <div><div class="c-bar" style="background:#C45B37;"></div><div class="c-text">纸感社论<br><span style="font-weight:400;font-size:15px;">真正高效的阅读，是把<b style="color:#C45B37;">最击中你的那一句</b>变成可分享的知识卡片。</span></div></div>
        <div class="c-foot"><span>3:4 小红书</span><span>● SnapCard</span></div>
      </div>
      <div class="c c3">
        <div><div class="c-bar" style="background:#2F6F5E;"></div><div class="c-text">青瓷水墨<br><span style="font-weight:400;font-size:14px;">留白、秩序与克制，让每一段摘录都像杂志内页。</span></div></div>
        <div class="c-foot"><span>PRO · 水墨</span><span>3 / 3</span></div>
      </div>
    </div>
  </body></html>`;
}

function screenshot1Html() {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  ${commonStyles()}
  body {
    width:1280px; height:800px;
    background: radial-gradient(circle at 80% 15%, rgba(196,91,55,0.16), transparent 45%),
                radial-gradient(circle at 12% 88%, rgba(79,70,229,0.12), transparent 48%),
                #F5F3EF;
    color:#16181D; padding:48px 56px;
    display:grid; grid-template-columns: 1.05fr 1fr; gap:44px; align-items:center;
  }
  h1 { margin:14px 0 14px; font-size:44px; line-height:1.15; letter-spacing:-0.03em; }
  p { margin:0 0 24px; font-size:18px; color:#525866; line-height:1.6; }
  .feature-list { display:flex; flex-direction:column; gap:12px; }
  .feat {
    display:flex; align-items:center; gap:12px; background:#fff; padding:12px 16px;
    border-radius:14px; border:1px solid #E6E3DC; font-size:15px; font-weight:600;
  }
  .dot { width:10px; height:10px; border-radius:50%; background:#C45B37; flex-shrink:0; }
  .stage { display:flex; align-items:center; justify-content:center; gap:20px; }
  .popup {
    width:356px; background:#F6F6F8; border-radius:18px;
    border:1px solid #D9DCE3; box-shadow:0 28px 64px rgba(15,23,42,0.18); overflow:hidden;
  }
  .pop-top {
    background:#fff; padding:12px 14px; border-bottom:1px solid #E3E5EA;
    display:flex; justify-content:space-between; align-items:center; font-weight:700; font-size:13px;
  }
  .pop-tabs { display:grid; grid-template-columns:repeat(3,1fr); gap:4px; padding:6px 12px; background:#fff; border-bottom:1px solid #E3E5EA; font-size:11.5px; text-align:center; font-weight:600; }
  .pop-tabs .on { background:#EFF0F3; padding:6px; border-radius:7px; }
  .pop-tabs span { padding:6px; color:#667085; }
  .pop-body { padding:14px; }
  .card-preview {
    background:linear-gradient(135deg,#FBF7F0,#F1E8D8); border-radius:14px; padding:18px;
    box-shadow:inset 0 0 0 1px rgba(120,96,68,0.12);
  }
  .inner-card {
    background:#FFFDF9; border-radius:14px; padding:22px 20px;
    box-shadow:0 12px 26px rgba(84,62,36,0.12); border:1px solid rgba(120,96,68,0.14);
  }
  .kicker { display:flex; align-items:center; gap:8px; margin-bottom:14px; }
  .k-bar { width:26px; height:4px; background:#C45B37; border-radius:99px; }
  .k-pill { font-size:10px; font-weight:700; color:#9F4222; background:rgba(196,91,55,0.12); padding:3px 8px; border-radius:99px; }
  .qtext { font-size:15.5px; line-height:1.68; color:#231F1A; margin-bottom:20px; }
  .qtext b { color:#161310; background:linear-gradient(transparent 62%, rgba(196,91,55,0.22) 62%); }
  .qfoot { border-top:1px solid rgba(120,96,68,0.15); padding-top:12px; display:flex; justify-content:space-between; align-items:flex-end; font-size:10.5px; color:#7A6E60; }
  .swatches { display:flex; gap:8px; margin-top:14px; }
  .sw { flex:1; height:32px; border-radius:8px; border:2px solid transparent; }
  .sw.on { border-color:#18181B; }
  .btns { display:flex; gap:8px; margin-top:14px; }
  .btn-m { flex:1; padding:10px; border-radius:9px; text-align:center; font-size:12px; font-weight:700; }
  .btn-m.s { background:#fff; border:1px solid #D9DCE3; }
  .btn-m.p { background:#18181B; color:#fff; }
  </style></head><body>
    <div>
      <span class="pill dark">01 · 一键金句制卡</span>
      <h1>划选网页任意金句<br>秒出高清社交卡片</h1>
      <p>内置 CJK 中文避头尾智能换行与 2x 高清渲染引擎，适配小红书 3:4、X/Twitter 16:9 与 1:1 方形比例，复制即发。</p>
      <div class="feature-list">
        <div class="feat"><span class="dot"></span>4 款免费日常主题 + 6 款 Pro 高定杂志主题</div>
        <div class="feat"><span class="dot" style="background:#4F46E5;"></span>支持黑体 / 宋体 / 等宽字体与 **加粗高亮**</div>
        <div class="feat"><span class="dot" style="background:#0D9488;"></span>一键复制 PNG 到剪贴板，或下载无损原图</div>
      </div>
    </div>
    <div class="stage">
      <div class="popup">
        <div class="pop-top"><span>SnapCard Clipper</span><span class="pill pro" style="font-size:10px;padding:3px 9px;">升级 Pro</span></div>
        <div class="pop-tabs"><div class="on">金句卡片</div><span>Markdown</span><span>历史</span></div>
        <div class="pop-body">
          <div class="card-preview">
            <div class="inner-card">
              <div class="kicker"><div class="k-bar"></div><div class="k-pill">SUBSTACK.COM</div></div>
              <div class="qtext">真正高效的阅读，不是囤积 100 篇未读网页，而是把<b>最击中你的那一句</b>变成可以反复回顾、随时分享的知识卡片。</div>
              <div class="qfoot">
                <div><div style="font-weight:700;color:#161310;font-size:11.5px;">构建个人知识系统</div><div>Linus · 2027-01-01</div></div>
                <div><span style="color:#C45B37;">●</span> SnapCard</div>
              </div>
            </div>
          </div>
          <div class="swatches">
            <div class="sw on" style="background:linear-gradient(135deg,#FBF7F0,#EFE6D5);"></div>
            <div class="sw" style="background:linear-gradient(135deg,#181B24,#0D1016);"></div>
            <div class="sw" style="background:linear-gradient(135deg,#FFFFFF,#F0F0F2);border-color:#E5E7EB;"></div>
            <div class="sw" style="background:linear-gradient(135deg,#FF7A59,#D946EF,#4F46E5);"></div>
            <div class="sw" style="background:linear-gradient(135deg,#171717,#D4AF37);"></div>
          </div>
          <div class="btns">
            <div class="btn-m s">复制图片</div>
            <div class="btn-m p">下载高清 PNG</div>
          </div>
        </div>
      </div>
    </div>
  </body></html>`;
}

function screenshot2Html() {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  ${commonStyles()}
  body {
    width:1280px; height:800px;
    background: linear-gradient(135deg, #0F172A 0%, #1E293B 100%);
    color:#F8FAFC; padding:52px 58px;
    display:grid; grid-template-columns: 0.9fr 1.15fr; gap:44px; align-items:center;
  }
  h1 { margin:16px 0 14px; font-size:44px; line-height:1.15; letter-spacing:-0.03em; }
  p { margin:0 0 26px; font-size:18px; color:#CBD5E1; line-height:1.6; }
  .fmt-cards { display:flex; flex-direction:column; gap:12px; }
  .fc {
    background:rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.12);
    border-radius:14px; padding:14px 16px;
  }
  .fc strong { font-size:15.5px; display:block; margin-bottom:4px; color:#fff; }
  .fc span { font-size:13.5px; color:#94A3B8; }
  .code-win {
    background:#0B1120; border:1px solid rgba(148,163,184,0.22);
    border-radius:18px; overflow:hidden; box-shadow:0 28px 70px rgba(0,0,0,0.45);
  }
  .win-top {
    display:flex; align-items:center; justify-content:space-between;
    padding:12px 18px; background:#111827; border-bottom:1px solid rgba(148,163,184,0.16);
    font-size:12.5px; color:#94A3B8;
  }
  .dots { display:flex; gap:6px; }
  .d { width:10px; height:10px; border-radius:50%; }
  .tabs { display:flex; gap:8px; }
  .tb { padding:4px 10px; border-radius:6px; font-size:12px; font-weight:600; }
  .tb.on { background:#38BDF8; color:#0B1120; }
  pre {
    margin:0; padding:24px 26px;
    font-family:"JetBrains Mono","Cascadia Code",Consolas,monospace;
    font-size:14px; line-height:1.68; color:#E2E8F0; white-space:pre-wrap;
  }
  .k { color:#7DD3FC; } .s { color:#86EFAC; } .c { color:#FDE047; } .h { color:#F472B6; font-weight:700; }
  </style></head><body>
    <div>
      <span class="pill" style="background:rgba(56,189,248,0.16);border-color:rgba(56,189,248,0.35);color:#7DD3FC;">02 · 干净 Markdown 剪藏</span>
      <h1>一键提取正文<br>直连 Obsidian &amp; Notion</h1>
      <p>内置 AST 级净化解析器，自动剔除导航栏、广告脚本与 utm_* 追踪参数，精准保留标题、代码块、表格与引用结构。</p>
      <div class="fmt-cards">
        <div class="fc"><strong>Obsidian 格式</strong><span>自动生成 YAML Frontmatter + [!quote] Callout 块</span></div>
        <div class="fc"><strong>Notion 格式</strong><span>去除多余 YAML，粘贴即自动识别为原生标题与分割线</span></div>
        <div class="fc"><strong>标准 GFM Markdown</strong><span>完美兼容微信公众号、知乎、掘金、Substack 与 GitHub</span></div>
      </div>
    </div>
    <div class="code-win">
      <div class="win-top">
        <div class="dots"><div class="d" style="background:#EF4444;"></div><div class="d" style="background:#F59E0B;"></div><div class="d" style="background:#10B981;"></div></div>
        <div class="tabs"><span class="tb">标准</span><span class="tb on">Obsidian</span><span class="tb">Notion</span></div>
        <span>1,280 字 · 4 min</span>
      </div>
      <pre><span class="k">---</span>
<span class="k">title:</span> <span class="s">"如何构建可持续的个人知识系统"</span>
<span class="k">source:</span> <span class="s">"https://example.com/posts/pkm"</span>
<span class="k">created:</span> <span class="s">2027-01-01</span>
<span class="k">type:</span> <span class="s">highlight</span>
<span class="k">word_count:</span> <span class="c">1280</span>
<span class="k">tags:</span>
  - <span class="s">clipping</span>
  - <span class="s">snapcard</span>
<span class="k">---</span>

<span class="h"># 如何构建可持续的个人知识系统</span>

<span class="c">&gt; [!info] 剪藏信息</span>
<span class="c">&gt; 来源：[example.com](https://example.com/posts/pkm) ｜ 约 4 分钟</span>

<span class="c">&gt; [!quote] 网页摘录</span>
<span class="c">&gt; 收藏从来不等于学会，只有经过提炼与输出的笔记，</span>
<span class="c">&gt; 才会成为真正属于你的复利资产。</span></pre>
    </div>
  </body></html>`;
}

function screenshot3Html() {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  ${commonStyles()}
  body {
    width:1280px; height:800px;
    background: radial-gradient(circle at 18% 12%, rgba(192,38,211,0.16), transparent 40%),
                radial-gradient(circle at 86% 85%, rgba(249,115,22,0.16), transparent 40%),
                #0E1018;
    color:#fff; padding:52px 58px;
    display:flex; flex-direction:column; justify-content:space-between;
  }
  .head { display:flex; align-items:flex-end; justify-content:space-between; }
  h1 { margin:12px 0 8px; font-size:42px; letter-spacing:-0.03em; }
  p { margin:0; font-size:17.5px; color:#9CA3AF; }
  .zip-badge {
    padding:14px 20px; border-radius:14px;
    background:linear-gradient(135deg,#C2410C,#C026D3,#4F46E5);
    font-weight:700; font-size:15px; box-shadow:0 16px 40px rgba(192,38,211,0.35);
  }
  .grid { display:grid; grid-template-columns:repeat(4,1fr); gap:24px; margin-top:24px; }
  .card {
    height:428px; border-radius:22px; padding:26px 22px;
    display:flex; flex-direction:column; justify-content:space-between;
    box-shadow:0 24px 52px rgba(0,0,0,0.45);
  }
  .aurora { background:linear-gradient(145deg,#FF6B6B,#C048C8,#4338CA); }
  .aurora .in { background:rgba(255,255,255,0.92); color:#1E1B2E; border-radius:16px; padding:20px; height:100%; display:flex; flex-direction:column; justify-content:space-between; }
  .jade { background:linear-gradient(145deg,#E4ECE8,#C8DBD3); color:#1C2E29; border:2px solid rgba(47,111,94,0.3); }
  .cyber { background:#0B1122; border:2px solid rgba(34,211,238,0.55); color:#E0F2FE; box-shadow:0 0 36px rgba(34,211,238,0.18); }
  .gold { background:linear-gradient(145deg,#121214,#1B1813); border:2px solid rgba(212,175,55,0.5); color:#F3EFE4; }
  .bar { width:34px; height:5px; border-radius:99px; margin-bottom:14px; }
  .qt { font-size:17px; line-height:1.68; font-weight:500; }
  .ft { display:flex; justify-content:space-between; align-items:center; font-size:12px; opacity:0.78; border-top:1px solid currentColor; padding-top:12px; }
  .tag-bottom { display:flex; justify-content:space-between; color:#9CA3AF; font-size:14px; margin-top:12px; }
  </style></head><body>
    <div class="head">
      <div>
        <span class="pill pro">03 · SnapCard Pro 高定视觉</span>
        <h1>6 款杂志级高定主题 &amp; 批量长图 ZIP 导出</h1>
        <p>长文自动按段落/句子分页编号（1 / N），预览每张细节后一键打包下载全部 PNG</p>
      </div>
      <div class="zip-badge">一键打包导出 · 4cards.zip</div>
    </div>
    <div class="grid">
      <div class="card aurora"><div class="in">
        <div><div class="bar" style="background:#C026D3;"></div><div class="qt">日落极光<br><br>用通透渐变与柔和玻璃感，让小红书封面在信息流中一眼脱颖而出。</div></div>
        <div class="ft"><span>1 / 4</span><span>PRO</span></div>
      </div></div>
      <div class="card jade">
        <div><div class="bar" style="background:#2F6F5E;"></div><div class="qt">青瓷水墨<br><br>双线内框与克制留白，专为人文随笔、读书笔记与东方美学长文设计。</div></div>
        <div class="ft"><span>2 / 4</span><span>PRO</span></div>
      </div>
      <div class="card cyber">
        <div><div class="bar" style="background:#22D3EE;"></div><div class="qt">赛博霓虹<br><br>高对比深邃蓝黑底与霓虹描边，让 AI / 开发技术金句更具硬核质感。</div></div>
        <div class="ft"><span>3 / 4</span><span>PRO</span></div>
      </div>
      <div class="card gold">
        <div><div class="bar" style="background:#D4AF37;"></div><div class="qt">黑金杂志<br><br>哑光黑底搭配香槟金线条，打造商业洞察、年终复盘与播客金句海报。</div></div>
        <div class="ft"><span>4 / 4</span><span>PRO</span></div>
      </div>
    </div>
    <div class="tag-bottom">
      <span>另含：复古牛皮 / 海盐玻璃 / 9:16 竖屏比例 / 完全去角标水印</span>
      <span>一次买断 · 永久使用</span>
    </div>
  </body></html>`;
}

function screenshot4Html() {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  ${commonStyles()}
  body {
    width:1280px; height:800px;
    background: linear-gradient(135deg, #F8FAFC 0%, #EEF2FF 100%);
    color:#111827; padding:56px 64px;
    display:grid; grid-template-columns: 1.05fr 0.95fr; gap:52px; align-items:center;
  }
  h1 { margin:16px 0 14px; font-size:44px; line-height:1.15; letter-spacing:-0.03em; }
  p { margin:0 0 28px; font-size:18px; color:#475569; line-height:1.6; }
  .trust-grid { display:grid; grid-template-columns:1fr 1fr; gap:14px; }
  .tc {
    background:#fff; border:1px solid #E2E8F0; border-radius:16px; padding:18px;
    box-shadow:0 8px 24px rgba(15,23,42,0.05);
  }
  .tc strong { display:block; font-size:16px; margin-bottom:6px; color:#0F172A; }
  .tc span { font-size:13.5px; color:#64748B; line-height:1.5; }
  .modal-card {
    background:#fff; border-radius:22px; padding:30px 28px;
    box-shadow:0 28px 64px rgba(15,23,42,0.14); border:1px solid #E2E8F0;
  }
  .m-title { font-size:21px; font-weight:800; margin:12px 0 6px; }
  .m-sub { font-size:13px; color:#64748B; margin-bottom:18px; }
  .btn-row { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:18px; }
  .sb { padding:12px; border-radius:11px; text-align:center; color:#fff; font-weight:700; font-size:13.5px; }
  .sb.af { background:linear-gradient(135deg,#946CE6,#6F42C1); }
  .sb.xy { background:linear-gradient(135deg,#F59E0B,#D97706); }
  .keybox {
    border:1px solid #CBD5E1; border-radius:10px; padding:12px; background:#F8FAFC;
    font-family:"JetBrains Mono",Consolas,monospace; font-size:11.5px; color:#334155;
    margin-bottom:12px; word-break:break-all;
  }
  .ok-pill {
    background:#ECFDF3; border:1px solid #ABEFC6; color:#065F46;
    border-radius:10px; padding:11px 14px; font-size:13px; font-weight:700;
  }
  </style></head><body>
    <div>
      <span class="pill dark">04 · 隐私优先 &amp; 离线授权</span>
      <h1>纯本地零后端运行<br>数据永不离开你的浏览器</h1>
      <p>不申请 &lt;all_urls&gt; 广域权限，无服务器追踪、无登录要求。Pro 授权采用 ECDSA P-256 非对称签名，断网也能秒速校验激活。</p>
      <div class="trust-grid">
        <div class="tc"><strong>最小权限原则</strong><span>仅使用 activeTab / scripting / storage / contextMenus / clipboardWrite</span></div>
        <div class="tc"><strong>开源可审计</strong><span>MIT 协议公开源码，GitHub Releases 同步发布安装包</span></div>
        <div class="tc"><strong>无订阅陷阱</strong><span>一次买断永久解锁，重装浏览器粘贴激活码即可恢复</span></div>
        <div class="tc"><strong>本地历史管理</strong><span>最近 20 条剪藏仅存本机，支持一键清空</span></div>
      </div>
    </div>
    <div class="modal-card">
      <span class="pill pro">SnapCard Pro · 永久买断</span>
      <div class="m-title">离线签名校验 · 无需联网登录</div>
      <div class="m-sub">在爱发电或闲鱼获取激活码后，粘贴即可立即解锁全部 Pro 能力</div>
      <div class="btn-row">
        <div class="sb af">爱发电获取激活码</div>
        <div class="sb xy">闲鱼获取激活码</div>
      </div>
      <div class="keybox">SNAP1.eyJ2IjoxLCJwIjoicHJvIiwiaSI6IlNDLTAwMDEtREVNTwifQ.&lt;ECDSA-P256-SHA256-Signature&gt;</div>
      <div class="ok-pill">✓ 签名校验通过 · 已激活 Pro 永久授权</div>
    </div>
  </body></html>`;
}

function main() {
  const browser = findBrowser();
  fs.mkdirSync(TMP_DIR, { recursive: true });
  fs.mkdirSync(ICONS_DIR, { recursive: true });
  fs.mkdirSync(STORE_DIR, { recursive: true });

  // 1. Render master 512x512 icon via headless Edge and resize cleanly to exact PNGs
  const iconHtmlPath = path.join(TMP_DIR, 'icon.html');
  const iconMasterPath = path.join(TMP_DIR, 'icon-512.png');
  fs.writeFileSync(iconHtmlPath, iconHtml(), 'utf8');
  screenshotHtml(browser, iconHtmlPath, iconMasterPath, 512, 512, true);

  for (const size of [16, 32, 48, 128]) {
    const out = path.join(ICONS_DIR, `icon${size}.png`);
    resizePngExact(iconMasterPath, out, size, size);
  }
  resizePngExact(iconMasterPath, path.join(STORE_DIR, 'icon-300x300.png'), 300, 300);

  // 2. Render store promo tiles & screenshots
  const specs = [
    { name: 'tile-440x280.png', w: 440, h: 280, html: tile440Html() },
    { name: 'tile-1400x560.png', w: 1400, h: 560, html: tile1400Html() },
    { name: 'screenshot-1-1280x800.png', w: 1280, h: 800, html: screenshot1Html() },
    { name: 'screenshot-2-1280x800.png', w: 1280, h: 800, html: screenshot2Html() },
    { name: 'screenshot-3-1280x800.png', w: 1280, h: 800, html: screenshot3Html() },
    { name: 'screenshot-4-1280x800.png', w: 1280, h: 800, html: screenshot4Html() },
  ];

  for (const spec of specs) {
    const htmlPath = path.join(TMP_DIR, `${spec.name}.html`);
    const rawOut = path.join(TMP_DIR, `raw-${spec.name}`);
    const finalOut = path.join(STORE_DIR, spec.name);
    fs.writeFileSync(htmlPath, spec.html, 'utf8');
    // Request slightly extra height for headless chrome window frame safety on small windows, then exact crop
    const reqW = Math.max(spec.w, 500);
    const reqH = Math.max(spec.h, 360);
    screenshotHtml(browser, htmlPath, rawOut, reqW, reqH, false);
    const rawSize = readPngSize(rawOut);
    if (rawSize.width === spec.w && rawSize.height === spec.h) {
      fs.copyFileSync(rawOut, finalOut);
    } else {
      cropAndResizePng(rawOut, finalOut, spec.w, spec.h);
    }
  }

  // Verify every single PNG dimension strictly
  const checks = [
    [path.join(ICONS_DIR, 'icon16.png'), 16, 16],
    [path.join(ICONS_DIR, 'icon32.png'), 32, 32],
    [path.join(ICONS_DIR, 'icon48.png'), 48, 48],
    [path.join(ICONS_DIR, 'icon128.png'), 128, 128],
    [path.join(STORE_DIR, 'icon-300x300.png'), 300, 300],
    [path.join(STORE_DIR, 'tile-440x280.png'), 440, 280],
    [path.join(STORE_DIR, 'tile-1400x560.png'), 1400, 560],
    [path.join(STORE_DIR, 'screenshot-1-1280x800.png'), 1280, 800],
    [path.join(STORE_DIR, 'screenshot-2-1280x800.png'), 1280, 800],
    [path.join(STORE_DIR, 'screenshot-3-1280x800.png'), 1280, 800],
    [path.join(STORE_DIR, 'screenshot-4-1280x800.png'), 1280, 800],
  ];

  console.log('Generated and verified assets:');
  for (const [file, expW, expH] of checks) {
    const info = readPngSize(file);
    if (info.width !== expW || info.height !== expH) {
      throw new Error(`Dimension mismatch for ${file}: expected ${expW}x${expH}, got ${info.width}x${info.height}`);
    }
    console.log(`  OK ${path.relative(ROOT, file)} (${info.width}x${info.height}, ${(info.bytes / 1024).toFixed(1)} KB)`);
  }

  fs.rmSync(TMP_DIR, { recursive: true, force: true });
}

main();
