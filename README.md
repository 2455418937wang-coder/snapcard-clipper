# SnapCard Clipper

**网页一键摘录转高清知识金句图 & 干净 Markdown 剪藏（Manifest V3 · 纯本地零后端）**

Turn web highlights and full articles into crisp social quote card PNGs (Xiaohongshu 3:4, X/Twitter 16:9, Square 1:1, Vertical 9:16) and clean Markdown for **Obsidian**, **Notion**, and standard GFM workflows — running **100% locally** inside Microsoft Edge and Chromium browsers.

---

## 核心特性 / Features

### 免费版（永久免费，无广告无登录）
- **高清知识金句卡片 PNG**：划词或粘贴任意文字，一键渲染 2x 高清卡片；内置 CJK 中文避头尾智能换行、`黑体 / 宋体 / 等宽` 字体与 `**加粗高亮**`。
- **4 款精选日常主题**：纸感社论、暗夜极客、小红书白、X 推文卡。
- **3 种常用社交比例**：`3:4 小红书 (1080×1440)`、`16:9 X/推文 (1200×675)`、`1:1 方形 (1080×1080)`。
- **干净 Markdown 剪藏**：AST 级净化解析，自动剔除导航/广告/脚本及 `utm_*`/`fbclid`/`spm` 等追踪参数，支持：
  - **标准 GFM Markdown**
  - **Obsidian 格式**（YAML Frontmatter + `[!quote]` / `[!info]` Callout）
  - **Notion 格式**（粘贴即识别的标题与引用块）
- **右键快捷菜单 & 快捷键**：`Alt+Shift+S` 打开剪藏面板，`Alt+Shift+C` 直接在工作台打开划词。
- **纯本地历史记录**：最近 20 条仅存本机 `chrome.storage.local`，支持一键载入与清空。

### Pro 永久买断版（离线签名激活 · 零订阅）
- **6 款杂志级高定卡片主题**：日落极光、青瓷水墨、赛博霓虹、复古牛皮、海盐玻璃、黑金杂志。
- **长文批量拆分导出 ZIP**：在完整工作台智能按段落/句子拆分分页（`1 / N`），一键打包下载全部 PNG 为单个 `.zip` 文件。
- **9:16 竖屏海报比例 & 完全去角标水印**。
- **获取 Pro 激活码**：
  - 爱发电：[https://ifdian.net/item/b330d68c04ca11f2833e525400c8052f](https://ifdian.net/item/b330d68c04ca11f2833e525400c8052f)
  - 闲鱼：[https://www.goofish.com/item?id=1110698019365](https://www.goofish.com/item?id=1110698019365)

---

## 安装方式 / Install

1. **Microsoft Edge Add-ons 商店**（审核提交后直达）。
2. **GitHub Releases 离线安装**：
   - 前往 [Releases](https://github.com/2455418937wang-coder/snapcard-clipper/releases) 下载 `snapcard-clipper-v1.0.0.zip` 并解压。
   - 打开 `edge://extensions`（或 `chrome://extensions`），开启**开发人员模式**。
   - 点击**加载解压缩的扩展**，选择包含 `manifest.json` 的解压目录即可。

---

## 隐私与安全 / Privacy & Security

- **零后端、零追踪、零数据上传**：详见 [PRIVACY.md](./PRIVACY.md)。
- **最小权限声明**：仅使用 `activeTab`、`scripting`、`storage`、`contextMenus`、`clipboardWrite`，不申请 `<all_urls>` 广域权限。
- **ECDSA P-256 离线签名校验**：扩展源码仅内置公钥（`extension/lib/public-key.js`），私钥永远不进入代码仓库；激活过程无需联网。

---

## 本地开发与构建 / Development

要求 Node.js `>= 20`。

```bash
# 运行全部自动化测试
npm test

# 构建商店可提交的扩展 .zip（输出至 dist/snapcard-clipper-v1.0.0.zip）
npm run build

# 校验 ZIP 结构、CRC-32、前斜杠路径与敏感文件检查
npm run verify

# 完整发布前检查
npm run release:check

# 重新生成图标与 Edge 商店宣传素材（需要本机安装 Edge 或 Chrome）
npm run assets
```

### 维护者：签发离线 Pro 激活码

私钥保存在 `.gitignore` 排除的 `scripts/keys/private.jwk`，请务必妥善离线备份：

```bash
# 仅首次初始化密钥对（会更新 extension/lib/public-key.js）
npm run keygen:init

# 批量生成 50 个激活码至 scripts/keys/batches/（可用于爱发电/闲鱼自动发货）
node scripts/keygen.mjs mint --count 50 --prefix SC
```

---

## 目录结构

```text
extension/        # 可直接加载的 Manifest V3 扩展源码
scripts/          # 密钥签发、ZIP 构建校验、商店素材渲染脚本
store-assets/     # Microsoft Edge Add-ons 商店图标、推广图与截图
tests/            # Node.js 内置 node:test 自动化测试套件
dist/             # 构建产物（Git 忽略，上传至 GitHub Releases）
```

## License

MIT License — see [LICENSE](./LICENSE).
