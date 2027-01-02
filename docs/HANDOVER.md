# A5 页面完整性与交互 · 2027-01-02

基线 PR #3 远程 d67c416，本地等效工作树 545f092，分支 feat/editor-usability。CR-008 已实施，根路径与子路径专项各 12 组、产品 93/93、单测与两时区各 229/229、直接选图 6/6、输入定位 4 组通过。已部署私密测试站，等待产品负责人实际验收，不合并 main。见 [A5 证据](test-results/a5-20270102/README.md)。保持照片仅在内存，刷新/关闭清空；未验证真实 iOS/Android 和线上私密登录后的交互。

# CR-007 直接选图补充

基于 PR #3 的 46c4c91，沿用 feat/editor-usability。使用说明顶部和底部、隐私页均支持一次点击直接选图。node tests/e2e/photo-entry.mjs 中文模拟触屏和英文桌面共 6 组通过。手机真机与 Safari 尚未确认。

# 编辑器交互 · CR-007

基于 main 645e568，feat/editor-usability，已实施，待评审。npm test 229/229，npm run test:e2e（含构建）93/93，node tests/geo/e2e/product.mjs 30/30，node tests/e2e/editor-inputs.mjs 中英文通过，另测 320 和 1280 宽。模拟定位，未测手机真机、Safari 或线上权限。原有大块警告保留。

# A4 视觉优化 · 2027-01-01（北京时间）

第二轮基于 3879f45，渲染 6291c97 已同步，沿用 PR #1。见[第二轮复验](test-results/a4-20270101/README.md)。后续复核复杂背景和手机真机。以下为第一轮交接。

- 分支 `feat/a4-template-polish` 基于 `handoff/a3-20261205` 的 7ffc23b。登记 f17828b 和渲染源 6073ae5 已同步 GitHub。本次提交包含缩略图、测试证据和文档，完整同步状态以远程分支及 PR 为准。
- [CR-006](changes/CR-006-A4-Visual.md) 为 IMPLEMENTED，已复核 PRD §8。单测及两时区各 228/228，Canvas 327/327、字体 105/105、布局 400、配色 96、JPEG 48。产品 93/93、模板 29/29、地理 30/30，缩略图根路径与子路径各 45/45，子路径字体 4/4。
- [复现命令、范围与双语样张](test-results/a4-20270101/README.md)。后续先复核视觉与 A3 独立检查结果，另做 A5 真实样本、真机和高清压力验收。未合并或部署。构建仍有大块警告。

# A3 历史交接

## 当前状态

- A3 核心功能开发已完成。
- A3 基准提交：49cd98cab03effe6f4c1af303a856e1e41141a5a
- A0、A1、SEC-01、SEC-02、A2.1、VIS-05、D5、D6 均已实施并提交。
- CR-005 保持 IMPLEMENTED，尚未最终验收。
- Trae 和 Codex 因额度限制暂停开发。
- 完整项目及历史证据已备份。

## 最新有效测试记录

- 单元测试：224/224
- 产品 E2E：93/93
- 模板 E2E：29/29
- 地理 E2E：30/30（D5 基线）
- 字体专项：105/105
- D6 根路径及子路径专项：各45/45
- TypeScript、构建、文档校验通过。
- GitHub Actions Node 24 在线验证尚未完成。

## 下一阶段任务

1. 核查字体准备与实际绘制角色一致性。
2. 核查生僻字、Emoji、特殊字符的字体回退。
3. A4：八种模板视觉精修及完整布局、配色验收。
4. A5：真实照片人工视觉验收。
5. 真机、高清批量、性能、隐私及授权专项。
6. HEIC WASM 与公开演示照片授权复核。
7. 在线 CI、测试站更新及正式部署验证。

## 接手要求

先阅读 AGENTS.md、CONTEXT.md、PRD、TASKS、
ROADMAP、ARCHITECTURE、CR-005 及以下历史交接记录。

不要重复开发已完成功能。
不要擅自扩大需求、升级依赖或删除历史证据。
未经批准不要正式部署。

