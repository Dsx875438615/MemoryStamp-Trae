# CR-005 — 八种水印模板与颜色自定义

- 类型：PRODUCT / TECH / QUALITY；优先级 P0；决策：**APPROVED**（用户 2026-12-03 正式批准，并确认已实际体验、认可模板 V0.3 视觉效果）。
- 基线：`d8dccf5`（CR-004 之后）。实施提交：`dff3ba4`（模板与颜色）、`149210a`（E2E 适配）。
- 实施状态：**IMPLEMENTED（D1–D6 均已实施；D5 阶段性自动化验收、D6 浏览器专项与 A4.1 字体缺陷修复有证据，CR-005 整体仍未完成 VERIFIED 验收）**。代码包含八模板、颜色自定义、结构化字段、自托管字体及正式渲染生成的真实缩略图；Milestone/Postcard/Retro 语义按字段处理。A4.1 已修复字体准备与绘制角色分叉及字符回退边界。人工视觉、真机、完整配色/布局矩阵、TM-003 48 样本及发布验收仍未完成。
- 设计依据（随开发包提供，未入库）：`MemoryStamp_CR-005_Template_Design_v1.0.md`、`MemoryStamp_Template_Design_Spec_v0.3.md`、`MemoryStamp_Template_Gallery_v0.3.html`、`MemoryStamp_Template_Samples_v0.3.zip`（64 张 JPEG）、`MemoryStamp_Template_Validation_v0.3.json`。参考文件仅作视觉基准，**未**作为生产代码复制。

## 1. 实施记录

### 1.1 已实现并经自动化验证

- **八模板注册**：`src/features/render/templates.ts` 的 `TEMPLATE_IDS` / `TEMPLATES` 为 `signature`、`gallery`、`instant`、`diary`、`cinema`、`milestone`、`postcard`、`retro`；`kind` 区分 `outer-frame`（7 种）与 `retro-overlay`（1 种）。参数字段按短边 S 百分比定义（`sidePaddingS` / `topPaddingS` / `barMinHeightS` / `fontSizesS` / `paddingYS`）。
- **旧偏好迁移**：`normalizeTemplateId()` 将 `minimal-white→signature`、`warm-diary→diary`、`dark-film→cinema`，未知 / 损坏值回退 `signature`；`normalizePreferences()` 每次加载执行，其他有效偏好（开关、生日、质量、输出语言）保留。`tests/preferences.test.ts` 覆盖。
- **颜色自定义**：外框模板共用 `PALETTE_COLORS`（#FFFFFF、#FFFCF4、#F3E8D8、#E3E4E6、#F3E1DF、#DFE8DC、#DCE7EF、#191919），Retro 使用 `RETRO_PALETTE_COLORS`；`isValidHexColor` 白名单校验；`templateColors: Partial<Record<TemplateId, string>>` 分模板持久化；恢复默认仅删除该模板覆盖项。`EditorPanel.tsx` 提供精选色、原生 `<input type="color">` 与「恢复默认」。
- **文字对比度**：`pickTextColors()` 以 WCAG 相对亮度自动选择深 / 浅文字；`retroStrokeColor()` 生成与字色相反的描边。
- **统一渲染**：`renderStamp.ts` 单入口 `renderStampedPhoto()`，按 `spec.kind` 分派外框布局 / Retro 叠印；外框画布 `W+2L`、`H+T+barHeight`；Retro 保持 `W×H`。
- **结构化字段与模板语义**：`StampTextGroup.field` 标记 date / time / age / location / nickname / note / coordinates；Milestone 只把 age 渲染为大数字，Postcard 只把 location 渲染为大标题，两者其余字段使用辅助字号；Retro 过滤非 date 字段并剥离 ` · 时间`，无日期时不叠印，双语提示明确其他字段不显示。预览与批量导出共用同一过滤入口。
- **i18n**：en / zh `templateLabels` 更新为八模板；新增 `editorColor` 命名空间（title / current / choose / restoreDefault / retroHint）。
- **图示与颜色缩略**：模板按钮以 `defaultColor` 为底色并显示主 / 辅文字色线，选中态 `aria-pressed`。
- **A4.1 字体角色统一（2026-12-06）**：新增 `src/features/render/fontRoles.ts`（`resolveDrawRole` / `resolveDrawFaces`）作为字体准备与绘制的唯一来源，`fontLoader.ts` 与 `renderStamp.ts` 共用；`TemplateSpec.fontFaces` 固化各角色实际加载的 family+style。修复 FONT-01（Instant 日期+备注并存时准备 Comic Neue 却绘制 Lato）、FONT-02（Postcard 地点标题 600 字重准备）、FONT-03（Milestone 复合年龄/无年龄 600）、FONT-04（A 类加载失败显式报错、B 类字形未覆盖系统回退不阻断）。证据 `docs/test-results/a4-1-font-boundary-20261205/`（50/50）与 `a4-1-font-special-20261206/`（105/105）；单测 235/235、产品 E2E 93/93。CR-005 保持 IMPLEMENTED，不将本轮视为整体验收通过。

