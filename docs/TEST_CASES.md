# MemoryStamp 测试用例与执行状态

## A4 · 2027-01-01

[CR-006](changes/CR-006-A4-Visual.md) 的 A4-01 至 A4-04 结果与复现方法见 [专项记录](test-results/a4-20270101/README.md)。按八模板、中英、五尺寸、五组内容运行布局检查。另测 96 组对比度与 48 次浏览器 JPEG 编解码。A5 真实照片和实机单独验收。

## CR-004 历史基线

- 更新日期：2026-12-01（CR-004 后复核）
- 执行环境：本机 Chrome 通道（`E2E_BROWSER_CHANNEL=chrome`；Playwright 自带 Chromium 未安装），desktop + 390×844 / 844×390 模拟视口，Node 24.1.0。模拟视口**不等于**真机。
- 单元 / 集成测试：**204 / 204 通过**（含 `outputLang.test.ts` 4 项；双时区复跑见本轮 HANDOVER）
- 产品 E2E：**92 / 92 通过**（本轮本机 Chrome 根路径与子路径；线上另列）
- 离线地理专项：地理 E2E **26 / 26 通过**
- CR-004 UX 验收：**30 PASS / 0 FAIL / 2 NOT_TESTED**（UX-001–030 自动化通过；UX-031 真机、UX-032 用户抽测如实未测）
- GitHub Pages 线上验收：产品 E2E **92 / 92**、CR-004 专项 **10 / 10**；部署 run 46607144542（head `64f7130`）成功
- 线上地址：https://dsx875438615.github.io/MemoryStamp-Trae/
- 结果文件：[test-results/e2e-latest.txt](test-results/e2e-latest.txt)、[test-results/geo-e2e.txt](test-results/geo-e2e.txt)、[test-results/ux-e2e.txt](test-results/ux-e2e.txt)、[test-results/ux-online.txt](test-results/ux-online.txt)
- 截图：`docs/screenshots/ux-baseline-*.png`（改造前）与 `ux-after-*.png`（改造后）
- GPS 专项记录：[GPS_TEST_CASES.md](GPS_TEST_CASES.md)、[GPS_FEASIBILITY.md](GPS_FEASIBILITY.md)、[GPS_DATA_SOURCES.md](GPS_DATA_SOURCES.md)

状态含义：

- **通过**：自动化实际跑过，有命令与结果。
- **部分通过**：部分路径实测，另一部分未测。
- **未测试**：没有环境，不能声称通过。

## 1. PRD 核心测试矩阵

