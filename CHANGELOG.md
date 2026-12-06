# 更新日志

## [Unreleased] — A4.1 字体系统缺陷修复与边界验收（2026-12-06，本地提交，未推送）

- 统一字体角色解析：新增 `src/features/render/fontRoles.ts`，`resolveDrawRole` / `resolveDrawFaces` 成为「准备」与「绘制」的唯一来源；`fontLoader` 与 `renderStamp` 均改为调用它，不再各自维护重复规则。
- FONT-01（Instant 日期+备注并存）：修复 `fontLoader` 为 date 准备 Comic Neue、而 `renderStamp` 实际以 Lato 次字形绘制日期的分叉；现同时准备 Lato 与 Comic Neue italic。
- FONT-02（Postcard 地点标题 600）：地点字段在 `role==='secondary'` 时也按实际绘制的 600 字重准备（Lato 600→最近可用 700，如实标注 nearest-available）；纯中文标题由变体 Noto Sans SC（100–900）承载，不额外请求 Lato。
- FONT-03（Milestone 复合年龄）：有年龄时 600 数字 Noto Serif + 400 单位 Lato；无年龄时按普通渲染用的 600 字重准备，消除冷缓存缺失。
- FONT-04（字符覆盖与回退）：区分 A 类（自托管字体真实加载失败，`FontFace.status==='error'`）仍显式 `could not be prepared` 并支持重载恢复；B 类（字形未覆盖，`document.fonts.load` 解析为空但无错误面）允许系统字体回退，不再阻断整张渲染。不过滤/替换用户输入；覆盖简体、繁体、日文地名、𠮷/𰻞、❤/❤️、🎂/🎉/😊、José/Zoë/Café、混合中英 emoji、ZWJ 组合。
- 验收（Linux Ubuntu 24.04 / Node v24.1.0 / Playwright Chromium 140 headless，非 Windows Chrome/Safari/真机）：`npm test` 235/235（34 文件，含新增 `tests/fontRoles.test.ts` 11 项）；真实冷缓存 Canvas 字体专项 `tests/font-system/a41-e2e.mjs` 50/50；D5 字体专项 105/105；产品 E2E 93/93；typecheck、生产构建通过；全部字体请求同源，Retro 零普通字体请求，预览与全尺寸导出一致。
- D6 缩略图：绘制角色/家族/字重与旧行为逐项一致，栅格化输入未变，判定外观不变，保留原 `public/template-thumbnails/` 资源，未重生成。
- 证据：`docs/test-results/a4-1-font-boundary-20261205/`（50 项 JSON + 10 张中英/特殊字符正式 JPEG）与 `docs/test-results/a4-1-font-special-20261206/`（D5 105 项）。Safari/真机、A4.3 400 组布局与全配色、A5 真实照片、在线 CI/部署未执行。CR-005 继续 IMPLEMENTED，不标整体验收通过。

## [Unreleased] — A3 D5 收尾与 D6 模板缩略图（2026-12-05，待独立审查）

- D5 三组本地提交：`868fe84` 自托管字体与统一渲染就绪、`341a99c` 字体专项证据、`e448bc4` Instant note 字体角色一致性。补正异步网络响应统计，分别记录 response body、transferSize、缓存命中；如实标注近似字重匹配。原始字体测试证据未覆盖。
- D6 模板选择器改用正式内容解析、D5 字体准备与 `renderStampedPhoto()` 生成的中英 16 张静态 JPEG。英文 54,210 B、中文 54,144 B；缩略图有 SHA/尺寸/输入/渲染版本 manifest，可重复生成。支持根路径及 GitHub Pages 子路径；加载失败仍能按模板名称选择。
- 实际中英文桌面/移动编辑器截图、缩略图总览、HTML 画廊、Instant/Gallery/Diary 高清底栏对照和六张高清样本位于 `docs/test-results/d6-template-thumbnails-20261205/`；样片均为合成图。
- 验收：typecheck/build 通过；单测 224/224、字体 Canvas 105/105、模板 E2E 29/29、产品 E2E 93/93、地理 E2E 30/30、D6 根路径/子路径各 45/45。完整文档校验以本轮最终结果为准。Safari/真机、人工最终视觉、CI 与正式部署未执行；性能 chunk 警告仍待专项。
- D5 阶段性自动化验收通过；D6 已实施、待独立审查，均不表示 CR-005 整体 VERIFIED。CR-005 保持 IMPLEMENTED、D6 尚未提交；D5 人工/真机验收及 A4、400 组布局/配色、A5 真实照片、高清批量、性能、CI/部署继续待办。

