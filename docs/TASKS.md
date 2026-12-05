# MemoryStamp 任务与进展

- 更新日期：2026-12-05
- 版本：V1.0.0（含 CR-003 GPS 离线地点、CR-004 产品 UI 与交互优化、CR-005 八模板与颜色自定义）

## 历史基线：原报告已完成（未在本轮重跑）

| 阶段 | 内容 | 状态 | 证据 |
|---|---|---|---|
| 0 | 项目骨架、Vite + React + TS + Tailwind、构建与测试脚本 | 完成 | `npm run build`、`npm test` |
| 1 | 单张 JPG/PNG 闭环：EXIF → 方向 → 底部信息条 → JPEG → 回读 | 完成 | E2E S1、S2、S3、S5；单测 |
| 2 | HEIC/HEIF 解码、方向与兼容性提示 | 完成（Chromium WASM）；Safari 实机未验证 | E2E S6；`tests/heic.test.ts` |
| 3 | 100 张批量、分组 ZIP、内存与隐私 | 完成 | E2E S7、S9 |
| 4 | 正式英文首页、编辑工作台、响应式 | 完成 | 首页/工作台截图；E2E S0/S8 |
| 5 | 单张/全局字段、宝宝年龄、三种模板 | 完成 | 单测年龄边界；E2E S1/S2/S8 |
| 6 | 批量下载、隐私保护、元数据回读 | 完成 | E2E S7/S9；Node 二次解析 |
| 7 | 帮助页、隐私页、SEO、静态构建、GitHub Pages 部署 | 完成 | 线上地址线上 E2E 91/91；本地根路径/子路径各 91/91 |
| 8 | 英文产品化与移动端优先 | 完成 | 390×844 E2E；截图 |

## 历史基线新增 / 修改（相对 0.3.0 PoC）

- 新增 HEIC 解码：原生优先、WASM 懒加载、HEIF Exif item 提取。
- 新增宝宝年龄日历算法与边界测试。
- 新增英文日期/时间格式、三种模板英文文案。
- 新增 100 张批量导入、有限并发队列、25 张分组 ZIP、文件名去重。
- 新增仅偏好持久化；照片、EXIF、GPS 不写 localStorage。
- 新增英文首页、照片工作台、帮助页、隐私页、SEO 元数据与 JSON-LD。
- 新增移动端固定创建栏、横向缩略图、预览优先布局。
- 重写 E2E 为产品级 91 项检查，覆盖原 PoC 全部技术断言并扩展 HEIC/批量/移动端。
- 移除 PoC 测试页面与旧 E2E；不影响已验证的底层图片处理架构。
- 2026-12-01 GPS 专项：新增离线地点数据、Geo Worker、地点状态机、批量建议、导出保护与专项测试；183/183 单测、91/91 产品 E2E、25/25 地理 E2E，已部署 GitHub Pages 与 Trae 站点。

## 历史基线待办 / 未验证（不标记为完成）

| 项目 | 原因 | 下一步 |
|---|---|---|
| iPhone Safari 实机验收 | 沙箱无真机 | 按 TEST_CASES 第 5 节手动执行 |
| Android Chrome 实机验收 | 沙箱无真机 | 同上 |
| Safari 原生 HEIC 路径 | 无 Safari 环境 | 真机打开 HEIC，检查是否走原生解码 |
| Edge 单独验收 | 未单独运行 | 手动跑一次核心流程 |
| Cloudflare Pages 线上部署 | 未提供账号 / Token | 用 `npm run build` + `dist` 部署并复跑 E2E |
| 48MP / 50MB 单张与 100 张高清 | 测试样本为 640×480 | 真机 + 高清样本压力测试 |

## 历史 V1.0 范围外（当时未开始；当前以 PRD/CR 为准）

账号、支付、云存储、跨设备同步、AI 生成、PDF 相册、地图逆地理编码、视频、成长拼图。后续新增需重新评估成本、隐私与 PRD。


## 当前任务索引（2026-12-01 实际合并后）

状态：TODO / IN_PROGRESS / BLOCKED / IMPLEMENTED / VERIFIED / RELEASED。历史报告不自动等于本轮 VERIFIED。批准状态见 CR 索引。