### 1.2 实际导出尺寸（生产构建，真实 JPEG）

样本 `tests/fixtures/sample-date-gps-orientation6.jpg`（解码后 1200×1600），由 `tests/template/e2e.mjs` 逐模板导出：

| 模板 | 输出尺寸 | 与公式对照 |
|---|---|---|
| signature | 1200×1750 | 侧 0，底栏 150（12.5% S） |
| gallery | 1380×1900 | 侧 90 + 顶 90 + 底栏 210（17.5%） |
| instant | 1284×1912 | 侧 / 顶 42 + 加厚底栏 270（22.5%） |
| diary | 1200×1792 | 底栏 192（16%） |
| cinema | 1200×1858 | 顶 78（6.5%）+ 底栏 180（15%） |
| milestone | 1200×1846 | 无年龄时日期按辅助字号排版，底栏为下限 246（20.5% S） |
| postcard | 1260×1858 | 侧 / 顶 30 + 底栏 228（19%） |
| retro | 1200×1600 | 原图尺寸，仅右下角叠印 |

产物：`docs/screenshots/cr005-templates/<template>.jpg` 与同名 `-editor.png`。

## 2. 与 CR 的偏差（必须先修复才能验收）

| # | CR 要求 | 实际实现 | 证据 | 影响 |
|---|---|---|---|---|
| D1 | §3.2 Milestone「年龄数字优先，缺年龄时日期优先」 | ✅ 已修复：只取 `field==='age'` 作为大数字；无年龄时日期与其他字段均用辅助字号 | `renderStamp.ts` Milestone 分支；`templates.ts` 明确 number / unit / secondary 字号；`tests/layout.test.ts` 直接断言有/无年龄两种布局 | TM-009 VERIFIED |
| D2 | §3.2 Postcard「城市标题优先」 | ✅ 已修复：只取 `field==='location'` 作为大标题；无地点时日期不再占用标题字号 | `renderStamp.ts` Postcard 分支；`templates.ts` 明确 title / secondary 字号；`tests/layout.test.ts` 直接断言有/无地点两种布局 | TM-010 VERIFIED |
| D3 | §3.2 Retro「只显示日期」 | ✅ 已修复：预览与导出先过滤为非 date 字段不进入 Retro，再剥离日期的 ` · 时间` 后缀；time-only / 无日期不叠印；双语提示已补 | `filterGroupsForTemplate()`、`layoutRetro()`；`tests/stampContent.test.ts` 与 `tests/layout.test.ts`；en / zh `editorColor.retroHint` | TM-011 / TM-012 VERIFIED |
| D4 | §3.2 建议结构化字段（date / time / age / location / nickname / note / coordinates） | ✅ 已修复：`StampTextGroup.field` 表达语义，`role` 仅保留文字层级；date + time 仍合并为一个 date group 以维持 Signature 既有单行布局 | `layout.ts`、`content.ts`；`tests/stampContent.test.ts` 断言字段序列及 time-only | D1–D3 的共同根因已解除 |
| D5 | §3.4 字体 Lato / Noto Serif / Comic Neue Italic，OFL 1.1、NOTICE、同源按需加载、不做第三方请求 | 历史发现：字体栈曾引用无效名、无自托管文件；A2.2 已实施 D5，A3 补正异步响应统计并记录字重匹配 | `fontLoader.ts`；`src/features/render/fonts/`；发布 `public/fonts/`；`DEPENDENCIES.md`；A3 字体报告 | 已实施，自动化阶段验收通过；最终视觉/真机待审 |
| D6 | §3.5 「8 个可辨识的真实版式缩略图」 | ✅ 已实施：选择器使用生产渲染引擎和 D5 字体准备生成静态中英缩略图；保留默认设计及模板选择行为 | `public/template-thumbnails/`、`tests/template-thumbnails/generate.mjs`、D6 根/子路径 E2E 45/45 | 已实施；自动化阶段验收通过，CR 整体仍 IMPLEMENTED |