---

# 以下为历史交接记录

# 当前交接

## 2026-12-05 A3 D5 收尾与 D6 缩略图（当前状态）

- A3 D6 收尾后本地提交：待填写本轮提交 SHA；本轮没有推送或部署。剩余历史工作区文件已逐类检查，未删除。

- 当前分支 `main`。D5 按批次要求完成三组本地提交：`868fe84`（字体系统）、`341a99c`（字体测试证据）、`e448bc4`（Instant note 字体准备映射）。提交后未推送或部署。D5 已实施、阶段性自动化验收通过；字体风格人工确认、Safari/iPhone/Android 真机仍待验。
- A3 补正 D5 网络响应异步统计，按响应 body 与浏览器 transferSize 分别报告，原始 D5 JSON 保留；明确记录静态字重的最近匹配，并验证 Instant/Diary 中文字体覆盖和失败后重载恢复。报告 `docs/test-results/a3-font-audit-20261205-final-instant-note/font-e2e-results.json`，字体资源及完整许可证清单在 `docs/test-results/d5-font-system-20261205-final/`、`public/fonts/`。
- D6 在工作区实现，尚未提交。模板按钮使用正式 `renderStampedPhoto()`、`resolveStampContent()` 和 D5 `prepareTemplateFonts()` 生成的 16 张静态 JPEG，英文 54,210 B、中文 54,144 B；合计 108,354 B。manifest 记载模板、语言、样例字段、尺寸、SHA-256、渲染提交、Chrome/Node 版本。固定图片不随用户照片、颜色或设置改变，实际效果继续看实时预览。
- Node v24.14.1 / Windows / Chrome 158.0.8127.88：typecheck/build 通过；单测 224/224；模板 E2E 29/29；产品 E2E 93/93；D6 根路径 45/45、GitHub Pages `/MemoryStamp-Trae/` 子路径 45/45；此前 D5 字体 Canvas 105/105、Geo E2E 30/30。生成及自动化证据位于 `docs/test-results/d6-template-thumbnails-20261205/`。大 chunk 约 2.04 MB 警告仍存在。
- 实际产品中英文桌面/390px 移动截图、八模板中英总览、Instant/Gallery/Diary 六张 3000×4000 正式渲染 JPEG 和底栏对照图均位于上述 D6 证据目录；截图取自真实编辑器，渲染样本采用合成图。缩略图未触发额外字体请求，浏览器未请求第三方资源。
- 尚未完成：A4 视觉精修、400 组布局及全配色验收、A5 真实照片人工审查、TM-003 完整 48 样本、真机、48MP/50MB/高清批量、性能预算与大型 chunk 质量专项、在线 CI、正式部署。CR-005 继续 IMPLEMENTED，不标 VERIFIED/RELEASED。下一步等待独立审查；本轮不推送、不部署。

## 2026-12-05 A2.2 D5 字体系统（已实施，待独立审查）

