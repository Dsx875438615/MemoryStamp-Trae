# CR-005 — 八种水印模板与颜色自定义

- 类型：PRODUCT / TECH / QUALITY；优先级 P0；决策：**APPROVED**（用户 2026-12-03 正式批准，并确认已实际体验、认可模板 V0.3 视觉效果）。
- 基线：`d8dccf5`（CR-004 之后）。实施提交：`dff3ba4`（模板与颜色）、`149210a`（E2E 适配）。
- 实施状态：**IMPLEMENTED（部分验收）**。代码已实现八模板与颜色自定义并部署，但存在 4 项与 CR 明确的偏差、1 项字体阻塞；在偏差修复前不得记为 VERIFIED / RELEASED。
- 设计依据（随开发包提供，未入库）：`MemoryStamp_CR-005_Template_Design_v1.0.md`、`MemoryStamp_Template_Design_Spec_v0.3.md`、`MemoryStamp_Template_Gallery_v0.3.html`、`MemoryStamp_Template_Samples_v0.3.zip`（64 张 JPEG）、`MemoryStamp_Template_Validation_v0.3.json`。参考文件仅作视觉基准，**未**作为生产代码复制。

## 1. 实施记录

### 1.1 已实现并经自动化验证

- **八模板注册**：`src/features/render/templates.ts` 的 `TEMPLATE_IDS` / `TEMPLATES` 为 `signature`、`gallery`、`instant`、`diary`、`cinema`、`milestone`、`postcard`、`retro`；`kind` 区分 `outer-frame`（7 种）与 `retro-overlay`（1 种）。参数字段按短边 S 百分比定义（`sidePaddingS` / `topPaddingS` / `barMinHeightS` / `fontSizesS` / `paddingYS`）。
- **旧偏好迁移**：`normalizeTemplateId()` 将 `minimal-white→signature`、`warm-diary→diary`、`dark-film→cinema`，未知 / 损坏值回退 `signature`；`normalizePreferences()` 每次加载执行，其他有效偏好（开关、生日、质量、输出语言）保留。`tests/preferences.test.ts` 覆盖。
- **颜色自定义**：外框模板共用 `PALETTE_COLORS`（#FFFFFF、#FFFCF4、#F3E8D8、#E3E4E6、#F3E1DF、#DFE8DC、#DCE7EF、#191919），Retro 使用 `RETRO_PALETTE_COLORS`；`isValidHexColor` 白名单校验；`templateColors: Partial<Record<TemplateId, string>>` 分模板持久化；恢复默认仅删除该模板覆盖项。`EditorPanel.tsx` 提供精选色、原生 `<input type="color">` 与「恢复默认」。
- **文字对比度**：`pickTextColors()` 以 WCAG 相对亮度自动选择深 / 浅文字；`retroStrokeColor()` 生成与字色相反的描边。
- **统一渲染**：`renderStamp.ts` 单入口 `renderStampedPhoto()`，按 `spec.kind` 分派外框布局 / Retro 叠印；外框画布 `W+2L`、`H+T+barHeight`；Retro 保持 `W×H`。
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
| milestone | 1200×1883 | 底栏自适应增高（下限 246，实际 283） |
| postcard | 1260×1858 | 侧 / 顶 30 + 底栏 228（19%） |
| retro | 1200×1600 | 原图尺寸，仅右下角叠印 |

产物：`docs/screenshots/cr005-templates/<template>.jpg` 与同名 `-editor.png`。

## 2. 与 CR 的偏差（必须先修复才能验收）

