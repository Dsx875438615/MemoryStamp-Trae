# 实际架构（基线快照）

基线 `d8751d8`。依据 package.json、vite.config.ts、src/、现有技术报告整理；非新实现。2026-12-01 按 CR-004 §7 增量复核并补充组件、预设/示例模块、输出语言与 UX 验收脚本的实际变化（见下方条目）。

- React 18.3.1 + TypeScript 5.6.3 + Vite 6.4.6 + Vitest 4.1.12 + Tailwind 3；多页静态入口 `index.html`、`how-it-works/index.html`、`privacy/index.html`。VITE_BASE_PATH 配置根路径/仓库子路径；GitHub Actions 与 `.nvmrc` 使用 Node 24。详见 [部署](DEPLOYMENT.md)。
- `src/app/App.tsx` 管理导入、照片状态、预览、任务与偏好；`src/app/components/` 为首页、编辑和导出；`src/pages/` 为帮助/隐私。CR-004 后按 `photos.length` 切换单张两栏 / 多张三栏布局：`PhotoStrip` 支持 `variant='strip' | 'rail'`，`Hero` / `ExampleGallery` / `SceneStrip` 提供示例与预设入口，`EditorPanel` 承载场景预设、作用域与高级设置，`ExportPanel` 同时暴露当前 JPEG 与所选 ZIP 及完成态动作。
- `features/import` → `features/exif`（exifr 7.1.3）和 `features/heic`（原生优先、heic-decode/libheif WASM 回退、HEIF Exif item）→ `features/decode` / `features/render`（方向纠正、Canvas 布局）→ `features/export`（JPEG、piexifjs 1.0.6 最小 EXIF）→ `features/batch` / `workers`（有限队列、fflate 0.8.3 ZIP）。`features/date`、`babyAge`、`stamp` 处理日期与文本。
- `features/settings/preferences.ts` 所在模块保存 `memorystamp.preferences.v1`；实际包括生日、昵称、注记、样式和界面语言。原图、照片列表、EXIF、GPS 不在该偏好对象中；隐私页文案已按此核对修正。
- 导出时单张直接生成 JPEG 下载链接，多张才经 `features/batch` / `workers` 生成 25 张分组 ZIP；`features/exif/exifWrite.ts` 为 piexifjs 1.0.6 注册 Exif `0x9011` ASCII 标签以原样写入 `OffsetTimeOriginal`，不转换本地墙上时间。
- `tests/` Vitest，`tests/e2e/product.mjs` Playwright Chromium；历史日志与截图见 [FEASIBILITY](FEASIBILITY.md) 和 [测试](TEST_CASES.md)。JS 堆数据不代表全部像素/解码内存。
- `features/geo` 与 `features/geo/geo.worker.ts` 已实现：同源加载版本化 GeoNames/Natural Earth 资源、SHA-256 校验、KDBush/geokdbush 国家分区索引、单 Worker 查询；`src/features/geo/photoLocation.ts` 管理每张照片的地点状态。
- `src/i18n/` 使用 i18next + react-i18next，手动检测 `?lang` → localStorage → 英文默认；`en.json` / `zh.json` 为唯一 UI 文案资源。`features/import/sortPhotos.ts` 为照片列表排序的纯函数；`scripts/context-export.mjs` 为离线白名单上下文导出工具。
- CR-004 新增纯函数模块：`features/stamp/presets.ts`（`ScenePreset` / `PRESET_FIELDS` / `applyScenePreset` / `matchScenePreset`，仅写四个显示开关）、`features/import/samples.ts`（同源 `public/examples/` 加载 4 个内置示例并注入演示日期/时间/地点，`PhotoRecord.isSample` 标识身份）。输出语言 `StampSettings.outputLang` 由 `features/date/displayDate.ts` 的 `OutputLang` 类型与 `formatDisplayDate/Time`、`features/babyAge/babyAge.ts` 的 `formatBabyAge` 第三参数实现，`preferences.ts` 以 `OUTPUT_LANGS` 白名单持久化；UI 语言仍只由 i18next/localStorage 决定，二者互不读写。
- 原图预览切换在 `App.tsx` 解码后额外生成 `groups: []` 的无水印预览 URL，只供 `<img>` 切换，导出路径仍走原有 `render`/`export` 管线；`requestClearAll` 与 `export-new-task` 前经 `window.confirm`。
- `tests/ux/e2e.mjs` 为 UX-001–032 自动化验收，`tests/ux/screenshots.mjs` 产出改造前/后截图；E2E 统一使用 `E2E_BROWSER_CHANNEL=chrome`（本机未安装 Playwright 自带 Chromium）。
- 无后端、数据库、在线地图调用；CR-002 双语 UI 已实现，I18N-011 输出语言开关已于 2026-12-01 补齐（提交 `597d408`）。候选路线见对应 CR。
- CR-005 模板层：`features/render/templates.ts` 为唯一注册中心（`TEMPLATE_IDS`、`TemplateSpec`、`kind: 'outer-frame' | 'retro-overlay'`、按短边 S 百分比参数、色板、`normalizeTemplateId` 旧 ID 迁移、`pickTextColors` / `retroStrokeColor` 对比度与描边）。`renderStamp.ts` 单入口 `renderStampedPhoto()`，外框按模板分支计算 `photoRect` 与字幕行，Retro 独立走 `layoutRetro()` + `drawRetroDate()`（5×7 点阵）。`preferences.ts` 以 `templateColors` 白名单持久化分模板颜色，非法键 / 非法 HEX 丢弃。
- CR-005 字段架构：`StampTextGroup` 以 `field` 表达 date / time / age / location / nickname / note / coordinates，以 `role` 表达 primary / secondary 排版层级；date group 另带规范化的本地日历日 `calendarDate`，Retro 用它生成语言无关的 `YYYY.MM.DD` 点阵日期。D1–D6 均已实施；D5 自动化阶段验收与 D6 浏览器专项通过，CR-005 继续为 IMPLEMENTED，尚未完成整体 VERIFIED 验收。
- A4（CR-006）由 `templateRuns()` 统一决定主次、顺序、分段和字体。字形边界、单行旋转和装饰在原图坐标系内计算，再整体缩放。中英文样张由正式渲染管线重生成。下文 A2.1、D5、D6 的实测数字均为历史基线。
- D5 字体系统使用 `features/render/fontLoader.ts` 根据模板、结构化文字角色及字符脚本准备同源字体；预览、单张导出和批量导出使用同一准备机制，Retro 跳过字体加载。字体资产、分片、来源与 OFL 许可记录见 `src/features/render/fonts/`、`public/fonts/` 与 `docs/DEPENDENCIES.md`。
- D6 模板选择器在 `EditorPanel.tsx` 以 `import.meta.env.BASE_URL` 加载 `public/template-thumbnails/{template}-{lang}.jpg`；固定默认模板图由 `tests/template-thumbnails/generate.mjs` 调用生产内容解析、D5 字体准备和 `renderStampedPhoto()` 生成。资源使用 `object-contain`，不切边栏，图片失败时保留模板名称与选择行为；打开缩略图不会触发其他模板字体下载。尺寸/语言/输入/字节/SHA-256/渲染提交记录于 `public/template-thumbnails/manifest.json`。
- A1 修复预览地点状态：`App.tsx` 的 `buildStampNotices` 通知构造路径使用实际 `settings.showLocation`，不是水印渲染链路根因修复。A1 G032 地理 E2E 30/30，预览及实际 JPEG 地点开关对照已由人工复核；证据 `docs/test-results/g032/`。
- 模板 E2E 支持 `E2E_BROWSER_CHANNEL`，默认 Playwright Chromium；Windows 本轮使用 Chrome。2026-12-05 npm 审计原始 JSON：`test-results/npm-audit-20261205.json`（完整依赖）及 `test-results/npm-audit-production-20261205.json`（生产依赖）。约 2.04 MB 构建块归属、cities1000 预算与 Node 20 CI 实测列入后续质量专项，尚未核实完成。
- SEC-02 工具链：Vite 6.4.6、PostCSS 8.5.34、Playwright 1.55.1、Vitest 4.1.12 精确锁定；`@vitest/mocker` 4.1.12、esbuild 0.25.12、PostCSS 所有实例 8.5.34。Node CI 与 `.nvmrc` 改为 24。Vitest v4 迁移检查未发现需改测试池/隔离配置；mock/spy 与 Canvas/地理测试在当前全量及双时区套件通过。
- SEC-02 已本地提交 `29d3cc2`；当前 E2E 回归使用 Windows 系统 Chrome 158.0.8127.88、Node 24.14.1。CI 未在线运行。
- A2.1 已本地提交（`c1c018d`、`4f4533d`）；`renderStamp.ts` 用合法 CSS font shorthand 在 measure / fillText 中设置相同字号；`layout.ts` 合并照片方向变换与 `photoRect` 平移，并使用独立文字内边距及文本块对齐/装饰布局；`templates.ts` 明确斜体与衬线角色。A2.1 专项测试记录：单测 214/214、Canvas 专项 267/267、产品 E2E 92/92、地理 E2E 30/30、模板 E2E 26/26。正式渲染图集 `test-results/a21-formal-20261205-final/` 使用合成画面，独立人工视觉确认仍未完成。
- VIS-05 已本地提交 `b8c33bf`：`layoutRetro()` 不解析本地化文本，验证 `calendarDate` 后输出 `YYYY.MM.DD`，避免英文月份被点阵字形过滤；A4 后续人工复核字号、边距及复杂背景辨识度仍待做。
- D5 字体系统已实施但等待独立/人工视觉审查：`features/render/fontLoader.ts` 按模板角色、字段文字和字重动态导入本地 WOFF2 CSS，使用 `document.fonts.load()` 并检查返回 face 的 loaded 状态后再进入 Canvas；预览和导出共用准备策略，失败时明确报错，不静默用回退字体继续。请求与 CSS promise 有缓存；预览异步结果受取消标记保护；批量导出以设置快照准备字体。字体 CSS 含 unicode-range 分片；只按实际文字脚本触发中文字体，系统字体栈承接分片以外的字符；Retro 不加载普通字体。
- D5 字体与许可清单、逐文件 SHA-256、字体 E2E、子路径证据和视觉样本位于 `src/features/render/fonts/`、发布的 `public/fonts/`、`docs/DEPENDENCIES.md` 与 `docs/test-results/d5-font-system-20261205-final/`。223 个 WOFF2 共 11,641,704 字节。A3 修正后报告分别记录响应 body / 浏览器传输字节：Signature 198,124/199,324 B；Gallery 266,600/267,800 B；Instant 749,888/754,088 B；Diary 1,033,596/1,038,696 B；Cinema 198,124/199,324 B；Milestone 与 Postcard 各 221,164/222,664 B；Retro 0/0 B。数字为每个测试会话的双语加专项样本累计，不代表单一首次使用固定值；原因为等待响应完成后统计，Cache hit 独立记录。
- D5 最终字体视觉尚未人工确认，Safari、iPhone、Android 或正式部署环境未验证；中日韩及生僻字符超出本地 SC 分片时依靠操作系统回退字体，目标设备覆盖需人工复核。D6 根路径与 GitHub Pages 子路径的静态缩略图 URL、图片解码和模板交互已在本机 Chrome 验证；真机及 CR-005 整体验收仍未完成。
- 依赖及许可见 [DEPENDENCIES](DEPENDENCIES.md)；libheif LGPL 合规上线前需复核，不能仅凭独立懒加载断言完全合规。

## CR-007 编辑器

EditorPanel 通过原生 showPicker 与 max 约束输入。CurrentPlace 按照片 ID 挂载，调用浏览器单次定位。App 复用 GeoClient 的本地 Worker，仅把确认的建议作为手动地点。失效回调丢弃，设备坐标不加入照片记录、地址参数或偏好。

说明页和隐私页通过 App 的同一文件输入框选择照片。用户确认后才切换 History 状态，照片仅存在内存，不写入 URL 或浏览器历史。

## CR-008 页面导航与下载

统一 App 按部署根路径解析页面，使用 History API 切换首页、指南、隐私、鸣谢，不重建照片会话；直接访问与刷新仍由静态入口承接。404 同样构建为双语入口。导出结果按照片、设置和当前选择的快照失效，移动底栏根据结果显示直接下载或结果入口。