## 3. 验收矩阵（TM-001–036）

状态口径：VERIFIED 有自动化或可复现证据；PARTIAL 代码已实现但关键分支未测；NOT_TESTED 未执行；BLOCKED 受环境或前置条件阻塞；FAIL 实测不符。

| ID | 状态 | 证据 / 说明 |
|---|---|---|
| TM-001 | VERIFIED | 模板 E2E：8 个 `template-*` 按钮、默认 `signature`、英文默认（i18n 单测） |
| TM-002 | VERIFIED | 模板 E2E：warm-diary→diary、dark-film→cinema、未知→signature、非法颜色丢弃 |
| TM-003 | PARTIAL | 仅 1 张样本 × 8 模板 × 英文导出；CR 要求 3 样本 × 8 × 中英 = 48 张，未做 |
| TM-004 | PARTIAL | 双栏与简化分支存在，缺「单字段 / 文字相撞」自动化 |
| TM-005 | PARTIAL | 尺寸 1380×1900 已验证；视觉对照未做 |
| TM-006 | PARTIAL | 尺寸 1284×1912 已验证；手写短句视觉未做 |
| TM-007 | PARTIAL | 尺寸 1200×1792 已验证；斜体 / 竖线视觉未做 |
| TM-008 | PARTIAL | 尺寸 1200×1858 已验证；字幕观感未做 |
| TM-009 | VERIFIED | 布局单测：S=1200 时 age 数字 152px，单位 / 日期 54px；无 age 时日期与地点均 54px |
| TM-010 | VERIFIED | 布局单测：S=1200 时 location 标题 94px、其余字段 43px；无 location 时日期与年龄均 43px |
| TM-011 | VERIFIED | `layoutRetro()` 单测剥离时间后缀；模板 E2E 验证 W×H=1200×1600 |
| TM-012 | VERIFIED | 过滤单测覆盖非日期字段与无 date；布局单测覆盖 time-only 不叠印；en / zh 均明确其他字段不显示 |
| TM-013 | NOT_TESTED | Retro→外框切换后字段恢复的真实 UI 路径未专项自动化 |
| TM-014 | PARTIAL | Retro `contentEmpty` 已有布局单测，双语提示已补；无日期预览 / 导出 UI 分支未专项复测 |
| TM-015 | NOT_TESTED | 400 组布局矩阵未执行 |
| TM-016 | PARTIAL | 方向 6 已验（1200×1600）；8 方向含镜像未覆盖 |
| TM-017 | VERIFIED | 7 种外框尺寸与 `W+2L / H+T+bar` 公式一致 |
| TM-018 | PARTIAL | Retro 尺寸保持已验证；像素级「仅日期区域变化」未测 |
| TM-019 | PARTIAL | 透明 PNG / HEIC 属既有回归，新模板未逐一复测 |
| TM-020 | PARTIAL | 色板与自动对比度已实现；96 组合 ≥4.5:1 未量化 |
| TM-021 | PARTIAL | 非法 HEX 被丢弃、精选色即时生效已验证；原生取色器交互未测 |
| TM-022 | VERIFIED | 跨模板隔离、恢复默认、刷新持久化、非法颜色回退均通过 |
| TM-023 | PARTIAL | 布局与颜色解耦（颜色只参与取字色 / 填充），未做改色前后尺寸比对 |
| TM-024 | VERIFIED | A2.2/A3：字体加载状态、字重精确/近似报告、失败错误、重载后恢复、预览/导出一致性、Instant note 字体角色匹配及 CJK fallback 检查；105/105 字体浏览器专项 |
| TM-025 | NOT_TESTED | 预览与全尺寸导出换行一致性未测 |
| TM-026 | PARTIAL | 场景 / 模板 / 双语切换由既有 E2E 覆盖；八模板未全量 |
| TM-027 | NOT_TESTED | 批量 3 张不同日期 / 地点在新模板下未复测 |
| TM-028 | VERIFIED | 产品 E2E 100 张 / 4 ZIP × 25 |
| TM-029 | NOT_TESTED | 导出期间改色 / 改模板的快照一致性未测 |
| TM-030 | VERIFIED | 产品 E2E EXIF 往返：日期、OffsetTimeOriginal、方向、GPS 剥离 |
| TM-031 | VERIFIED（G032 范围） | A1 地理 E2E 30/30；G032 预览地点区域墨色像素关闭 480 / 开启 541 / 再关闭 480；正式产品导出 JPEG 地点区域关闭 480、开启 543。人工复核文件：`docs/test-results/g032/geo-location-off.jpg`、`geo-location-on.jpg`；导出保留日期、时区偏移、方向且不含 GPS。此状态仅表示 G032 导出专项通过，不代表 CR-005 整体 VERIFIED |
| TM-032 | NOT_TESTED | 390px 与键盘可达性在颜色区未专项复测 |
| TM-033 | VERIFIED | 同源字体请求、公开 NOTICE、完整 OFL、逐资源版本/来源/SHA-256 清单均已核实；子路径 URL 实测通过 |
| TM-034 | BLOCKED | 无 48MP / 50MB 样本 |
| TM-035 | NOT_TESTED | 无 iPhone Safari / Android Chrome 真机 |
| TM-036 | NOT_TESTED | 64 样本人工视觉复核未执行 |