## [Unreleased] — A2.2 D5 自托管字体（2026-12-05，待独立审查）

- VIS-05 已本地提交 `b8c33bf`：以结构化本地日期输出 Retro `YYYY.MM.DD` 点阵日期。
- 为八种模板加入 Lato、Noto Serif、Comic Neue、Noto Sans SC、Noto Serif SC 自托管字体与 SIL OFL 1.1 许可；CJK 使用 unicode-range 分片，按模板与文本动态加载，Retro 不请求普通字体。
- 预览、单张导出和批量导出共用异步字体准备、状态检查与缓存；字体失败时明确报错，预览异步切换可取消，批量使用设置快照。根路径及 GitHub Pages 子路径均验证同源字体加载。
- 资源清单与 SHA-256、完整许可、测试结果及正式中英视觉样本在 `docs/test-results/d5-font-system-20261205-final/`。223 个 WOFF2 总计 11,641,704 B；Chrome 测试会话中各模板只加载相关字体分片，Retro 为 0 B。
- 验收记录：单测 223/223、字体/Canvas 84/84、产品 E2E 93/93、地理 E2E 30/30、模板 E2E 29/29；typecheck、root/subpath build、docs:check 通过。Safari/真机、CI、正式部署与人工视觉确认未执行。D5 已实施、待独立审查；D6 未实施；CR-005 保持 IMPLEMENTED。
- A3 补测更正异步网络响应收集遗漏：字体/Canvas 专项 105/105；完整响应 body 与 `PerformanceResourceTiming.transferSize` 分开记录，原始 D5 JSON 保留。另修正 Instant note 被布局提升为主文案时的字体准备映射。报告 `docs/test-results/a3-font-audit-20261205-final-instant-note/font-e2e-results.json`。实际字重近似匹配标记为 nearest-available；失败后页面重载可恢复。

## [Unreleased] — VIS-05 Retro 日期完整性（2026-12-05，待审查）

- Retro 改用结构化本地日历日期生成 `YYYY.MM.DD` 点阵，避免本地化英文月份被字符过滤丢失。
- 新增中英文横竖版 Retro JPEG、日期矩阵真实 Canvas 验收及产品预览/导出 JPEG 对照；327 Canvas 检查、单测 218 项、双时区各 218 项、模板 E2E 27 项通过。
- 源码与证据尚未提交；D5/D6 未实施；CR-005 仍为 IMPLEMENTED，最终视觉验收未完成。

## [Unreleased] — A2.1 视觉修复（2026-12-05，待审查）

- 修复 Canvas 字体字号未进入合法 CSS 字体描述的问题，并统一文字测量和绘制配置。
- 修正外框模板照片定位偏移；将 Signature 底栏文字安全边距与照片外框边距分离；改进文字分栏、对齐与装饰线布局。
- 新增当前正式渲染模块真实 Canvas 专项与双语横竖版/长文本 JPEG 画廊；267/267 检查通过，产品 E2E 92/92、地理 E2E 30/30、模板 E2E 26/26。
- 已确认并登记 VIS-05：Retro 英文日期缺少月份，暂未修复。A2.1 尚未提交；CR-005 保持 IMPLEMENTED；D5/D6 未实施。

## [Unreleased] — 2026-12-03

### 安全维护 SEC-01 / SEC-02（2026-12-05）