| ID | 用例 | 状态 | 证据 / 说明 |
|---|---|---|---|
| T001 | 原始 JPG 导入 | 通过 | E2E S1：1600×1200，预览正常 |
| T002 | 原始 PNG 导入，透明底白底导出 | 通过 | E2E S3：900×766，左上角像素 `255,255,255` |
| T003 | iPhone 原始 HEIC 导入 | 部分通过 | 真实 HEVC HEIC 在 Chromium WASM 通过（S6）；iPhone Safari 实机未测 |
| T004 | EXIF `DateTimeOriginal` 准确、不被时区修改 | 通过 | E2E S1 `2024:06:15 14:30:00`；`test:tz` 双时区 |
| T005 | 无 EXIF 日期 | 通过 | E2E S2：标记 NEEDS A DATE；提示不使用文件修改时间 |
| T006 | 带 GPS 的照片 | 通过 | E2E S1：默认隐藏，展开可见 `35.011600` |
| T007 | 单张人工修正日期 | 通过 | E2E S2：手动日期+时间写入并读回 |
| T008 | 只修改一张照片 | 通过 | E2E S8：切换照片后各自日期独立 |
| T009 | 宝宝生日和年龄 | 通过 | 单测 + E2E S1 |
| T010 | 月末、闰年边界 | 通过 | `tests/babyAge.test.ts` 5 个 PRD 用例 + 月末/闰年 |
| T011 | 切换八种模板（CR-005 起） | 部分通过 | 模板 E2E：8 按钮、默认 signature、颜色隔离与恢复；D1-D4 已有字段过滤与 Milestone / Postcard / Retro 布局单测；完整视觉、真机与 64 样本验收仍未完成 |
| T012 | 横/竖拍、EXIF 方向 | 通过 | E2E S1 Orientation 6；S6 HEIC 竖图；S7 每 10 张旋转 |
| T013 | 超长英文文字 | 通过 | E2E S1：信息条从 1707 增高到 1819，不溢出 |
| T014 | JPEG 导出 | 通过 | E2E S1/S3/S7；单张直接下载 JPEG，多张分组 ZIP；Node jpeg-js 解码 |
| T015 | 导出元数据 | 通过 | E2E S1/S2/S5：完整日期保留、`OffsetTimeOriginal` 原样回读、仅日期不写时间或偏移、无 EXIF 不编造 |
| T016 | 导出 JPEG 无精确 GPS | 通过 | E2E S1/S7/S8：100 张 0 泄漏 |
| T017 | 50 张批量导出 | 通过 | 100 张批量覆盖（S7）；单张失败隔离见 S4 |
| T018 | 一张损坏文件 | 通过 | E2E S4：可读错误，页面不崩溃，随后可继续导入 |
| T019 | 100 张批量导出 | 通过 | E2E S7：4 个 ZIP × 25，100 个唯一文件名，无漏图 |
| T020 | 刷新 | 通过 | E2E S1b：照片清空，模板/字段偏好保留 |
| T021 | iPhone Safari 实机 | 未测试 | 无真机 |
| T022 | Android Chrome 实机 | 未测试 | 无真机 |
| T023 | 桌面 Chrome / Edge | 部分通过 | Chromium 131 通过；Edge 未单独运行 |
| T024 | 远程网络流量检查 | 通过 | E2E S9：全部请求同源，无 404，无未捕获异常 |
| T025 | 文件数量 / 大小限制 | 部分通过 | 100 张上限 E2E 实测；50MB 仅 `fileRules` 单元测试，未实际选择 50MB 文件 |

## 2. 新增自动化覆盖

| 模块 | 测试文件 | 内容 |
|---|---|---|
| HEIC | `tests/heic.test.ts` | 真实 HEVC 解码、HEIF Exif 提取、日期/GPS/方向、无 EXIF |
| 宝宝年龄 | `tests/babyAge.test.ts` | 5 个边界、生日前、非法日期、月末/闰年、格式化 |
| 日期格式 | `tests/displayDate.test.ts` | 英文日期、12/24 小时制、无时区换算 |
| 批量命名 | `tests/batchNames.test.ts` | 100 张 4 组、余数、重名去重、空输入 |
| 队列 | `tests/queue.test.ts` | 顺序、失败隔离、并发上限、取消 |
| 导入计划 | `tests/importPlan.test.ts` | 格式/大小拒绝、100 张上限、超限拒绝 |
| 偏好 | `tests/preferences.test.ts` | 只保存样式偏好、损坏 JSON、非法值 |
| ZIP | `tests/zipExport.test.ts` | 单张与多张 ZIP 内容、命名 |
| 文件规则 | `tests/fileRules.test.ts` | HEIC 接受、MIME 匹配、大小、导出命名 |
| 内容与提示 | `tests/stampContent.test.ts` | 英文日期、年龄、坐标、空字段、日期来源提示 |
| EXIF 往返 | `tests/exifRoundtrip.test.ts` | 日期重写、日期-only、无效值、方向 |
| 模板/布局 | `tests/layout.test.ts` | 换行、字体缩放、空内容；CR-005 D1-D3：Milestone 年龄 / 日期字号、Postcard 地点 / 日期字号、Retro 纯日期与 time-only 空内容 |
| CR-005 模板与颜色 | `tests/template/e2e.mjs` | 8 模板入口、默认 signature、旧 ID 迁移、精选色、恢复默认、颜色隔离与刷新持久化、非法 HEX、8 模板真实导出尺寸；结果 `docs/test-results/template-e2e.txt` |
| 输出语言（CR-002 补齐） | `tests/outputLang.test.ts` | 默认英文输出、中文日期/时间/年龄、手工文本与地名不翻译、UI 与输出语言独立 |
| 场景预设 | `src/features/stamp/presets.ts` + UX E2E | 三预设四开关矩阵、切换不重置手工值、模板独立 |
| CR-004 UX 矩阵 | `tests/ux/e2e.mjs` | UX-001–032；实测记录写 `docs/test-results/ux-e2e.txt` |
| CR-004 截图 | `tests/ux/screenshots.mjs` | 英文/中文首页、单张、批量、手机改造前后对照 |
| CR-004 线上专项 | `tests/ux/online.mjs` | GitHub Pages 10 项冒烟：场景卡片、示例身份、两/三栏、输出语言、双导出、原图切换、双语、同源请求 |