- 当前分支 `main`；VIS-05 已本地提交 `b8c33bf716190c0ae0b08f5d625eeebf02075016`。A2.2 D5 的代码、测试、字体与记录保持未提交；没有推送或部署。
- D5 采用 Lato、Noto Serif、Comic Neue、Noto Sans SC、Noto Serif SC，均 SIL OFL 1.1，完整许可随字体目录保存。223 个 WOFF2、11,641,704 字节；来源版本、URL、字重/字形、字节和 SHA-256 见 `docs/test-results/d5-font-system-20261205-final/font-assets-manifest.json`。全部字体在仓库自托管、CJK unicode-range 懒加载；Retro 不请求普通字体。
- `fontLoader.ts` 在预览和正式导出前准备本次模板/字段需要的字体；Canvas 字体测量与绘制等待同一份加载结果。预览异步任务可取消，导出使用设置快照并复用缓存；失败产生明确错误，不静默使用未加载回退字体。CSS 和字形请求同源；root 与 `/MemoryStamp-Trae/` 子路径都已在本机 Chrome 实测。
- 当前实测：Node v24.14.1、Windows、系统 Chrome 158.0.8127.88；单测 224/224、修正字体真实 Canvas 105/105、产品 E2E 93/93、地理 E2E 30/30、模板 E2E 29/29、typecheck/build/docs:check PASS；GitHub Pages 子路径字体 E2E PASS。修正网络统计、实际字重和 Instant 短句字体证据见 `docs/test-results/a3-font-audit-20261205-final-instant-note/font-e2e-results.json`；原始 D5 结果保留不覆盖。视觉样本目录含 16 张正常双语图、fallback 前后对照、Instant/Diary/Gallery 高清图、混合/长文本及 HTML 画廊，均为合成照片。
- 尚待人工视觉确认字体风格；Safari、iPhone、Android、CI、真实部署未测。中文 SC 分片以系统字体栈覆盖未分片字形；Instant 中文使用 Noto Sans SC 回退。D5 总字体构建资源约 11.64 MB，首次实际下载按字形分片；仓库无现成 web-font 预算，暂不调整预算。D6 模板缩略图未实施。CR-005 仍为 IMPLEMENTED；A2.2 等待独立审查后再决定是否提交。
- VIS-05 已于前一批次提交 `b8c33bf`；A4 后续视觉精修包含 Retro 字号/边距/复杂背景辨识度。SEC-01/02、A2.1 的历史交接记录见下文，保留其当时状态。

## 2026-12-05 A2.1 正式渲染回归（未提交）

- SEC-02 已本地提交：`29d3cc2 chore(security): 安全升级开发工具链并迁移 Node 24`。工作分支 `main`，未推送。
- A2.1 候选补丁基于 A1 8192882 的实现经审阅后适配 SEC-02 当前代码：`git apply --check` 通过并成功应用。修改涉及 `layout.ts`、`renderStamp.ts`、`templates.ts`、布局测试、新增 Canvas 专项脚本及 G032 Signature ROI。A2.1 所有修改保持未提交，等待独立审查/人工视觉确认。
- VIS-01–04 当前正式项目实际渲染验证：字体合法 CSS size 和测量/绘制一致、方向矩阵和 photoRect 位移、独立文字留白、Signature 双栏对齐及装饰区域均通过 267/267 浏览器真实 Canvas 检查。系统 Chrome 158.0.8127.88、Node v24.14.1、Windows。
- 回归：类型检查通过；单测 32 文件 214/214；生产构建成功（2,043.93 kB chunk 提示仍存在）；产品 E2E 92/92；地理 E2E 30/30；模板 E2E 26/26。CI 未在线运行，未推送、未部署。
- 正式样本（当前生产渲染模块、合成测试照片）目录：`docs/test-results/a21-formal-20261205-final/`，含 64 张八模板 × 英中 × 横竖 × 常规/长文本 JPEG、`comparison-en-zh-templates.jpg` 和 `index.html`。仅作视觉样本，人工审核待完成；产品导出隐私由产品/地理 E2E 覆盖。
- VIS-05 已于后续批次修复，见下方“VIS-05 Retro 日期完整性修复”；本段保留 A2.1 初始记录。
- A2.1 已分组本地提交 `c1c018d` 与 `4f4533d`。核心渲染与自动化阶段性验收完成，但 CR-005 最终视觉验收仍待人工确认；D5 字体系统、D6 模板缩略图未实施。性能大 chunk / cities1000 budget 仍属后续质量专项。

## 2026-12-05 VIS-05 Retro 日期完整性修复（已提交，功能验收通过）