| # | CR 要求 | 实际实现 | 证据 | 影响 |
|---|---|---|---|---|
| D1 | §3.2 Milestone「年龄数字优先，缺年龄时日期优先」 | 取**第一个 primary**（即日期）当作大数字，年龄变成小字 | `renderStamp.ts` `case 'milestone'`：`groups.find(g => g.role === 'primary')`；`content.ts` 先 push 日期再 push 年龄 | TM-009 失败 |
| D2 | §3.2 Postcard「城市标题优先」 | 日期（primary）成为大标题，地点（secondary）为小字 | `renderStamp.ts` `case 'postcard'` 将 primary 映射 `postcard-title`；`content.ts` 地点固定 secondary | TM-010 失败 |
| D3 | §3.2 Retro「只显示日期」 | primary 文本为「日期 · 时间」（showTime 开启时），或纯时间（showDate 关闭时） | `content.ts` 拼接 ` · ${time}`；`layoutRetro()` 直接取第一个 primary | TM-011 / TM-012 部分失败 |
| D4 | §3.2 建议结构化字段（date / time / age / location / nickname / note / coordinates） | 仍只有 `primary` / `secondary` 两角色，无法表达字段语义 | `StampTextGroup.role` 仅两值 | D1–D3 的共同根因 |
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
| TM-009 | **FAIL** | D1：大数字渲染的是日期而非年龄 |
| TM-010 | **FAIL** | D2：标题渲染的是日期而非城市 |
| TM-011 | PARTIAL | 点阵日期可渲染、W×H=1200×1600 已验；但 showTime 会带入时间（D3） |
| TM-012 | NOT_TESTED | 日期关闭 / 缺失与「其他字段不显示」提示未自动化 |
| TM-013 | NOT_TESTED | Retro→外框切换后字段恢复未测 |
| TM-014 | PARTIAL | `contentEmpty` 保留原图分支存在；双语文案与提示未测 |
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
| TM-031 | VERIFIED | 地理 E2E 25/26（G032 因 signature 双栏不增高底栏而行为变化，非隐私缺陷） |
| TM-032 | NOT_TESTED | 390px 与键盘可达性在颜色区未专项复测 |
| TM-033 | PARTIAL | 同源无第三方请求已验证；字体资源与许可记录缺失（D5） |
| TM-034 | BLOCKED | 无 48MP / 50MB 样本 |
| TM-035 | NOT_TESTED | 无 iPhone Safari / Android Chrome 真机 |
| TM-036 | NOT_TESTED | 64 样本人工视觉复核未执行 |

## 4. 测试证据（本轮实际执行）

| 命令 | 结果 |
|---|---|
| `npx tsc --noEmit` | 0 error |
| `npm test` | 32 文件 / 205 项通过 |
| `node tests/template/e2e.mjs` | **26/26 PASS**，日志 `docs/test-results/template-e2e.txt` |
| `node tests/e2e/product.mjs` | **92/92 PASS**，日志 `docs/test-results/e2e-latest.txt` |
| `node tests/geo/e2e/product.mjs` | **25/26 PASS**（G032 布局行为变化） |
| `npm run docs:check` | PASS |
| `npm run build` | 成功：main 473.55 kB（gzip 156.85 kB） |
| Trae 站点 | `dep_6b111c7b1aecd2d92f457a67` 成功，https://37mvsvy0bnxxvg7sv0f.traesite.cn （仅自己可见） |
| GitHub Pages | 推送 `dff3ba4`、`149210a` 触发 run 47059543667、47060593513 均成功 |

## 5. 未测与阻塞（不得以视觉认可替代）

- 真机（TM-035）、48MP/50MB（TM-034）、人工 64 样本复核（TM-036）、字体许可与资源（TM-024 / TM-033）。
- 既有历史门槛不因本轮关闭：BASE-MOBILE、BASE-HIGHRES、BASE-HEIC、BASE-DEPLOY（Cloudflare）、BASE-LICENSE、UX-031 / UX-032。

## 6. 下一步（修复顺序建议）

1. 为 `StampTextGroup` 增加结构化 `field`（date / time / age / location / nickname / note / coordinates），使 Milestone、Postcard、Retro 可按语义取字段（D1–D4）。
2. Retro 仅取日期字段；关闭日期或无日期时不叠印，并补双语说明「其他字段不会出现在此模板」。
3. 决定字体方案：提交 OFL 字体子集 + NOTICE 并修正 `"Noto Serif Georgia"`，或明确降级为系统字体并在 PRD / 验收中改写预期（D5）。
4. 模板按钮改为真实版式缩略（D6）。
5. 补齐 TM-003（48 张对照）、TM-015（布局矩阵）、TM-012 / 013 / 014 / 025 / 029 / 032。

## 7. 变更要求（摘录自正式 CR）

1. 仅八种正式模板；只新增颜色自定义（精选色、任意不透明 #RRGGBB、恢复当前模板默认）；不新增字号 / 字体 / 边框 / 对齐 / 位置 / 透明度等视觉设置。
2. 以方向校正后的短边 S 为基准；底栏为最小高度并随内容增高；除 Retro 叠印外不覆盖、不裁剪、不拉伸主体；不添加品牌 Logo。
3. 旧偏好迁移见 §1.1；不展示重复旧模板；保留其他有效偏好。
4. 颜色按模板分别保存，恢复只清当前；全局作用于批次；导出开始时锁定快照；不保存照片 / GPS / EXIF。
5. 保留 EXIF / HEIC / GPS / 年龄 / 100 张 / 25 张分组 ZIP / 隐私剥离 / 单张直接 JPEG 等全部既有能力。
6. 不得使用原型 HTML 或预渲染蒙版替换生产管线。