## 3. 真实浏览器 E2E 场景

| 场景 | 内容 |
|---|---|
| S0 | 首页、SEO、JSON-LD、示例图片、帮助页、隐私页 |
| S1 | 完整 EXIF + GPS + Orientation 6、长文本、年龄边界、三模板、导出、二次解析 |
| S1b | 刷新：照片清空、偏好保留 |
| S2 | 无 EXIF、禁止导出、手动日期/时间、关闭日期字段、空信息条 |
| S3 | 透明 PNG、地点字段、白底、导出 |
| S4 | 损坏文件隔离、随后恢复 |
| S5 | 仅日期 EXIF、不写虚构时间 |
| S6 | 真实 HEIC、WASM 解码、日期读取、GPS 移除；首次解码耗时（本地 30 秒 / 公网 180 秒预算，含下载约 2 MB 解码器） |
| S7 | 100 张导入、超限拒绝、4 ZIP、100 张逐张回读、JS 堆、耗时 |
| S8 | 390×844 手机、固定创建栏、无横向溢出、预览在设置前、单张独立编辑、导出 |
| S9 | 全流程网络隐私、资源错误、未捕获异常 |

## 4. 复现命令

```bash
npm ci
npm run typecheck
npm test
npm run test:tz
npm run build -- --emptyOutDir false    # Windows 工作区避免 Vite 批量删除触发保护
E2E_BROWSER_CHANNEL=chrome npm run test:e2e
E2E_BROWSER_CHANNEL=chrome npm run test:geo:e2e
npm run docs:check
```

CR-004 UX 专项（需先构建）：

```bash
npm run build -- --emptyOutDir false
E2E_BROWSER_CHANNEL=chrome node tests/ux/e2e.mjs          # 写 docs/test-results/ux-e2e.txt
E2E_BROWSER_CHANNEL=chrome node tests/ux/screenshots.mjs --label=after
```

线上 CR-004 专项：

```bash
E2E_BROWSER_CHANNEL=chrome node tests/ux/online.mjs   # 写 docs/test-results/ux-online.txt
```

子路径构建用裸仓库名（`VITE_BASE_PATH=MemoryStamp-Trae`）；本工作区 shell 会重写以 `/` 开头的值。

子路径（GitHub Pages）验证：

```bash
VITE_BASE_PATH=/MemoryStamp-Trae/ npm run build
# 将 dist 挂载到静态服务器的 /MemoryStamp-Trae/ 下
E2E_BASE_URL=http://127.0.0.1:4175/MemoryStamp-Trae/ node tests/e2e/product.mjs
```

线上（部署完成后）：

```bash
E2E_BASE_URL=https://dsx875438615.github.io/MemoryStamp-Trae/ node tests/e2e/product.mjs
```