- 根因：`resolveStampContent()` 只把按用户输出语言/日期格式格式化后的 `text` 传入 date group；`layoutRetro()` 使用该文本，而 `drawRetroDate()` 只绘制已有数字和点阵字符。英文 `June 18, 2026` 的字母被过滤，留下 `18 2026`。
- 修复：date group 新增 `calendarDate`，直接携带 `StampSource.effectiveDate` 本地日历日；Retro 校验后按 `YYYY.MM.DD` 输出年、月、日。CR-005/PRD 没规定具体 Retro 日期字符串，V0.3 文件未随仓库或候选 ZIP 提供，因此按授权采用候选格式。没有解析本地化字符串或进行日期时区转换。
- Retro 仍只接收 date 字段；没有可信日期、日期无效或日期显示关闭（包括仅开启时间）时不绘制日期。默认颜色、5×7 点阵、右下位置、原图尺寸保持。
- 验收：typecheck PASS；单测 32 文件 / 218 PASS；上海与洛杉矶时区各 218/218；真实 Canvas 327/327；生产 build PASS（2,043.93 kB chunk 警告）；模板产品 E2E 27/27。预览/导出实际 JPEG 的日期区域平均 RGB 差异 1.63，均为 1200×1600。
- 中英文横竖版样本及 JSON：`docs/test-results/vis-05-retro-20261205/`。源码与测试已提交 `b8c33bf`；样本证据仍在工作区。四张日期 JPEG 已由用户人工复核通过。
- 后续视觉精修已登记但未实施：Diary 左侧装饰线与文字安全边距；Gallery 辅助文字可读性；Instant 中英文手写字体质感；Retro 点阵文字对比度；正式字体加载后的其他模板微调。D5/D6 仍未开始。
- A4 另登记 Retro 当前点阵字号、边距及复杂照片背景下的辨识度人工复核；本轮不改变点阵设计。

## 2026-12-05 SEC-02 工具链安全升级（已本地提交，未推送）

- SEC-01 已本地提交：`98cd67c fix(deps): 升级fflate并修复生产依赖安全问题`，未推送。
- SEC-02 依赖精确版本：Vite 6.4.6、PostCSS 8.5.34、Playwright 1.55.1、Vitest 4.1.12；fflate 0.8.3 保持不变。传递依赖 `@vitest/mocker` 4.1.12、esbuild 0.25.12；`npm ls postcss` 显示各路径统一到 8.5.34。`npm ls` 无 peer 冲突。
- CI workflow 与 `.nvmrc` 改为 Node 24；本机 Node 24.14.1。GitHub Actions 本轮没有实际运行，不标记 CI 通过。
- 验证：`npm ci` 成功（192 包）；typecheck/build 通过；单测 211/211；双时区各 211/211；产品 E2E 92/92、地理 E2E 30/30、模板 E2E 26/26；根路径及 `VITE_BASE_PATH=MemoryStamp-Trae` 子路径构建通过。Vitest 4 配置无需更改；线程池、隔离、mock/spy、Canvas 与 Geo 用例全量通过。
- 升级后审计 JSON：`docs/test-results/npm-audit-sec02-post-20261205.json` 与 `npm-audit-production-sec02-post-20261205.json`；全量与生产均 0 已知漏洞。npm audit 命令因无漏洞均退出 0。
- SEC-02 已提交 `29d3cc2`；本地构建日志和 E2E 截图/测试结果由运行测试产生。后续 A2.1 已实施 VIS-01–04；D5、D6 未实施；CR-005 保持 IMPLEMENTED。
- 仅完成本地测试与构建，未运行 GitHub Actions、未推送、未部署。

## 2026-12-05 SEC-01 fflate 生产依赖修复

- 基线：A1 本地提交 `8192882`；本轮仅升级 `fflate` 精确版本 `0.8.2 → 0.8.3`，公告 GHSA-px8p-9vwx-vf98 修复范围为 `<0.8.3`。package-lock 只变更该包版本、tarball、integrity 和根声明。
- `npm ci` 成功；typecheck 通过；单测 32 文件 211/211；ZIP/批量/EXIF 专项 15/15；构建通过；产品 E2E 92/92（100 张、4 ZIP ×25，逐 ZIP 回读，GPS 移除）。
- 审计原始文件：`docs/test-results/npm-audit-sec01-post-20261205.json`（完整依赖 7 项：2 Moderate、3 High、2 Critical）；`docs/test-results/npm-audit-production-sec01-post-20261205.json`（0 项）。升级前 2026-12-05 审计保留原文件，不覆盖。
- 开发依赖未升级；完整审计仍涉及 Playwright、PostCSS、Vite/esbuild、Vitest/@vitest/mocker/tinypool，后续依赖安全专项待批准。
- Node 本机 v24.14.1；CI 当前 Node 20，本轮未改 CI 或验证 Node 20。开发/预览服务器 E2E 绑定 localhost；package 脚本默认 host 配置未在本轮修改。
- 本地未提交，未推送、未部署；生产依赖审计目标达成。当前仍需文档校验与独立审查。