- SEC-01 本地提交 `98cd67c`：fflate 精确升级至 0.8.3；生产审计 0 已知漏洞。
- SEC-02 本地提交 `29d3cc2`：Vite 6.4.6、PostCSS 8.5.34、Playwright 1.55.1、Vitest 4.1.12 精确锁定，esbuild 传递版本为 0.25.12；GitHub Actions 与 `.nvmrc` 改用 Node 24。完整及生产审计均为 0 项，证据见 `docs/test-results/npm-audit-sec02-post-20261205*.json`。未推送。
- 回归：typecheck/build 通过、211 单测通过、双时区各 211、产品 E2E 92、地理 E2E 30、模板 E2E 26；根与子路径构建通过。GitHub Actions 未实际运行；VIS-01–04、D5、D6 不在本轮实施。

### CR-005 八种水印模板与颜色自定义（用户 2026-12-03 批准）

- 模板由三种替换为八种：Signature、Gallery、Instant、Diary、Cinema、Milestone、Postcard、Retro Date；版式参数统一按方向校正后短边 S 的百分比计算，底栏为最小高度并随内容增高。
- 新增仅限颜色的自定义：外框模板精选背景色 + 任意不透明 `#RRGGBB` + 一键恢复默认；Retro 仅调整点阵字色并按字色自动反转描边。颜色按模板分别持久化，互不串色。
- 旧偏好自动迁移：`minimal-white→signature`、`warm-diary→diary`、`dark-film→cinema`，未知 ID 回退 Signature；其他有效偏好保留。
- 新增 `tests/template/e2e.mjs`（TM 专项 26 项）：八模板入口、迁移、颜色隔离与恢复、刷新持久化、非法 HEX、八模板真实导出。
- 实测导出尺寸：signature 1200×1750、gallery 1380×1900、instant 1284×1912、diary 1200×1792、cinema 1200×1858、milestone 1200×1883、postcard 1260×1858、retro 1200×1600。
- 未达标并登记为待修复（[CR-005](docs/changes/CR-005-Template-Design.md)）：Milestone 年龄优先级、Postcard 城市优先级、Retro 仅显示日期；字体未自托管、无许可清单；模板按钮尚未使用真实版式缩略。
- A1 复核：D1–D4 已由结构化字段 `StampTextGroup.field` 实施并有专项测试记录。`App.tsx` 改动位于 `buildStampNotices` 通知构造路径；G032 地理 E2E 最终 30/30，产品导出 JPEG 与预览开关对照已完成人工复核。模板 E2E 支持 `E2E_BROWSER_CHANNEL`，Chrome 26/26；产品 E2E 92/92；时区测试上海与洛杉矶各 211/211。CR-005 仍为 IMPLEMENTED；D5/D6 未完成。安全审计原始 JSON 位于 `docs/test-results/npm-audit-20261205*.json`。

## [Unreleased] — 2026-12-01

- 界面双语（英文 / 简体中文）已发布；补全双语字典键集、复数插值与隐私文案校验。
- 照片列表新增导入顺序 / 日期升序 / 日期降序排序，缺少可信日期的照片排在末尾。
- 新增 `npm run context:export`：白名单上下文 ZIP + MANIFEST，含凭证检测与缺失项记录。
- 修复 Windows 下 `test:tz`、E2E 临时目录 / 预览进程 / 浏览器通道的跨平台问题；修复 CR 索引文档校验与冻结夹具行尾哈希问题。
- 按 PRD §10.3 改为单张照片直接下载 JPEG；多张照片继续使用每 25 张一组的 ZIP。
- 按 PRD §7.1 在导出 EXIF 中原样写入 `OffsetTimeOriginal`（Exif 0x9011），仅日期照片不编造时间或偏移；测试夹具与回读断言同步更新。
- CR-002 遗留的 I18N-011 已补齐并安全保存（提交 `597d408`）：高级设置新增输出语言 `en` / `zh-CN`（默认 `en`，独立于界面语言），中文日期 `YYYY年M月D日`、`上午/下午h:mm`、`N岁N个月N天`；手工文本与自动英文地名不翻译；`tests/outputLang.test.ts` 4 项。

### CR-004 产品 UI 与交互优化（用户 2026-12-01 批准）

