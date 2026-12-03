# 当前交接

## 2026-12-03 CR-005 八模板与颜色（最新）

- 用户 2026-12-03 正式批准 CR-005，并确认已实际体验、认可模板 V0.3 视觉效果；范围限定为八模板 + 颜色自定义，不新增字号/字体/边框/对齐/位置设置。
- 实施提交：`dff3ba4`（八模板、颜色、迁移与 i18n）、`149210a`（产品 E2E 适配）；均已推送 `origin/main`，GitHub Pages run `47060593513` 成功。
- 核心文件：`src/features/render/templates.ts`（注册中心、色板、`normalizeTemplateId`、`pickTextColors`）、`renderStamp.ts`（统一 Canvas 管线，外框 7 种 + Retro 叠印）、`src/features/settings/preferences.ts`（`templateColors` 白名单持久化）、`EditorPanel.tsx`（颜色区）、`en.json` / `zh.json`。
- 实际导出尺寸已实测：signature 1200×1750、gallery 1380×1900、instant 1284×1912、diary 1200×1792、cinema 1200×1858、milestone 1200×1883、postcard 1260×1858、retro 1200×1600（样本解码 1200×1600）。
- 测试：`tests/template/e2e.mjs` 26/26（日志 `docs/test-results/template-e2e.txt`，样本图 `docs/screenshots/cr005-templates/`）、产品 E2E 92/92、地理 E2E 25/26、单测 205/205、`docs:check` PASS、构建成功。
- **未完成 / 必须先修复**（详见 [CR-005 §2–§3](changes/CR-005-Template-Design.md)）：
  1. Milestone 把日期当大数字（应年龄优先）；
  2. Postcard 把日期当标题（应城市优先）；
  3. Retro 在 showTime 开启时会叠印时间（应只显示日期），且缺「其他字段不显示」说明；
  4. 根因：`StampTextGroup` 仍只有 primary/secondary，缺结构化字段；
  5. 字体未自托管、无许可清单，`"Noto Serif Georgia"` 为无效字体名；
  6. 模板按钮是色块示意，非真实版式缩略。
- 因此 TEMPLATE-005 记为 IMPLEMENTED，**不是** VERIFIED / RELEASED；TM-034–036 与真机仍未测。
- 恢复步骤：`npm ci` → `npm run build` → `node tests/template/e2e.mjs`；修复 D1–D4 后重跑模板专项与产品/地理 E2E。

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