2026-11-30 实际执行：线上 **91/91 通过**（日志 `test-results/e2e-online.txt`）。公网环境下
约 2 MB 的 HEIC 解码器首次下载耗时较长，脚本对非 localhost 地址采用 180 秒预算；
本地与子路径仍为 30 秒预算，实际约 1.1 秒。

## 5. 实机验收清单（未执行，需用户）

iPhone Safari：

1. 打开线上地址，确认首页、帮助、隐私页正常。
2. 选择一张 iPhone 原始 HEIC（相册导出原图，非截图），确认预览与日期。
3. 选择 2–5 张照片，输入地点与生日，创建 ZIP。
4. 从“文件”App 打开 ZIP，确认 JPEG 可查看、日期正确、地图信息不含 GPS。
5. 刷新页面，确认照片清空但样式偏好保留。
6. 记录浏览器版本、失败文件与错误文案。

Android Chrome：

1. 用 Chrome 打开线上地址，选择相机原图 JPG/HEIC。
2. 批量 10 张，确认进度、失败隔离、ZIP 下载。
3. 检查下载的 JPEG 在系统相册中方向正确。
4. 记录设备型号、Android 版本、Chrome 版本。

任何失败都应记录为“未通过”，不能用“代码已支持”替代。

## 6. 新增专项验收入口

- 双平台 D001–D010：[PRD §13.4](PRD.md)。
- 国际化 I18N-001–024：[CR-002](changes/CR-002-I18N.md)；**已批准并 RELEASED**（提交 `2542870`），I18N-011 输出语言于 2026-12-01 作为 CR-004 前置补齐并验收（提交 `597d408`），24 项全部 VERIFIED。
- 离线 GPS G001–G052：[CR-003](changes/CR-003-GPS-Offline.md)；实际结果见 [GPS_TEST_CASES](GPS_TEST_CASES.md)。
- 文档治理 WF-01–15：[CR-001](changes/CR-001-AI-Workflow.md)，实际状态见 [WORKFLOW_VALIDATION](WORKFLOW_VALIDATION.md)。
- 产品 UX-001–032：[CR-004 §5](changes/CR-004-UX-Optimization.md)；自动化 30 项通过，UX-031（真机 iPhone Safari / Android Chrome）与 UX-032（10 名目标用户抽测）**未执行，如实标 NOT_TESTED**，不得以模拟视口或伪造样本替代。
- 模板与颜色 TM-001–036：[CR-005 §3](changes/CR-005-Template-Design.md)。自动化入口 `tests/template/e2e.mjs`（真实构建 + Chromium），本轮 26/26 通过；`tests/layout.test.ts` 与 `tests/stampContent.test.ts` 覆盖 D1-D4，TM-009–012 已记 VERIFIED；TM-024 / TM-034 BLOCKED，TM-035 / TM-036 未测，其他 PARTIAL / NOT_TESTED 项不自动关闭。样本导出与截图存 `docs/screenshots/cr005-templates/`，日志 `docs/test-results/template-e2e.txt`。

## EDITOR-007

构建后运行 node tests/e2e/editor-inputs.mjs。中英文、两个时区、触屏及桌面检查整框三个位置的原生调用、无日期禁用、生日边界、姓名和导出文案、模拟允许与拒绝位置、手动地点保护、切图与请求地址。原生系统弹层外观和真实定位精度仍需设备复核。

构建后执行 node tests/e2e/photo-entry.mjs，验证使用说明两处和隐私页一处入口。检查触屏及桌面上单次点击、取消、单选、多选及前进后退。

## CR-008 A5 页面检查

运行 `node tests/e2e/site-quality.mjs`（生产构建后）。中英文 320/390/768/1024/1440 宽度，检查 body 实际横向宽度及关键日期、定位、预览控件边界；批量 10/100 张、单张和 ZIP 实际下载、编辑后旧下载失效、站内 History 返回及鸣谢直接选图。根路径、子路径分别执行。