## 4. 测试证据（本轮实际执行）

| 命令 | 结果 |
|---|---|
| `npx tsc --noEmit` | 0 error |
| `npx vitest run tests/layout.test.ts tests/stampContent.test.ts tests/i18n.test.ts` | **27/27 PASS**，含 D1-D3 布局与字段过滤专项 |
| `npm test` | 32 文件 / **211 项通过** |
| `node tests/template/e2e.mjs` | **26/26 PASS**，日志 `docs/test-results/template-e2e.txt` |
| `node tests/e2e/product.mjs` | **92/92 PASS**，日志 `docs/test-results/e2e-latest.txt` |
| `node tests/geo/e2e/product.mjs` | **25/26 PASS**（G032 布局行为变化） |
| `npm run docs:check` | PASS |
| `npm run build` | 成功：main 477.39 kB（gzip 158.03 kB） |
| A1 `npm run test:tz` | Asia/Shanghai 与 America/Los_Angeles 各 211/211 PASS |
| A1 模板 / 产品 E2E | Chrome：模板 26/26、产品 92/92 PASS；模板脚本支持 `E2E_BROWSER_CHANNEL` |
| A1 地理 E2E | Chrome 30/30 PASS；G032 预览/最终 JPEG 开关对照：关闭 480 / 开启 543 / 再关闭 480；JPEG 证据见 `docs/test-results/g032/` |
| G032 图片人工复核 | 用户审查确认开启/关闭地点输出图符合验收；不代替其他 CR-005 视觉矩阵验收 |
| A1 依赖审计 | 完整依赖 8 项（2 Critical/3 High/3 Moderate），生产依赖 1 Moderate；原始 JSON `docs/test-results/npm-audit-20261205.json` 与 `npm-audit-production-20261205.json`。不代表漏洞已修复 |
| Trae 站点 | `dep_6b111c7b1aecd2d92f457a67` 成功，https://37mvsvy0bnxxvg7sv0f.traesite.cn （仅自己可见） |
| GitHub Pages（此前实施） | 推送 `dff3ba4`、`149210a` 触发 run 47059543667、47060593513 均成功；本轮 D1-D4 修复的部署结果以提交后的实际 run 为准 |