## A1 状态校正与视觉待办

- A1 的 G032 开/关 JPEG 对照已经完成人工复核，原“待提交/导出对照未完成”描述作废；A1 的三个本地提交见 Git 历史，未推送。
- G032 App.tsx 改动在 `buildStampNotices` 通知构造链路，修正传给通知构造的地点可用状态；不得描述为正式水印内容渲染根因。
- VIS-01–04 登记于 A2.1：检查 `renderStamp.ts` 的合法 CSS 字号、照片变换矩阵的位置偏移、Signature 外框边距与文字内边距耦合、主辅文字垂直对齐/分栏。后续顺序：依赖安全专项 → A2.1 视觉核查 → D5 字体 → D6 缩略图。

## 2026-12-05 CR-005-A1 收尾状态

- 基线提交：`6773ec92eb01fabf16852676e1ec0b41d1f53a5e`；当前改动未提交、未推送、未部署。
- A1 修复：`src/app/App.tsx` 预览地点解析改用 `settings.showLocation`；模板 E2E 支持 `E2E_BROWSER_CHANNEL`，默认 Chromium。
- 验证记录：类型检查通过；全量单测 32 文件 211/211；D1–D4 专项 27/27；模板 E2E Chrome 26/26；产品 E2E Chrome 92/92；地理 E2E 27/27；`npm run test:tz` 上海、洛杉矶各 211/211。以上为本地记录，不代表发布。
- G032：地理 E2E 30/30。预览 Signature 地点区域关闭 480 / 开启 541 / 再关闭 480；正式产品导出 JPEG 区域关闭 480、开启 543。证据 `docs/test-results/g032/geo-location-off.jpg` 与 `geo-location-on.jpg`，检查同时断言接受的 Kyoto 标签、产品导出路径及日期/方向/时区/GPS 元数据。G032 导出专项完成。
- 安全审计原始 JSON：`docs/test-results/npm-audit-20261205.json`、`docs/test-results/npm-audit-production-20261205.json`；完整依赖 8 项（2 Critical/3 High/3 Moderate），生产范围 1 Moderate。未升级依赖。
- A0 部分日志、基准 JSON 与截图在 A1 重跑前无独立备份，已覆盖且不可恢复；保留当前 A1 文件，不伪造历史快照。
- 未完成：大构建块模块归属、cities1000 预算阈值、Node 20 CI 对照；D5、D6、真机与其他人工验收。CR-005 保持 IMPLEMENTED；A1 待最终审查及提交。
- 下一步优先：独立审查 A1 改动与证据；经批准后再提交，不推送或部署。
- 人工复核 G032 导出图另登记 Signature 视觉还原事项：日期/地点字号偏小、日期靠左过近、两列垂直对齐不齐、底栏空间利用率偏低；D5/A4 阶段核对字号比例、Canvas 缩放和坐标，本轮不修复。
- A1 专项功能验收已完成（含 G032 导出 JPEG 人工复核）；安全依赖修复仍待单独批准。后续先执行依赖安全专项，再推进 D5、D6。A1 待最终提交审查；CR-005 仍为 IMPLEMENTED。

## 2026-12-04 CR-005 D1-D4 语义修复（最新）