| ID | 优先级 | 任务 / 依赖 | 状态 | 验收或证据 |
|---|---|---|---|---|
| WF-001 | P0 | CR-001 文档治理合并至真实工作区 | IMPLEMENTED | overlay 21 文件逐文件合并；`npm run docs:check` 通过；提交后由 WORKFLOW_VALIDATION 记录推送 |
| WF-002 | P1 | 精简上下文导出及自动校验；依赖 WF-001 | VERIFIED | `scripts/context-export.mjs`、`npm run context:export`；白名单 + MANIFEST + 脱敏拒绝；`tests/contextExport.test.ts` 3/3；语义演练 WF-05/06/08/09 仍未测 |
| I18N-PLAN | P0 | 中英文国际化；CR-002 | RELEASED | `2542870` 已发布双语 UI；`597d408` 作为 CR-004 前置补齐 I18N-011 输出语言开关并安全保存，24 项全部 VERIFIED；`tests/i18n.test.ts` 5/5、`tests/outputLang.test.ts` 4/4 |
| I18N-DICT | P1 | 双语键集 / 空值 / 插值一致性自动校验（I18N-019） | VERIFIED | `tests/i18n.test.ts` 纳入 `npm test`；CR-004 新增 `scene` / `hero` / `app` / `editor` / `export` 命名空间后键集仍一致；204/204 通过 |
| SORT-PHOTOS | P1 | PRD §6.2 照片列表排序（导入 / 日期升降 / 无日期靠后） | VERIFIED | `src/features/import/sortPhotos.ts` + App 选择入口；`tests/sortPhotos.test.ts` 3/3 |
| TZ-CROSS | P1 | `test:tz` 跨平台命令；Windows 下原 `TZ=...` 语法失败 | VERIFIED | `scripts/run-tz.mjs`；Asia/Shanghai 与 America/Los_Angeles 各 196/196 |
| GPS-PLAN | P1 | GPS 离线地点识别专项；CR-003 | RELEASED | 全量数据、PoC、集成、26 地理 E2E；GitHub Pages 与 Trae 站点已部署；单测总数现为 196/196 |
| GPS-DATA | P1 | GeoNames 双库数据、许可与选型 | VERIFIED | cities5000 选定；gzip 4.77 MiB；国家错误 0；见 GPS_FEASIBILITY/GPS_DATA_SOURCES |
| GPS-INTEG | P1 | Worker、建议/手工/开关/批量/导出 | VERIFIED | 根路径、子路径、线上地理 E2E 25/25；导出无 GPS |
| GPS-DEVICE | P1 | 真机与跨浏览器 GPS 验收 | TODO | G047–G050；需 iPhone/Android、Safari/Edge 与手机性能 |
| BASE-MOBILE | P0 | iPhone/Android、原生 Safari HEIC、Edge | TODO | TEST_CASES §5；需真实设备 |
| BASE-HIGHRES | P0 | 48MP/50MB、100 张高清与内存 | TODO | T025、原 PRD、FEASIBILITY §8；现有批量仅 640×480 |
| BASE-HEIC | P1 | 分离公网首次下载与解码耗时，优化体验 | TODO | e2e-online.txt 73,311 ms；目标先测后定，不降低原阈值 |
| BASE-GAP | P0 | 核对并修复 PRD/实现差异：单张直接 JPEG、日期排序、取消流程、偏好和隐私文字、OffsetTimeOriginal | VERIFIED | 用户 2026-12-01 确认按 PRD 执行：单张直接下载 JPEG（多张仍 ZIP）、OffsetTimeOriginal 原样写入；排序、隐私文案已修复；`tests/exifRoundtrip.test.ts`、产品 E2E 根/子路径各 92/92、地理 E2E 26/26 回读验证 |
| UX-OPT | P0 | CR-004 产品 UI 与交互优化（UX-R01–R06，新增验收 UX-001–032） | VERIFIED | 首页示例与场景卡片、单/批量共享工作台、三栏 rail、原图切换、当前 JPEG 独立导出、清空确认、高级设置层级、移动端 sticky、导出异常与完成态；修复桌面多张时排序控件被隐藏的真实缺陷。UX 自动化 **30 PASS / 0 FAIL / 2 NOT_TESTED**（UX-031 真机、UX-032 用户抽测如实未测）；`docs/test-results/ux-e2e.txt`、`ux-online.txt`、`docs/screenshots/ux-baseline-*.png` 与 `ux-after-*.png`；原产品 E2E 根/子路径/线上各 92/92、地理 E2E 26/26 回归通过；提交 `64f7130` 已推送，Pages 部署 run 46607144542 成功 |
| BASE-DEPLOY | P0 | Cloudflare 根路径线上、实机与 D001–D010 验收 | TODO | GitHub Pages 已上线；Cloudflare 未实际部署 |
| BASE-LICENSE | P0 | HEIC WASM 许可与示例素材来源复核 | TODO | DEPENDENCIES / FEASIBILITY §7；正式上线前 |
| TEMPLATE-005 | P0 | CR-005 八种水印模板与颜色自定义 | IMPLEMENTED | D1–D4 专项历史结果 27/27；SEC-02 后当前 A2.1 单测 214/214、视觉 Canvas 267/267、产品 E2E 92/92、地理 E2E 30/30、模板 E2E 26/26。A1 G032 预览/JPEG 人工对照通过。A2.1 VIS-01–04 已实施并通过自动渲染检查，正式样本待人工视觉确认；D5/D6、其他 TM、真机和发布门槛未关闭。CR-005 仍不标 VERIFIED/RELEASED。 |

安全维护：SEC-01 已提交 `98cd67c`，fflate 0.8.3；SEC-02 已提交 `29d3cc2`，Vite 6.4.6、PostCSS 8.5.34、Playwright 1.55.1、Vitest 4.1.12 精确锁定，Node CI/.nvmrc 为 24。SEC-02 全量/生产审计均 0；CI 未在线运行，未推送。历史审计保留。大型构建块归属、cities1000 budget 与 Node 20 CI 对照仍列后续质量专项（CI 已改 Node 24，因此 Node 20 对照不再适用）。