### D1–D4 后续事实记录（A1）

`StampTextGroup.field` 已承载 date / time / age / location / nickname / note / coordinates，`role` 仅表达 primary / secondary 排版层级。D1–D4 已实施并有单测证据；ARCHITECTURE 旧称“没有结构化字段、语义偏差未解”已过时。A1 G032 修复预览地点解析开关；A1 整体尚未关闭。

### 后续视觉还原验收（最初登记，后续由 A2.1 处理 VIS-01–04）

人工复核 G032 Signature 导出图时登记：日期与地点字号偏小、日期靠近左边缘、左右文字垂直对齐不一致、底栏空间利用率偏低。后续核查字号计算、短边 S 比例、Canvas 缩放与布局坐标；此为待验收记录，不改变已批准设计、不属于本轮修复，D5/D6 仍未实施。

## 5. 未测与阻塞（不得以视觉认可替代）

- 真机（TM-035）、48MP/50MB（TM-034）、64 样本人工视觉复核（TM-036）、完整布局/配色矩阵与 CR-005 整体验收仍未完成；D5/D6 只表示实现和已记录的自动化范围通过。
- 既有历史门槛不因本轮关闭：BASE-MOBILE、BASE-HIGHRES、BASE-HEIC、BASE-DEPLOY（Cloudflare）、BASE-LICENSE、UX-031 / UX-032。

## 6. 下一步（修复顺序建议）

1. 执行 A4 视觉精修与复核（Diary 装饰线/安全边距、Gallery 辅助文字、Instant 手写质感、Retro 字号/边距/对比度及正式字体后的微调）；仅按后续批准范围修改。
2. 补齐 TM-003 的 48 样本、TM-015 的 400 组布局、TM-020 完整配色对比度矩阵及其他 PARTIAL / NOT_TESTED 项。
3. 执行 A5 真实照片人工视觉复核；完成 TM-034/TM-035/TM-036 真机、48MP/50MB 与 64 样本验收。
4. 继续核验性能预算、大型构建块、在线 CI 与正式部署；这些工作不由本地测试或静态构建替代。

## 7. 变更要求（摘录自正式 CR）

### SEC-01 / A2.1 后续记录（2026-12-05）

- A1 G032 开/关 JPEG 已人工复核通过，A1 已于本地提交 `f61c875`、`6882c8c`、`8192882`；不再标记为待提交或待 JPEG 对照。G032 的 App.tsx 改动位于 `buildStampNotices` 通知构造路径，用真实 `settings.showLocation` 控制通知中的地点状态；不应描述为生产水印文字渲染链路的根因修复。
- SEC-01 将生产依赖 fflate 精确升级至 0.8.3；生产 audit 0 项，完整依赖 audit 仍有 7 项开发依赖告警。升级后 JSON：`docs/test-results/npm-audit-sec01-post-20261205.json`、`docs/test-results/npm-audit-production-sec01-post-20261205.json`；升级前 JSON 原样保留。
- 初始 A2.1 视觉待办包括 VIS-01 `roleFont` / `createMeasure` / `ctx.font` CSS 字号合法性；VIS-02 外框照片变换矩阵是否包含 `layout.photoRect` 位移；VIS-03 Signature 外框边距与底栏文字水平内边距耦合；VIS-04 主辅文字垂直对齐与分栏。后续实施与当前证据见下方“A2.1 候选补丁合并与正式项目验证”。

### A2.1 候选补丁合并与正式项目验证（2026-12-05）