- 用户 2026-12-03 正式批准 CR-005；本轮只修复 Milestone / Postcard / Retro 的结构化字段与语义偏差，不扩展到字体自托管或真实缩略图。
- 基线：`2a98575`。此前实施提交 `dff3ba4`、`149210a` 均已推送，Pages run `47060593513` 成功；本轮修复的实际提交与部署 run 在交付报告中记录，不在提交内预写自身 SHA。
- `StampTextGroup.field` 已覆盖 date / time / age / location / nickname / note / coordinates；`filterGroupsForTemplate()` 同时接入预览与批量导出。Milestone 仅 age 使用大数字，Postcard 仅 location 使用大标题，Retro 仅保留纯日期，time-only / 无日期不叠印；en / zh 均补充其他字段不显示说明。
- 关键修复还包括显式配置 Milestone number / unit / secondary 与 Postcard title / secondary 字号，避免特殊角色错误回退到 primary 大字号；`tests/layout.test.ts` 直接断言字段与字号，`tests/stampContent.test.ts` 覆盖字段序列和 Retro 过滤。
- 实际导出尺寸：signature 1200×1750、gallery 1380×1900、instant 1284×1912、diary 1200×1792、cinema 1200×1858、milestone **1200×1846**、postcard 1260×1858、retro 1200×1600（样本解码 1200×1600）。
- 测试：D1-D4 相关 focused suite 27/27、单测 32 文件 211/211、模板 E2E 26/26、产品 E2E 92/92、地理 E2E 25/26、构建成功。G032 仍因 Signature 双栏开启地点后底栏不增高而失败，属于已登记行为断言变化，隐私 / 导出检查通过。
- TEMPLATE-005 保持 **IMPLEMENTED**，不是完整 VERIFIED：D5 字体未自托管 / 许可缺失 / `"Noto Serif Georgia"` 无效，D6 模板按钮仍为色块示意；TM-013 / 014 等 UI 分支、真机、48MP / 50MB 与 64 样本人工复核仍未完成。详见 [CR-005 §2–§3](changes/CR-005-Template-Design.md)。
- 恢复步骤：`npm ci` → `npm run build` → `node tests/template/e2e.mjs` → `node tests/e2e/product.mjs` → `node tests/geo/e2e/product.mjs`。沙箱重装依赖后若缺浏览器，先 `npx playwright install --with-deps chromium`。

## 2026-12-01 CR-004 交接（历史）

- 仓库：`C:/Users/Blade/WorkBuddy/spaces/2026_12_01_14-25-33/MemoryStamp-Trae`；分支 `main`，跟踪 `origin/main`。
- 基线：`2542870`（CR-002 双语 UI 发布）。CR-004 前置成果已单独提交并推送：`597d408 feat(i18n): 补齐 CR-002 I18N-011 输出语言（CR-004 前置）`。
- 本轮 CR-004 的父提交为 `597d408`，实施提交为 `64f7130`（已推送 `origin/main`）；之后另有一次文档补记提交，最终 SHA 以 `git log -1` 复核。
- 工作区来源：从唯一主仓库克隆，未重新初始化；保留所有未提交成果，未强推、未丢弃修改。
- 用户 2026-12-01 正式批准 CR-004，并确认已实际体验、认可 `MemoryStamp_UX_Prototype_v0.1.html` 的页面设计与交互方向。原型只作视觉/交互参考，**没有**替换生产代码。

## 执行顺序（用户明确要求）

1. 核实 CR-002：决策 APPROVED、实施 RELEASED；24 项验收中 23 项 VERIFIED，唯一遗留 I18N-011「英文 UI 导出中文照片」。
2. 先补齐 I18N-011 并以 `597d408` 安全保存、推送，再开始 UI 改造。
3. 登记 CR-004（编号无冲突）、更新 INDEX / TASKS，采集改造前基线截图。
4. 实施 UX-R01–R06，完成 UX-001–032 自动化验收与原有回归，同步文档，构建、提交、推送、GitHub Pages 复验。

## 本轮实际改动

**I18N-011 前置（`597d408`）**