- 首页新增「试用 1 张 / 3 张示例」与三种场景卡片；示例素材同源提供，明确标识演示身份，演示日期/地点不冒充真实 EXIF/GPS。
- 单张 / 批量共用同一工作台，按数量自动切换两栏 / 三栏；新增竖向 rail 缩略图列表，并修复桌面多张时排序控件被隐藏的真实可用性缺陷。
- 新增 `features/stamp/presets.ts`：日期水印 / 宝宝成长 / 旅行纪念三个场景预设只改四个显示开关，与三种视觉模板完全解耦；地点显示默认改为关闭（PRD §8.1 明确变更），精确 GPS 坐标仍须用户显式开启。
- `features/import/samples.ts` 提供同源内置示例；`App.tsx` 增加原图 / 水印预览切换（仅影响预览，不改导出）、示例徽标与清空确认。
- 导出拆分「下载当前照片 JPEG」与「打包所选照片 ZIP」两个独立操作；完成态新增「继续编辑」与确认后「处理新照片」。
- 高级设置默认折叠并新增输出语言；移动端 bottom sticky 操作、短屏 / 横屏与安全区，键盘可见焦点、表单标签与 `role="switch"` 状态。
- 新增 `tests/ux/e2e.mjs`（UX-001–032）与 `tests/ux/screenshots.mjs`；实测 **30 PASS / 0 FAIL / 2 NOT_TESTED**（UX-031 真机、UX-032 用户抽测如实未测）。
- 原有能力全部保留：EXIF/HEIC/GPS、宝宝年龄日历算法、原始分辨率导出、100 张批量、25 张分组 ZIP、JPEG 0.92、隐私边界；未使用原型代码替换生产引擎。
- GitHub Pages 线上验收：产品 E2E 92/92、CR-004 线上专项 10/10（场景卡片、示例身份、两/三栏、输出语言、双导出、原图切换、双语、同源请求）；部署工作流成功，线上资源与本地子路径构建一致。

## [1.0.0] — 2026-11-30

V1.0 产品化：面向海外英语家庭的纪念照片工作台。核心闭环、HEIC、100 张批量、
元数据安全与正式英文 UI 均已完成并在 Chromium 中自动化验证。

### 新增

- **HEIC / HEIF**
  - 浏览器原生 `createImageBitmap` 优先；失败时懒加载 `heic-decode` + `libheif-js` WASM。
  - 自实现最小 ISO-BMFF 解析，从 HEIF `Exif` item 提取 TIFF，再由 exifr 读取
    `DateTimeOriginal`、GPS 与 Orientation（exifr 不能直接解析 HEIC 容器）。
  - 解码像素已按容器方向摆正，渲染阶段强制 `orientation=1`，避免二次旋转。
  - 真实 HEVC 编码样本（含 EXIF / GPS / 旋转与无 EXIF 两种）进入单元测试与 E2E。
- **宝宝年龄**
  - 按日历周年计算年 / 月 / 天；月末钳制；闰日规则 2024-02-29 → 2025-02-28 计 1 岁；
    出生当天为 Day 0。
  - 支持 `2 Years, 4 Months, 3 Days` 与 `2Y 4M 3D` 两种格式。
- **批量处理与导出**
  - 单次会话最多 100 张、单文件 50 MB；可多次追加；失败文件隔离，不影响其他照片。
  - 有限并发队列（手机 1、桌面 2，低内存设备降为 1），results 保留原始索引。
  - 每 25 张一个 ZIP（`memorystamp-part-01.zip` …），Web Worker 压缩；导出文件名
    `_memorystamp.jpg` 并自动去重。
  - 每张渲染后立即关闭 bitmap、释放 canvas 与 JPEG Blob；对象 URL 在删除 / 清空 /
    重新导入 / 卸载时回收。