- SEC-02 父提交：`29d3cc2`。候选补丁通过当前树 `git apply --check` 后应用；A2.1 尚未提交，CR-005 仍为 IMPLEMENTED。
- VIS-01：`roleFontSize()` 产生合法正字号；`canvasFont()` 将字号写入 CSS font shorthand；`createMeasure()` 与实际 `ctx.font` / `fillText()` 使用相同字号。Canvas 检查验证真实 measure/fill 字体一致。
- VIS-02：正式照片 `setTransform()` 同时应用 EXIF 方向矩阵和 `layout.photoRect.x/y` 位移；真实 Canvas 检查覆盖 EXIF 1–8 的四角色块位置及外框边界。
- VIS-03：新增独立 `textPaddingXS`；Signature 文本采用短边 S 的 3% 安全留白，照片仍保持无外框定位，文本留白不再借用照片边框参数。3% 是实现值，不是新增长期产品设置。
- VIS-04：Signature 双栏块按公共底栏居中，地点右对齐，分隔线作为独立装饰矩形；单栏、长文本、缺失字段及文本边界纳入真实 Canvas 检查。其他模板布局也纳入实际字体边界和长文本渲染检查。
- 当前工作区正式验证：Node v24.14.1 / Windows / 系统 Chrome 158.0.8127.88；typecheck PASS，`npm test` 32 files / 214 PASS，build PASS（2,043.93 kB chunk warning），Canvas 专项 267/267，产品 E2E 92/92，地理 E2E 30/30，模板 E2E 26/26。CI 未运行。
- 正式渲染模块输出的合成照片 JPEG、英文/中文横版对照图、HTML 画廊位于 `docs/test-results/a21-formal-20261205-final/`。包含 8 模板 × 2 语言 × 2 方向 × 常规/长文本（64 张）。尚待人工视觉确认；自动渲染验收不替代真机、EXIF 专项或正式发布验收。
- VIS-05 已复现且仅登记：Retro 英文 `June 18, 2026` 在最终 JPEG 中缺少月份，只显示 `18 2026`；样本 `retro-en-landscape-normal-after.jpg`。本轮没有修改 Retro 字符过滤。
- D5、D6 未实施；CR-005 继续 IMPLEMENTED，不标记 VERIFIED / RELEASED。A2.1 待独立审查及人工视觉确认。

### VIS-05 Retro 日期完整性修复（2026-12-05，已提交并通过功能人工验收）

- **根因**：渲染端从 date group 的本地化 `text` 生成点阵；`drawRetroDate()` 仅渲染字模表中的符号和数字，因此 `June 18, 2026` 中的月份文字丢失。
- **实现**：`StampTextGroup.calendarDate` 携带 `StampSource.effectiveDate` 的本地日历值 `YYYY-MM-DD`。Retro 不再解析显示文本，而是在校验日历日期后输出 `YYYY.MM.DD`。日期没有被 `Date` 或时区转换重新解释。
- **格式依据**：PRD §8.2 / CR-005 §3.2 规定右下角 5×7 点阵日期，未指定分隔符或语言格式；引用的 V0.3 设计文件未在仓库或候选 ZIP 中，因此按用户授权使用兼容字符集的 `YYYY.MM.DD`，不新增日期格式设置。
- **保持项**：只渲染 date 字段；showDate 关闭、日期缺失/无效均不伪造；time-only 被过滤；默认颜色、点阵形态、右下位置、W×H 不变。
- **验收**：单测 32 文件 / 218 项；上海与洛杉矶时区各 218 项；真实 Canvas 327/327（全年月份、单数字月/日、闰日、跨年、中英、横竖及全尺寸/预览）；产品预览与 JPEG 导出实际 E2E 27/27，日期区域平均 RGB 差异 1.63；typecheck、build 均通过。证据及四张实际 Retro JPEG 位于 `docs/test-results/vis-05-retro-20261205/`。
- **状态**：VIS-05 源码与测试已本地提交 `b8c33bf`；样本 JPEG 与 JSON 证据保留在工作区。用户已人工检查四张中英文横竖样本，日期完整性验收通过。CR-005 整体仍为 IMPLEMENTED；最终视觉验收待完成。后续视觉微调清单见 HANDOVER。
- A4 后续人工复核：Retro 当前字号、边距及复杂背景上的可辨识度；仅登记，不调整点阵样式。

### D5 字体系统正式实施（A2.2，2026-12-05，待独立及人工视觉审查）