- `StampSettings.outputLang: 'en' | 'zh-CN'`（默认 `en`，与 UI 语言完全独立）；`formatDisplayDate/Time`、`formatBabyAge` 增加语言参数，英文默认保持向后兼容。
- 中文输出：人类可读日期 `YYYY年M月D日`（`iso` 仍 `YYYY-MM-DD`）、12 小时制 `上午/下午h:mm`、年龄 `2岁4个月3天` / `2岁4月3天` / `第0天`；手工文本与自动英文地名不翻译。
- `normalizePreferences` 用 `OUTPUT_LANGS` 白名单校验并持久化；高级设置新增 `output-lang` 选择器；en/zh 字典各新增 4 个 key。
- 新增 `tests/outputLang.test.ts`（4 项）及 `displayDate` / `babyAge` / `preferences` 中文用例。

**CR-004 UI 与交互**

- 新增 `src/features/stamp/presets.ts`：三个场景预设只写「日期/时间/地点/宝宝年龄」四个显示开关，与视觉模板解耦；`matchScenePreset` 用于回显。精确 GPS 坐标不由任何预设开启。
- 新增 `src/features/import/samples.ts`：同源 `public/examples/` 加载内置示例，注入演示日期/时间/地点并以 `PhotoRecord.isSample` 明确标识，不冒充真实 EXIF/GPS。
- 新增 `src/app/components/SceneStrip.tsx`；`Hero` / `ExampleGallery` 增加试用 1 张 / 3 张入口；首页说明示例为演示数据。
- `App.tsx`：单张两栏 / 多张三栏自适应；`PhotoStrip` 支持 `variant='strip' | 'rail'`；新增原图/水印预览切换（仅影响预览）、示例徽标、清空确认、`export-current` 独立导出与 `handleTrySamples` / `chooseScene` / `requestClearAll`。
- **修复真实可用性缺陷**：桌面多张时排序控件原被 `xl:hidden` 容器隐藏，现已移出隐藏容器，仅隐藏横向缩略图条。
- `EditorPanel`：场景预设面板、作用域标签（仅当前照片 / 全部照片）、输出语言、默认折叠的高级/更多选项。
- `ExportPanel`：多张时同时提供「下载当前照片 JPEG」与「打包所选 ZIP（含选中数量）」；完成态增加「继续编辑」与确认后「处理新照片」。
- `en.json` / `zh.json` 新增 `scene` / `hero` / `app` / `editor` / `export` 命名空间，键集一致。
- `tests/ux/e2e.mjs`（UX-001–032）、`tests/ux/screenshots.mjs`；`tests/e2e/product.mjs` 与 `tests/geo/e2e/product.mjs` 增加对话框自动接受（因新增清空确认）。
- 原有 EXIF / HEIC / GPS / 宝宝年龄 / 原始分辨率 / 100 张 / 25 张分组 ZIP / JPEG 0.92 / 隐私能力全部保留，未重复开发。

## 本轮测试（真实命令与结果）

| 命令 | 结果 |
|---|---|
| `npm run typecheck` | 退出 0 |
| `npm test` | **204 / 204 通过**（32 个文件，含 `outputLang.test.ts`） |
| `npm run test:tz` | Asia/Shanghai 与 America/Los_Angeles 各 **204 / 204** |
| `npm run build -- --emptyOutDir false` | 根路径通过 |
| `VITE_BASE_PATH=MemoryStamp-Trae npm run build -- --emptyOutDir false` | 子路径通过 |
| `npm run docs:check` | PASS，16 份权威文档、4 个 CR、任务行与本地链接通过 |
| `E2E_BROWSER_CHANNEL=chrome node tests/e2e/product.mjs` | 根路径 **92 / 92** |
| 子路径 E2E（`/MemoryStamp-Trae/`） | **92 / 92** |
| `E2E_BROWSER_CHANNEL=chrome node tests/geo/e2e/product.mjs` | **26 / 26** |
| `E2E_BROWSER_CHANNEL=chrome node tests/ux/e2e.mjs` | **30 PASS / 0 FAIL / 2 NOT_TESTED**（UX-001–030） |
| `node tests/ux/screenshots.mjs --label=after` | 6 张改造后截图 |
| 线上产品 E2E（`E2E_BASE_URL=https://dsx875438615.github.io/MemoryStamp-Trae/`） | **92 / 92** |
| 线上 CR-004 专项 `node tests/ux/online.mjs` | **10 / 10** |

