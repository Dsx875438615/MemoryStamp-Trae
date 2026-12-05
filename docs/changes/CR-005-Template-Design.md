# CR-005 — 八种水印模板与颜色自定义

- 类型：PRODUCT / TECH / QUALITY；优先级 P0；决策：**APPROVED**（用户 2026-12-03 正式批准，并确认已实际体验、认可模板 V0.3 视觉效果）。
- 基线：`d8dccf5`（CR-004 之后）。实施提交：`dff3ba4`（模板与颜色）、`149210a`（E2E 适配）。
- 实施状态：**IMPLEMENTED（D1-D4 已修复并有针对性自动化证据；D5 字体 / D6 缩略图仍未完成）**。代码已实现八模板 + 颜色自定义 + 结构化字段（`StampTextGroup.field`）；Milestone/Postcard/Retro 语义偏差均通过字段级布局与过滤修正；字体未自托管、模板按钮非真实版式缩略，真机与 64 样本人工复核未测，因此仍不记为完整 VERIFIED。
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
| D5 | §3.4 字体 Lato / Noto Serif / Comic Neue Italic，OFL 1.1、NOTICE、同源按需加载、不做第三方请求 | 字体栈引用了 `Lato`、`"Noto Serif Georgia"`（无效名，疑拼写合并）、`Comic Neue`、`Noto Sans`，但仓库**无任何字体文件**，实际全部回退系统字体；无许可清单 | `templates.ts` 字体常量；`find public -name '*.woff*'` 为空；`docs/DEPENDENCIES.md` 无字体条目 | TM-024 / TM-033 阻塞，视觉与 V0.3 不一致 |
| D6 | §3.5 「8 个可辨识的真实版式缩略图」 | 模板按钮为色块 + 两条示意线，非真实版式缩略 | `EditorPanel.tsx` 模板按钮内 `h-9` 色块 | 属 UI 偏差，非阻塞导出 |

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
| TM-024 | BLOCKED | D5 字体资源缺失，无法验证加载 / 回退一致性 |
| TM-025 | NOT_TESTED | 预览与全尺寸导出换行一致性未测 |
| TM-026 | PARTIAL | 场景 / 模板 / 双语切换由既有 E2E 覆盖；八模板未全量 |
| TM-027 | NOT_TESTED | 批量 3 张不同日期 / 地点在新模板下未复测 |
| TM-028 | VERIFIED | 产品 E2E 100 张 / 4 ZIP × 25 |
| TM-029 | NOT_TESTED | 导出期间改色 / 改模板的快照一致性未测 |
| TM-030 | VERIFIED | 产品 E2E EXIF 往返：日期、OffsetTimeOriginal、方向、GPS 剥离 |
| TM-031 | VERIFIED（G032 范围） | A1 地理 E2E 30/30；G032 预览地点区域墨色像素关闭 480 / 开启 541 / 再关闭 480；正式产品导出 JPEG 地点区域关闭 480、开启 543。人工复核文件：`docs/test-results/g032/geo-location-off.jpg`、`geo-location-on.jpg`；导出保留日期、时区偏移、方向且不含 GPS。此状态仅表示 G032 导出专项通过，不代表 CR-005 整体 VERIFIED |
| TM-032 | NOT_TESTED | 390px 与键盘可达性在颜色区未专项复测 |
| TM-033 | PARTIAL | 同源无第三方请求已验证；字体资源与许可记录缺失（D5） |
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

- 真机（TM-035）、48MP/50MB（TM-034）、人工 64 样本复核（TM-036）、字体许可与资源（TM-024 / TM-033）。
- 既有历史门槛不因本轮关闭：BASE-MOBILE、BASE-HIGHRES、BASE-HEIC、BASE-DEPLOY（Cloudflare）、BASE-LICENSE、UX-031 / UX-032。

## 6. 下一步（修复顺序建议）

1. 修复已登记 VIS-05 Retro 英文月份缺失问题并验证真实日期显示。
2. 决定字体方案：提交 OFL 字体子集 + NOTICE 并修正 `"Noto Serif Georgia"`，或明确降级为系统字体并在 PRD / 验收中改写预期（D5）。
3. 模板按钮改为真实版式缩略（D6）。
4. 补齐 TM-003 / TM-015 / TM-013 / TM-014 / TM-025 / TM-029 / TM-032，以及真机、48MP / 50MB 与 64 样本人工复核。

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

### VIS-05 Retro 日期完整性修复（2026-12-05，待审查）

- **根因**：渲染端从 date group 的本地化 `text` 生成点阵；`drawRetroDate()` 仅渲染字模表中的符号和数字，因此 `June 18, 2026` 中的月份文字丢失。
- **实现**：`StampTextGroup.calendarDate` 携带 `StampSource.effectiveDate` 的本地日历值 `YYYY-MM-DD`。Retro 不再解析显示文本，而是在校验日历日期后输出 `YYYY.MM.DD`。日期没有被 `Date` 或时区转换重新解释。
- **格式依据**：PRD §8.2 / CR-005 §3.2 规定右下角 5×7 点阵日期，未指定分隔符或语言格式；引用的 V0.3 设计文件未在仓库或候选 ZIP 中，因此按用户授权使用兼容字符集的 `YYYY.MM.DD`，不新增日期格式设置。
- **保持项**：只渲染 date 字段；showDate 关闭、日期缺失/无效均不伪造；time-only 被过滤；默认颜色、点阵形态、右下位置、W×H 不变。
- **验收**：单测 32 文件 / 218 项；上海与洛杉矶时区各 218 项；真实 Canvas 327/327（全年月份、单数字月/日、闰日、跨年、中英、横竖及全尺寸/预览）；产品预览与 JPEG 导出实际 E2E 27/27，日期区域平均 RGB 差异 1.63；typecheck、build 均通过。证据及四张实际 Retro JPEG 位于 `docs/test-results/vis-05-retro-20261205/`。
- **状态**：VIS-05 源码及证据未提交，等待审查。A2.1 代码已本地提交；CR-005 整体仍为 IMPLEMENTED。D5/D6 未实施，最终视觉验收待人工确认。后续视觉微调清单见 HANDOVER。
- A4 后续人工复核：Retro 当前字号、边距及复杂背景上的可辨识度；仅登记，不调整点阵样式。

1. 仅八种正式模板；只新增颜色自定义（精选色、任意不透明 #RRGGBB、恢复当前模板默认）；不新增字号 / 字体 / 边框 / 对齐 / 位置 / 透明度等视觉设置。
2. 以方向校正后的短边 S 为基准；底栏为最小高度并随内容增高；除 Retro 叠印外不覆盖、不裁剪、不拉伸主体；不添加品牌 Logo。
3. 旧偏好迁移见 §1.1；不展示重复旧模板；保留其他有效偏好。
4. 颜色按模板分别保存，恢复只清当前；全局作用于批次；导出开始时锁定快照；不保存照片 / GPS / EXIF。
5. 保留 EXIF / HEIC / GPS / 年龄 / 100 张 / 25 张分组 ZIP / 隐私剥离 / 单张直接 JPEG 等全部既有能力。
6. 不得使用原型 HTML 或预渲染蒙版替换生产管线。