- **状态**：D5 已实施并完成本地自动化验收；CR-005 整体仍为 IMPLEMENTED，不标记 VERIFIED/RELEASED。D6 模板真实缩略图未实施。A2.2 尚未提交。
- **字体与授权**：Lato（400/700）、Noto Serif（normal/italic 400–700）、Comic Neue（italic 400）、Noto Sans SC（variable 100–900）、Noto Serif SC（400/700）；各字体目录含完整 SIL Open Font License 1.1 文本。二进制取自 Google Fonts 官方 CSS/API 分发，仓库源标识 `google/fonts` commit `4662aa00aa3cbe69de11428b65ead922c2ab9683`，版本段分别 v25 / v33 / v9 / v41 / v36。未做格式转换或项目字符子集裁剪。逐资产源 URL、SHA-256、许可 SHA-256、字重、样式及体积见 `docs/test-results/d5-font-system-20261205-final/font-assets-manifest.json`。
- **体积及分片**：223 个 WOFF2，共 11,641,704 字节。Noto Sans SC 101 文件 / 4,500,544 B；Noto Serif SC 101 文件 / 6,030,988 B；CJK 使用上游 unicode-range 分片。全量分片占静态构建约 11.64 MB，但非首屏全量下载。原始 D5 统计因异步监听尚未收齐响应而少计；A3 修正后 body / 浏览器 `transferSize` 分列：Signature 198,124/199,324 B，Gallery 266,600/267,800 B，Instant 749,888/754,088 B，Diary 1,033,596/1,038,696 B，Cinema 198,124/199,324 B，Milestone 与 Postcard 各 221,164/222,664 B，Retro 0/0 B；全部新鲜测试上下文缓存命中为 0。完整原始响应在 `docs/test-results/a3-font-audit-20261205-final-retry/font-e2e-results.json`。样本为每模板测试会话累计，并非单照片稳定首次下载量。项目未定义字体性能预算，本轮未调整预算。
- **实现策略**：`fontLoader.ts` 按模板字体角色、字段和文字脚本动态导入本地字体 CSS，通过 `document.fonts.load()` 并检查返回 face 的状态，再运行 `measureText`/绘制。预览与导出共享规则；组件异步预览可取消，批量导出使用固定设置快照；模块级请求缓存避免重复加载。加载失败明确停止当前预览/导出并报错，不静默切换字体。Instant 中文使用 Noto Sans SC 无衬线回退；没有新增字体选择设置。Retro 不载入普通 Web 字体。
- **字重与覆盖**：浏览器实测 Lato 500→静态 400、Lato 600→700，Comic Neue 500→400，Noto Serif SC 500→400；这些是最近可用匹配，测试报告不称其为精确匹配。Noto Serif 500 与 Noto Sans SC 字重在可变范围内精确。Instant 中文检查 Comic Neue italic 与 Noto Sans SC 汉字 face loaded；Diary 中文检查 Noto Serif SC 主字体和 Noto Sans SC 辅助字体均已加载，并生成 Canvas JPEG。Noto Serif SC 没有独立斜体文件，Diary 中文斜体由浏览器合成。SC 分片之外的繁体、日文与生僻字符保留输入并由系统 fallback；真实 iOS/Android/Safari 覆盖待实机验证。
- **验收证据**：Node v24.14.1 / Windows / Chrome 158.0.8127.88；`npm run typecheck`、root/subpath `npm run build`、`npm test`（224/224）、修正后的字体/Canvas E2E（105/105）、产品 E2E（93/93）、地理 E2E（30/30）、模板 E2E（29/29）、`npm run docs:check` 通过。另以 `/MemoryStamp-Trae/` 挂载实际构建产物验证字体 URL 子路径及同源，无页面错误。原始 D5 视觉样本在 `docs/test-results/d5-font-system-20261205-final/`；修正网络数据与 Instant 短句字体角色回归在 `docs/test-results/a3-font-audit-20261205-final-instant-note/font-e2e-results.json`。NOTICE、许可证、SHA 清单已复制入 `public/fonts/` 发布资源。Safari/iPhone/Android、CI、正式部署及人工视觉确认未执行。