- **英文产品 UI**
  - 首页：Choose Photos 主按钮，Free / No sign-up / Photos stay on your device，
    示例照片卡片展示日期条效果；HEIC 与隐私说明。
  - 照片工作台：预览、横向缩略图、单张日期 / 时间 / 地点、模板与字段开关、
    可展开的 EXIF 高级信息、导出进度与 ZIP 链接。
  - 手机优先：预览在上、设置在下、底部固定 Create 栏；390px 无横向溢出。
  - 帮助页 `/how-it-works/` 与隐私页 `/privacy/`；英文 SEO、OG、JSON-LD、robots。
- **测试**
  - 单元 / 集成测试增至 **101 项**（HEIC、年龄边界、日期格式、内容解析、队列、
    分组命名、导入计划、偏好存储、ZIP）。
  - Playwright Chromium E2E 扩展至 **91 项检查**（S0–S9），覆盖真实浏览器中的
    单张闭环、HEIC、100 张批量、元数据回读、手机布局、子路径与全流程网络隐私。

### 变更

- 产品文案与界面语言统一为自然英文；模板更名为 Minimal White / Warm Diary / Dark Film。
- EXIF 调试信息移入可展开的高级区域；GPS 坐标默认隐藏，需显式开启。
- Vite 改为多页静态构建（首页、帮助、隐私），继续支持 `VITE_BASE_PATH` 根路径与
  GitHub Pages 子路径。
- 简化批量导出的尺寸校验：导出时由完整解码校验改为尺寸可选，批量逐张回读由
  E2E 与单元测试负责，降低 100 张时的峰值内存。
- 删除 PoC 测试页面 `src/poc/*` 与旧 E2E 脚本；产品工作台取代技术演示页。

### 修复

- 手机首页 8px 横向溢出（`overflow-x: clip`）。
- 图库卡片图片高度不一致；Hero 大卡日期条被小卡遮挡。
- 无 EXIF 时重复出现日期提示；`All 1 photos are ready` 单复数；导出禁用文案语法。
- HEIC 双重旋转风险与 exifr 无法解析 HEIC 容器的问题。

### 已验证

- 类型检查通过；单元测试 **101/101**；两个时区各 **101/101**。
- 根路径构建 E2E **91/91**；`/MemoryStamp-Trae/` 子路径构建 E2E **91/91**。
- 100 张导入约 2.1–2.3 秒、导出约 1.9 秒；JS 堆约 8–10 MB；4 个 ZIP 各 25 张；
  100 张日期保留、GPS 零泄漏、方向全部重置。
- GitHub Pages 线上地址 <https://dsx875438615.github.io/MemoryStamp-Trae/> 推送后由
  Actions 构建部署成功，线上 E2E **91/91** 通过（公网下载较慢，HEIC 解码器首次加载
  约 73 秒，仍在公网 180 秒预算内）。

### 未验证

- iPhone Safari、Android Chrome 实机；Safari 原生 HEIC 解码路径；Edge 单独实机。
- Cloudflare Pages 实际部署；48MP / 50MB 单张与 100 张高清照片的峰值内存。

## [0.3.0] — 2026-11-30

界面、文档与测试输出统一为中文；GitHub Pages 已完成部署并通过线上验收。

### 变更

- 全站界面文案中文化，包括上传区、EXIF 面板、水印设置、导出校验、错误提示与页脚。
- 水印日期改为中文格式（如 `2024年6月15日`），时间仍使用 24 小时制。
- README、可行性报告、部署说明、测试用例、任务清单、依赖清单与更新日志中文化。
- 两张部署示意图更新为中文说明与当前仓库名。
- E2E 检查名称与断言同步中文化，截图重新生成。

### 已验证

- GitHub Actions `build` 与 `deploy` 均成功。
- 线上地址 <https://dsx875438615.github.io/MemoryStamp-Trae/> 的 E2E 43/43 通过。
- 本地根路径与 `/MemoryStamp-Trae/` 子路径 E2E 各 43/43 通过；单元测试 62/62 通过。

## [0.2.0] — 2026-11-29

静态部署兼容性与单张照片 ZIP。

### 新增

- 由 `VITE_BASE_PATH` 驱动的 Vite `base`，覆盖 GitHub Pages 项目子路径、用户站点、
  自定义域名以及 Cloudflare Pages 根路径部署。
