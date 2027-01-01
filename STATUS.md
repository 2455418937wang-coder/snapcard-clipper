# SnapCard Clipper — 交付与上架状态（STATUS）

> 更新时间：2027-01-01  
> 专属工作区：`d:\gemini\ventures\chrome-extension-studio\`  
> 隔离状态：未修改 `d:\gemini\` 根目录或 `src/`、`launch-kit/` 下任何 MoCard 文件  
> 前置投入：**¥0 / $0**（瞄准免费的 Microsoft Edge Add-ons 商店 + GitHub Releases + 爱发电 / 闲鱼买断）

---

## 一、核心交付链接

| 项目 | 链接 / 路径 |
| --- | --- |
| GitHub 公开仓库 | https://github.com/2455418937wang-coder/snapcard-clipper |
| Release v1.0.0 页面 | https://github.com/2455418937wang-coder/snapcard-clipper/releases/tag/v1.0.0 |
| Release `.zip` 直链 | https://github.com/2455418937wang-coder/snapcard-clipper/releases/download/v1.0.0/snapcard-clipper-v1.0.0.zip |
| 隐私政策 URL（商店提交必填） | https://github.com/2455418937wang-coder/snapcard-clipper/blob/main/PRIVACY.md |
| 爱发电买断链接（已内置） | https://ifdian.net/item/b330d68c04ca11f2833e525400c8052f |
| 闲鱼买断链接（已内置） | https://www.goofish.com/item?id=1110698019365 |
| 本地商店提交包 | `d:\gemini\ventures\chrome-extension-studio\dist\snapcard-clipper-v1.0.0.zip` |
| SHA-256 校验值 | `308dda56c9fcd2b3c5c8c2e71bc28d24e8e131bbeb30fe887ba473d7daa33c97` |
| 包体积 / 条目数 | `178,777 bytes`（`174.6 KB`），`24` 个文件 |

---

## 二、功能与架构摘要

1. **Manifest V3 纯本地零后端运行**
   - 最小权限集：`activeTab`、`scripting`、`storage`、`contextMenus`、`clipboardWrite`（不申请 `<all_urls>` 广域权限）。
   - **金句卡片生成**：划词/粘贴文字即渲染高清 PNG；内置 CJK 避头尾换行、`黑体 / 宋体 / 等宽` 字体与 `**加粗高亮**`。
   - **比例与主题**：4 款免费主题（纸感社论、暗夜极客、小红书白、X 推文卡）+ 3 种免费比例（3:4、16:9、1:1）；6 款 Pro 高定主题（日落极光、青瓷水墨、赛博霓虹、复古牛皮、海盐玻璃、黑金杂志）+ 9:16 竖屏比例 + 去角标水印。
   - **干净 Markdown 剪藏**：AST 级净化解析器（剔除导航/广告/脚本及 `utm_*`/`fbclid`/`spm` 等追踪参数），支持 **标准 GFM Markdown**、**Obsidian（YAML Frontmatter + `[!quote]` Callout）**、**Notion 格式**。
   - **完整工作台（Studio）**：右键菜单 / 快捷键 `Alt+Shift+C` 启动大屏编辑，Pro 支持长文智能拆分分页（`1 / N`）与一键打包导出单个 `.zip`。
2. **离线 License Key 校验（ECDSA P-256 + SHA-256）**
   - 源码仅内置公钥（`extension/lib/public-key.js`），私钥保存在 `.gitignore` 排除的本地 `scripts/keys/private.jwk`，未进入 Git 历史与 `.zip` 包。
   - 激活码格式：`SNAP1.<payloadB64Url>.<rawP1363Sig64B64Url>`（144 字符），断网即可验证防伪造。
   - **已预生成首批 50 个正式 Pro 激活码**（仅存于本机 `scripts/keys/batches/`，已全部通过扩展内置公钥校验，可直接粘贴到爱发电 / 闲鱼自动发货）。

---

## 三、自动化测试与验证结果

| 验证项 | 命令 / 方法 | 结果 |
| --- | --- | --- |
| 单元测试与安全性扫描 | `npm test`（`node --test tests/*.test.mjs`） | **21 / 21 通过**（`0` 失败，`116.3ms`） |
| JS 语法检查 | `node --check`（全部 13 个扩展 JS 文件） | **13 / 13 通过** |
| 构建打包 | `npm run build` | 生成 `snapcard-clipper-v1.0.0.zip`（24 文件，174.6 KB） |
| ZIP 结构与 CRC-32 校验 | `npm run verify` + .NET `System.IO.Compression.ZipFile` 双重校验 | **全部通过**（`manifest.json` 在根目录、全前斜杠 `/`、无私钥/敏感文件） |
| 首批 50 个激活码实测校验 | 使用 `extension/lib/license.js` 公钥校验本地批次文件 | **50 / 50 通过** |
| 无头 Edge 运行时 UI 冒烟 | 启动本地临时 HTTP 服务，截图检查 `popup.html` 与 `studio.html` 实际 Canvas 渲染 | **通过**（已依据实测截图优化字号比例与顶部引用符号间距） |

---

## 四、商店素材路径清单（`store-assets/` & `extension/icons/`）

### Microsoft Edge Add-ons 商店素材
- `d:\gemini\ventures\chrome-extension-studio\store-assets\icon-300x300.png`（300×300，85.8 KB）— **必填徽标**
- `d:\gemini\ventures\chrome-extension-studio\store-assets\tile-440x280.png`（440×280，130.1 KB）— 小型宣传磁贴
- `d:\gemini\ventures\chrome-extension-studio\store-assets\tile-1400x560.png`（1400×560，582.4 KB）— 大型宣传磁贴
- `d:\gemini\ventures\chrome-extension-studio\store-assets\screenshot-1-1280x800.png`（1280×800，344.5 KB）— 截图 1：金句卡片
- `d:\gemini\ventures\chrome-extension-studio\store-assets\screenshot-2-1280x800.png`（1280×800，278.1 KB）— 截图 2：Markdown / Obsidian / Notion 剪藏
- `d:\gemini\ventures\chrome-extension-studio\store-assets\screenshot-3-1280x800.png`（1280×800，379.3 KB）— 截图 3：Pro 高定主题 & 批量 ZIP 导出
- `d:\gemini\ventures\chrome-extension-studio\store-assets\screenshot-4-1280x800.png`（1280×800，261.1 KB）— 截图 4：纯本地隐私 & 离线授权
- `d:\gemini\ventures\chrome-extension-studio\store-assets\store-listing.md` — 中英文商店文案、关键词、审核员测试备注（复制即用）

### 扩展多尺寸图标
- `d:\gemini\ventures\chrome-extension-studio\extension\icons\icon16.png`（16×16）
- `d:\gemini\ventures\chrome-extension-studio\extension\icons\icon32.png`（32×32）
- `d:\gemini\ventures\chrome-extension-studio\extension\icons\icon48.png`（48×48）
- `d:\gemini\ventures\chrome-extension-studio\extension\icons\icon128.png`（128×128）

---

## 五、等待用户人工介入（提交 Microsoft Edge Add-ons 审核）

所有开发、测试、打包、宣传图、GitHub 公开仓库与 `v1.0.0` Release 已全部就绪，目前唯一需要用户人工完成的步骤：

1. **免费注册 / 登录 Microsoft Edge Partner Center**：https://partner.microsoft.com/dashboard/microsoftedge/overview（Microsoft 开发者账号免费，无需支付 Chrome Web Store 的 $5）。
2. **创建新扩展并上传安装包**：上传 `d:\gemini\ventures\chrome-extension-studio\dist\snapcard-clipper-v1.0.0.zip`。
3. **填写商店资料与上传视觉素材**：直接复制 `store-assets/store-listing.md` 中的中英文摘要、详细描述、关键词和审核员测试备注，上传 `icon-300x300.png`、`tile-440x280.png`、`tile-1400x560.png` 与 4 张 `1280×800` 截图。
4. **填写隐私政策 URL**：`https://github.com/2455418937wang-coder/snapcard-clipper/blob/main/PRIVACY.md`。
5. **配置自动发货库存（可选立即可做）**：打开本机 `d:\gemini\ventures\chrome-extension-studio\scripts\keys\batches\` 下的 txt 文件（50 个预生成的正式 Pro 激活码，切勿上传公开仓库），填入爱发电 / 闲鱼商品的自动发货卡密列表；如需备份签发私钥，请离线妥善保存 `scripts\keys\private.jwk`。
6. **提交审核**：点击 Publish 提交 Microsoft Edge Add-ons 审核。
