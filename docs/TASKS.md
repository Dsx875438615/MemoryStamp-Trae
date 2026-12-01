# MemoryStamp 任务与进展

- 更新日期：2026-12-01
- 版本：V1.0.0（含 CR-003 GPS 离线地点专项）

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
| I18N-PLAN | P0 | 中英文国际化；CR-002 | RELEASED | 2542870 已发布双语 UI；本轮修正 zh `hero.subhead`、复数插值、隐私文案；`tests/i18n.test.ts` 5/5 |
| I18N-DICT | P1 | 双语键集 / 空值 / 插值一致性自动校验（I18N-019） | VERIFIED | `tests/i18n.test.ts` 纳入 `npm test`；193/193 通过 |
| SORT-PHOTOS | P1 | PRD §6.2 照片列表排序（导入 / 日期升降 / 无日期靠后） | VERIFIED | `src/features/import/sortPhotos.ts` + App 选择入口；`tests/sortPhotos.test.ts` 3/3 |
| TZ-CROSS | P1 | `test:tz` 跨平台命令；Windows 下原 `TZ=...` 语法失败 | VERIFIED | `scripts/run-tz.mjs`；Asia/Shanghai 与 America/Los_Angeles 各 193/193 |
| GPS-PLAN | P1 | GPS 离线地点识别专项；CR-003 | RELEASED | 全量数据、PoC、集成、25 地理 E2E；GitHub Pages 与 Trae 站点已部署；单测总数现为 193/193 |
| GPS-DATA | P1 | GeoNames 双库数据、许可与选型 | VERIFIED | cities5000 选定；gzip 4.77 MiB；国家错误 0；见 GPS_FEASIBILITY/GPS_DATA_SOURCES |
| GPS-INTEG | P1 | Worker、建议/手工/开关/批量/导出 | VERIFIED | 根路径、子路径、线上地理 E2E 25/25；导出无 GPS |
| GPS-DEVICE | P1 | 真机与跨浏览器 GPS 验收 | TODO | G047–G050；需 iPhone/Android、Safari/Edge 与手机性能 |
| BASE-MOBILE | P0 | iPhone/Android、原生 Safari HEIC、Edge | TODO | TEST_CASES §5；需真实设备 |
| BASE-HIGHRES | P0 | 48MP/50MB、100 张高清与内存 | TODO | T025、原 PRD、FEASIBILITY §8；现有批量仅 640×480 |
| BASE-HEIC | P1 | 分离公网首次下载与解码耗时，优化体验 | TODO | e2e-online.txt 73,311 ms；目标先测后定，不降低原阈值 |
| BASE-GAP | P0 | 核对 PRD/实现/证据差异：单张直接 JPEG vs ZIP、日期排序、取消流程、偏好和隐私文字、OffsetTimeOriginal | IN_PROGRESS | 本轮已核实：排序缺失和隐私文案不实已修复；取消队列、导出冻结、偏好范围、OffsetTimeOriginal 语义有测试覆盖；单张直接 JPEG、EXIF 时间回写仍与 PRD §10 不同，属已确认产品决策差异，需用户决定是否调整 PRD 或实现，不擅自改需求 |
| BASE-DEPLOY | P0 | Cloudflare 根路径线上、实机与 D001–D010 验收 | TODO | GitHub Pages 已上线；Cloudflare 未实际部署 |
| BASE-LICENSE | P0 | HEIC WASM 许可与示例素材来源复核 | TODO | DEPENDENCIES / FEASIBILITY §7；正式上线前 |

顺序建议：BASE-GAP 剩余两项为产品决策差异，待用户确认后再动 PRD 或导出/EXIF 实现；BASE-MOBILE / GPS-DEVICE / BASE-HIGHRES / BASE-DEPLOY 需真实设备、样本或 Cloudflare 账号，不能由自动化替代。未批准的专项不自动开始开发。任务完成时附实际文件、测试命令/结果、commit（提交后填写或链接）和阻塞；不覆盖旧日志。