GitHub Actions `Deploy to GitHub Pages`（run 46607144542，head `64f7130`）`completed / success`；线上首页 200，资源哈希 `assets/main-BOBwjTeS.js` 与本地子路径构建一致，确认部署即本轮代码。线上专项覆盖场景卡片、示例身份、两/三栏布局、排序控件、输出语言、双导出操作、原图切换、中英文界面、帮助/隐私页与同源请求。

证据：`docs/test-results/ux-e2e.txt`、`ux-online.txt`、`e2e-latest.txt`、`geo-e2e.txt`；截图 `docs/screenshots/ux-baseline-*.png`（改造前）与 `ux-after-*.png`（改造后），另 `product-*.png` 由产品 E2E 重新采集。本机未安装 Playwright 自带 Chromium，统一走 Chrome 通道；模拟视口不冒充实机。

Windows 工作区注意：构建须用 `npm run build -- --emptyOutDir false`；子路径用裸仓库名 `VITE_BASE_PATH=MemoryStamp-Trae`；行尾由 `.gitattributes` 统一 LF。

## 未测 / 阻塞（如实记录）

- UX-031 真实 iPhone Safari / Android Chrome 核心流程：BLOCKED，沙箱无真机，未用模拟视口替代。
- UX-032 10 名目标用户 5 秒理解度与 60 秒导出抽测：NOT_TESTED，未组织用户调研，未伪造样本与成功率。
- BASE-MOBILE / GPS-DEVICE（G047–G050）、Safari 原生 HEIC、Edge 单独实机、48MP / 50MB 与 100 张高清压力测试、Cloudflare Pages 实际部署与 D001–D010、HEIC WASM 许可与示例素材来源复核：仍未验证/未完成。
- Cloudflare 未实际部署，只报告构建结果；未获正式上线授权，仅更新已批准的 GitHub Pages 测试站。
- `public/` 与 `dist/` 均不含 CR 正文、原型 HTML 或内部文档（已复核）。

## 文档同步（CR-004 §7）

已更新：`docs/changes/CR-004-UX-Optimization.md`（含 §9 实施附记）、`docs/changes/INDEX.md`、`docs/changes/CR-002-I18N.md`（I18N-011 关闭）、`docs/PRD.md`（§5/6/8/10/11/12/16/18）、`docs/DECISIONS.md`（D-011–D-015，并修正 D-003）、`docs/ARCHITECTURE.md`、`docs/ROADMAP.md`、`docs/TASKS.md`、`docs/TEST_CASES.md`、`README.md`、`CHANGELOG.md`、本文件。
复核：`docs/PROJECT_CONTEXT.md` 仅补记「本次确认通用日期入口与可选场景，不批准商业战略变更」；`AGENTS.md`、`CONTEXT.md`、`docs/DEPLOYMENT.md` 现有双语、隐私、交接与部署规则继续有效，本轮不改变永久流程。

## 下一步

1. 线上自动化复验已完成（92/92 + 10/10）；请产品负责人在 GitHub Pages 实际体验视觉与交互并反馈差异。
2. 安排真机 iPhone Safari / Android Chrome 与 UX-032 用户抽测；未通过前不宣称全面正式验收。
3. 高清批量、HEIC 许可、Cloudflare 部署与 D001–D010 线上验收按原 PRD 门槛单独推进。
4. 任何新范围（含新增模板、账号、支付、云存储）先走 CR 流程，不直接改 PRD。

入口：[CONTEXT](../CONTEXT.md)、[AGENTS](../AGENTS.md)、[PRD](PRD.md)、[TASKS](TASKS.md)、[CR 索引](changes/INDEX.md)。