### A3 D5 收尾与 D6 真实模板缩略图（2026-12-05，D6 待独立审查）

- **D5 提交**：`868fe84`（`feat(render): 实现自托管字体及统一渲染就绪机制`）、`341a99c`（`test(render): 补齐字体加载证据与跨语言验收`）、`e448bc4`（`fix(render): 对齐Instant备注字体准备与布局角色`）。A3 校正字体响应异步统计，区分完整 response body、`PerformanceResourceTiming.transferSize` 和缓存命中；保留原始 D5 JSON。Lato 500→400、600→700、Comic Neue 500→400、Noto Serif SC 500→400 明确标注最近字重匹配，不称精确匹配。Instant 中文主文案和 Diary 中文字体、混排、失败恢复通过补测。
- **缩略图实现**：`tests/template-thumbnails/generate.mjs` 使用 `resolveStampContent()`、`prepareTemplateFonts()` 与 `renderStampedPhoto()` 生成 8 模板 × 中英文共 16 张默认配色静态 JPEG，长边 320px。Milestone 主显年龄、Postcard 主显地点、Instant 主显纪念短句，Retro 保留完整数字日期；样片使用可复现合成画面。UI 使用 `object-contain`、本地化模板名、`aria-pressed`/键盘焦点；图片失败时保留模板名和选择操作。根路径与子路径均通过 `BASE_URL` 加载。打开缩略图不触发无关字体请求。
- **资源证据**：英文 54,210 B，中文 54,144 B，总计 108,354 B（低于每语言 200KB 建议）。`public/template-thumbnails/manifest.json` 记录模板 ID、语言、结构化输入、源/输出尺寸、字节、SHA-256、字体族、渲染提交、Node 与 Chrome 版本。正式产品截图、HTML 画廊、总览 JPEG、6 张 3000×4000 高清样本及底栏对照图位于 `docs/test-results/d6-template-thumbnails-20261205/`；真实编辑器截图和真实 Canvas 输出均基于合成照片。
- **测试结果**：Windows / Node v24.14.1 / Chrome 158.0.8127.88；`npm run typecheck` PASS，`npm test` 224/224，`npm run build` 根路径与 `VITE_BASE_PATH=MemoryStamp-Trae npm run build` 子路径均 PASS，模板 E2E 29/29，产品 E2E 93/93，D6 根路径 45/45、子路径 45/45，字体 Canvas 105/105、地理 E2E 30/30。模板按钮及图像解码、中英图切换、键盘与选中态、预览照片/颜色控件、移动无溢出、资源同源/无第三方、无额外字体下载、失败回退均有专项断言。`npm run docs:check` 在本轮文档变更后待最终执行。约 2.04 MB 构建块警告仍存在。
- **范围与状态**：D5 已提交并阶段性自动化验收通过；D6 已实施但未提交、未推送、未部署，等待独立审查。CR-005 继续 IMPLEMENTED。A4 视觉精修、400 组布局及完整配色、A5 真实照片人工视觉复核、TM-003 完整 48 样本、真机、48MP/50MB/高清批量、性能预算、在线 CI 和生产部署仍待后续；本地视口及合成图不替代这些验收。

1. 仅八种正式模板；只新增颜色自定义（精选色、任意不透明 #RRGGBB、恢复当前模板默认）；不新增字号 / 字体 / 边框 / 对齐 / 位置 / 透明度等视觉设置。
2. 以方向校正后的短边 S 为基准；底栏为最小高度并随内容增高；除 Retro 叠印外不覆盖、不裁剪、不拉伸主体；不添加品牌 Logo。
3. 旧偏好迁移见 §1.1；不展示重复旧模板；保留其他有效偏好。
4. 颜色按模板分别保存，恢复只清当前；全局作用于批次；导出开始时锁定快照；不保存照片 / GPS / EXIF。
5. 保留 EXIF / HEIC / GPS / 年龄 / 100 张 / 25 张分组 ZIP / 隐私剥离 / 单张直接 JPEG 等全部既有能力。
6. 不得使用原型 HTML 或预渲染蒙版替换生产管线。