- GitHub Actions 工作流 `.github/workflows/deploy-pages.yml`：每次推送到 `main` 时执行
  类型检查、测试、构建与部署，自动解析 base path，并支持用仓库变量覆盖自定义域名。
- Cloudflare Pages 配置（`wrangler.toml`）、`public/_headers`、`public/.nojekyll`、静态
  `404.html` 以及能感知 base path 的 favicon。
- 在 Web Worker 中运行的单张照片 ZIP 下载（`fflate`），并提供主线程兜底。
  压缩包包含已经校验过的 JPEG，命名为 `memorystamp-YYYY-MM.zip`。
- README 中的图解式零经验部署指南，以及 SVG 示意图。
- 针对 ZIP、Worker 资源加载以及子路径下资源 404 的 E2E 覆盖。
- 针对 ZIP 内容与归档命名的单元测试（共 62 项测试）。

### 已验证

- 根路径构建：43/43 项 Chromium E2E 检查。
- `/memorystamp/` 子路径构建：43/43 项 Chromium E2E 检查，包括从
  `./assets/zipWorker-*.js` 加载的 ZIP Worker，且没有任何资源失败。
- 类型检查、62 项单元/集成测试，以及三个时区下的测试。

### 未验证 / 受阻

- 没有公开的 GitHub Pages 或 Cloudflare Pages 部署：环境没有 Git 仓库、
  GitHub 登录或 Cloudflare Token。**未声称**完成线上地址验收。
- GitHub Actions 未在 GitHub 上实际执行；相同命令在本地运行。
- 批量/按月分组 ZIP 仍属阶段 3；本版本仅提供单张照片 ZIP。

## [0.1.0] — 2026-11-22

阶段 0 + 阶段 1 可行性交付物。仅包含单张照片闭环。

### 新增

- Vite + React 18 + TypeScript + Tailwind 项目骨架，含类型检查、构建与测试脚本。
- 使用 `exifr` 读取原始 EXIF（`reviveValues: false`），确保 `DateTimeOriginal` 不被时区偏移。
- EXIF 日期解析器，包含闰年/月份长度校验、仅日期支持以及明确的非法状态。
- EXIF Orientation 1–8 变换矩阵与 canvas 渲染器。
- 解码前剥离 EXIF/eXIf，避免浏览器重复应用方向。
- 底部信息条布局引擎：自动折行、强制换行、字号收缩、内容为空时高度为零。
- 三套水印模板，以及可选的日期/时间/地点/备注字段。
- 人工日期/时间修正，并清晰标注来源。
- JPEG 导出，写入全新的最小 EXIF 块（Orientation=1，仅在日期时间完整时写 DateTimeOriginal）。
- 导出校验：重新解码并重新解析生成的文件（尺寸、日期、方向、GPS、相机标签）。
- 隐私界面：GPS 默认隐藏、需显式展开；无跨域请求。
- 60 项 Vitest 测试，以及 37 项检查的 Playwright Chromium E2E 场景。
- 非隐私样张：完整 EXIF + GPS + Orientation 6、仅日期、无 EXIF、透明 PNG、损坏文件。
- 文档：可行性报告、任务清单、测试用例、依赖许可证、部署说明。

### 校验期间修复

- **双重旋转：** Chromium 131 对 Blob 源忽略 `imageOrientation: 'none'`，因此浏览器已经
  应用了 EXIF 方向。现在改为先从剥离元数据的副本解码像素，再执行我们自己的变换。
- **静默导入错误：** 已加载照片后，紧凑型拖放区不再显示导入错误。

### 已知限制

- `OffsetTimeOriginal` 无法由 piexifjs 1.0.6 写入；该限制会以 NOTE 形式显示在导出报告中。
- HEIC/HEIF、批量/ZIP、100 张照片运行、婴儿年龄、地图和正式产品页面均未实现。
- Safari、Firefox、iOS 和 Android 未测试。
- DPI 未保留。
- 大文件与 100 张照片的内存行为未测量。