CR-005 后续视觉还原待办（人工复核 G032 导出图后登记）：Signature 日期/地点字号偏小、日期靠左边缘过近、两列垂直对齐不一致、底栏空间利用率偏低。安排在 D5/A4 阶段核查字号计算、短边比例、Canvas 缩放及布局坐标；本项只登记，不改变已批准设计、不阻塞 A1。

顺序建议：BASE-GAP 已按 PRD 完成；UX-OPT 自动化与文档已验收，但**不关闭**任何历史发布门槛。BASE-MOBILE / GPS-DEVICE / BASE-HIGHRES / BASE-DEPLOY / BASE-LICENSE 需真实设备、样本或 Cloudflare 账号，不能由自动化或「原型已认可」替代；CR-004 的 UX-031 / UX-032 同样保持未测。TEMPLATE-005 的 D1-D4 已修复；A2.1 VIS-01–04 在本地已实施并有当前正式代码渲染证据，仍待独立及人工视觉确认。接续顺序为 A2.1 审查 → 已登记的 VIS-05 修复批次 → D5 字体系统 → D6 缩略图。VIS-05 是 Retro 英文月份丢失问题。D5 / D6 与其余 PARTIAL / NOT_TESTED 项仍须完成，才能把 TM-001–036 记为完整通过。未批准的专项不自动开始开发。任务完成时附实际文件、测试命令/结果、commit（提交后填写或链接）和阻塞；不覆盖旧日志。

## A2.1 候选补丁合并与正式渲染验收（2026-12-05）

- 基线为 SEC-02 提交 `29d3cc2`；SEC-02 本地提交已完成，仍未推送。A2.1 候选补丁通过 `git apply --check` 并应用；A2.1 工作区未提交。
- VIS-01–04：使用合法 CSS 字号并统一 Canvas 测量/绘制字体；修正外框照片定位变换；分离 Signature 文字安全边距与照片外框边距；改进主辅文字分栏、垂直对齐与装饰线。D5 字体仍未自托管，D6 仍未实施。
- 当前正式工作区专项：Node v24.14.1、Windows、本机 Chrome 158.0.8127.88。类型检查、单测 32 文件/214 项、生产构建、产品 E2E 92/92、地理 E2E 30/30、模板 E2E 26/26、Canvas 专项 267/267 均通过；build 仍有 2,043.93 kB chunk 警告。CI 尚未执行。
- 64 张双语/横竖版/常规与长文本模板 JPEG、英文/中文横版对照图和 HTML 画廊位于 `docs/test-results/a21-formal-20261205-final/`。样本使用合成测试画面并由当前生产 Canvas 渲染模块直接输出；完整产品导出/EXIF 与人工视觉确认分别由相应 E2E/人工验收负责，不由样本替代。
- VIS-05 已复现并只登记：Retro 的 `June 18, 2026` 点阵图显示为 `18 2026`，丢失英文月份。证据为上述目录 `retro-en-landscape-normal-after.jpg`；本批次未修复。
- CR-005 继续为 IMPLEMENTED；A2.1 待独立审查及人工视觉确认。真机、高清照片、Cloudflare 正式部署、D5/D6 和其它 TM 验收仍未完成。

## VIS-05 Retro 日期完整性修复（2026-12-05，待审查）

- 根因：Retro 点阵层从本地化展示文本取日期；英文月份字符没有字模，被过滤后只剩日和年。date group 现保留原始本地日历日 `calendarDate`，Retro 验证后生成 `YYYY.MM.DD`，不解析显示文本、不进行时区换算。
- CR-005 / PRD 未指定 Retro 日期字符串格式，且候选 ZIP 未包含 V0.3 设计源文件；按本任务允许的候选格式采用 `YYYY.MM.DD`。只在有有效 date group 时绘制，时间、地点、年龄、备注及关闭/缺失日期均不输出。
- 验证：类型检查通过；单测 32 文件/218 项；`npm run test:tz` 上海、洛杉矶各 218/218；真实 Canvas 327/327；生产 build 通过（保留 2,043.93 kB chunk 警告）；模板 E2E 27/27。产品预览与导出 JPEG 日期区域差异 1.63。
- 中英文横竖 Retro JPEG 与 JSON 证据：`docs/test-results/vis-05-retro-20261205/`。源码和证据尚未提交。CR-005 仍为 IMPLEMENTED；D5/D6 未实施，A2.1 最终视觉验收仍待人工完成。
- 后续视觉精修待办：Diary 装饰线及文字安全边距、Gallery 辅助文字可读性、Instant 中英文手写质感、Retro 点阵对比度，以及正式字体加载后的其他模板微调；只登记，未实施。
- A4 人工复核项：Retro 当前点阵字号、画面边距和复杂背景下的辨识度；本轮只登记，不改变点阵设计。
