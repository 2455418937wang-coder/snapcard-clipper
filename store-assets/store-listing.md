# Microsoft Edge Add-ons 商店上架资料（复制粘贴即用）

> **上传包路径**：`dist/snapcard-clipper-v1.0.0.zip`  
> **隐私政策 URL**：`https://github.com/2455418937wang-coder/snapcard-clipper/blob/main/PRIVACY.md`  
> **官网 / 开源仓库**：`https://github.com/2455418937wang-coder/snapcard-clipper`  
> **分类建议**：Productivity（效率工具）  
> **定价策略**：Free（免费安装，可选 Pro 永久买断激活码）

---

## 一、视觉素材清单（`store-assets/`）

| Partner Center 槽位 | 规格要求 | 本地文件 |
| --- | --- | --- |
| 扩展徽标 (Logo, 必填) | 300×300 PNG | `store-assets/icon-300x300.png` |
| 小型宣传磁贴 (Small Promo Tile) | 440×280 PNG | `store-assets/tile-440x280.png` |
| 大型宣传磁贴 (Large Promo Tile) | 1400×560 PNG | `store-assets/tile-1400x560.png` |
| 截图 1（金句卡片） | 1280×800 PNG | `store-assets/screenshot-1-1280x800.png` |
| 截图 2（Markdown 剪藏） | 1280×800 PNG | `store-assets/screenshot-2-1280x800.png` |
| 截图 3（Pro 高定主题 & 批量 ZIP） | 1280×800 PNG | `store-assets/screenshot-3-1280x800.png` |
| 截图 4（纯本地隐私 & 离线授权） | 1280×800 PNG | `store-assets/screenshot-4-1280x800.png` |

---

## 二、中文商店文案（zh-CN）

**简短摘要（Short description）**
> 网页划词/整页一键转高清知识金句图（小红书/X）与干净 Markdown（Obsidian/Notion）。纯本地零后端运行。

**详细描述（Description）**
> SnapCard Clipper 是一款专为知识工作者、自媒体创作者和深度学习者打造的纯本地浏览器剪藏与制卡扩展。
>
> 【核心免费功能】
> • 一键生成高清知识金句卡片 PNG：划词即出图，内置中文避头尾智能换行、黑体/宋体/等宽字体与 **加粗高亮**。
> • 适配主流平台比例：3:4 小红书（1080×1440）、16:9 X/Twitter（1200×675）、1:1 方形（1080×1080）。
> • 4 款免费高质感主题：纸感社论、暗夜极客、小红书白、X 推文卡。
> • 干净 Markdown 剪藏：智能净化导航、广告、脚本与 utm_*/fbclid/spm 追踪参数，一键输出标准 Markdown、Obsidian（YAML Frontmatter + [!quote] Callout）与 Notion 格式。
> • 右键快捷菜单与快捷键：Alt+Shift+S 打开面板，Alt+Shift+C 快速打开完整工作台。
> • 纯本地历史记录：最近 20 条仅存本机，可一键重载或清空。
>
> 【Pro 永久买断版（可选，离线激活）】
> • 解锁 6 款高定杂志主题：日落极光、青瓷水墨、赛博霓虹、复古牛皮、海盐玻璃、黑金杂志。
> • 长文智能拆分多张系列卡片，一键打包下载单个 .zip。
> • 解锁 9:16 竖屏比例与完全去角标水印。
> • 购买渠道：爱发电 / 闲鱼，一次买断永久解锁，采用 ECDSA P-256 离线签名验证，无需联网登录。
>
> 【隐私承诺】
> • 零后端、零分析统计、零数据上传。
> • 仅申请 activeTab / scripting / storage / contextMenus / clipboardWrite 最小权限，不请求 <all_urls> 广域权限。

**搜索关键词（Search terms，最多 7 个）**
`金句卡片`, `Markdown 剪藏`, `Obsidian`, `Notion`, `小红书配图`, `Web Clipper`, `Quote Card`

---

## 三、英文商店文案（en）

**Short description**
> Turn web highlights & articles into crisp quote card PNGs and clean Markdown for Obsidian & Notion. 100% local, zero backend.

**Description**
> SnapCard Clipper turns any web highlight or article into high-DPI social quote cards and clean Markdown — 100% locally inside your browser with zero backend servers or tracking.
>
> Free Features:
> - Crisp Quote Card PNG export (3:4, 16:9, 1:1) with CJK-aware line wrapping and **bold highlights**.
> - 4 curated free themes: Editorial Paper, Obsidian Dark, Xiaohongshu Minimal, X Tweet Card.
> - Clean AST-based Markdown Clipper for Standard GFM, Obsidian (YAML Frontmatter + Callout), and Notion.
> - Automatic removal of utm_*, fbclid, spm tracking query parameters.
> - Right-click context menus & shortcuts (Alt+Shift+S, Alt+Shift+C).
> - Local history of your last 20 clips (clear anytime).
>
> Optional Pro (One-Time Buyout, Offline ECDSA License Key):
> - 6 luxury editorial themes (Sunset Aurora, Jade Ink, Cyber Neon, Vintage Kraft, Glass Ocean, Bento Gold).
> - Long-form batch card splitting & one-click .zip deck export.
> - 9:16 vertical ratio & watermark removal.
>
> Privacy First: Minimal permissions only (activeTab, scripting, storage, contextMenus, clipboardWrite). No <all_urls>, no telemetry, no login.

**Search terms**
`quote card`, `markdown clipper`, `obsidian`, `notion`, `web clipper`, `highlight`, `screenshot`

---

## 四、给微软审核员的测试备注（Notes for certification）

> SnapCard Clipper runs 100% locally with zero external API calls or backend servers. To test:
> 1. Open any article webpage, optionally select text, and click the SnapCard toolbar icon (or right-click selection -> "Create quote card with SnapCard").
> 2. Free features (4 themes, 3 aspect ratios, PNG copy/download, Standard/Obsidian/Notion Markdown clipping, local history) work immediately with no login or payment required.
> 3. Optional Pro themes and batch ZIP export are unlocked offline via ECDSA P-256 signed License Keys.
