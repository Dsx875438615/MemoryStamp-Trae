# 当前交接（2026-12-01，Windows 工作区真实 Git）

- 仓库：`C:/Users/Blade/WorkBuddy/spaces/2026_12_01_14-25-33/MemoryStamp-Trae`；分支 `main`，跟踪 `origin/main`。
- 基线提交：`2542870`（CR-002 双语 UI 已发布）。
- 本轮提交：`d6108df`（WF-002 / i18n 校验 / 照片排序 / 跨平台修复）、`6420d31`（单张直接 JPEG + `OffsetTimeOriginal` + 文档同步）；本文档自身的同步提交以 `git log -1` 复核，不在文档内预写 SHA。
- 工作区来源：从唯一主仓库克隆，未重新初始化；Git 大对象检出需 `http.version=HTTP/1.1`，未覆盖任何已有成果。

## 本轮实际进度

- WF-002 / CR-001：新增 `scripts/context-export.mjs` 与 `npm run context:export`，白名单导出文档 + MANIFEST（分支、HEAD、脏状态、文件 SHA-256、缺失项），凭证检测拒绝导出；`tests/contextExport.test.ts` 3/3。
- CR-002 补强：`tests/i18n.test.ts` 校验双语键集 / 空值 / 插值 / plural；修正 zh `hero.subhead` 缺失、复数插值、隐私页本地存储描述；I18N-019 由“待扩展”变为真实通过。
- PRD §6.2 照片排序：`src/features/import/sortPhotos.ts` 纯函数（导入 / 日期升序 / 日期降序，无日期排末尾、稳定排序），App 增加 `photo-sort` 选择器；`tests/sortPhotos.test.ts` 3/3。
- BASE-GAP 已关闭（用户 2026-12-01 明确“按要求修改”：按 PRD 修实现，不改需求）：
  - PRD §10.3：单张导出改为直接下载 JPEG（`data-testid="photo-link-1"`），两张及以上仍按 25 张分组 ZIP；`ExportState` 新增 `files: ExportFile[]` 与既有 `parts` 并存。
  - PRD §7.1：导出 EXIF 原样写入 `OffsetTimeOriginal`（Exif `0x9011`）。piexifjs 1.0.6 未内置该标签，运行时注册 ASCII 定义；仅 `dateMode === 'full'` 且源值合法时写入，不转换时区，仅日期照片不写偏移。`verifyExportedJpeg()` 的偏移检查由 skip 改为实际 pass/fail 回读。
  - 决策记录见 D-009 / D-010。
- 跨平台修复：`test:tz` 改用 `scripts/run-tz.mjs`；E2E 临时目录改用 `os.tmpdir()`、预览进程直接用 Node 启动 Vite、可选 `E2E_BROWSER_CHANNEL=chrome|msedge`；修正 `docs:check` 对 `I18N-PLAN→RELEASED` 索引行的解析；`.gitattributes` 锁定文本 LF，避免冻结夹具哈希随 CRLF 抖动。

## 本轮测试（真实命令与结果）

- `npm run typecheck`：退出 0（先修复 `tests/exifRoundtrip.test.ts` 的 `TS2322`，把 `unknown` 收窄为 `string`）。
- `npm run docs:check`：PASS，16 份文档、3 个 CR、16 个任务行，本地链接通过。
- `npm test`：**196 / 196 通过**（31 个文件）。
- `npm run test:tz`：Asia/Shanghai 与 America/Los_Angeles 各 **196 / 196 通过**。
- `npm run build`：根路径通过；`VITE_BASE_PATH=MemoryStamp-Trae npm run build`：子路径通过。
- 产品 E2E：本机 Chrome 通道，根路径 **92 / 92 通过**；`/MemoryStamp-Trae/` 子路径 **92 / 92 通过**；详见 `docs/test-results/e2e-latest.txt`。Playwright 自带 Chromium 在本机未安装，未用其复跑。
- 地理 E2E：本机 Chrome 通道 **26 / 26 通过**，见 `docs/test-results/geo-e2e.txt`。

## 未完成 / 阻塞

- 真实 iPhone/Android、Safari/Edge、浏览器冷下载与手机性能未测（G047–G050）。
- Cloudflare 实际部署与 D001–D010 未验收；48MP/50MB 与 100 张高清压力测试未执行。
- 文档治理语义演练 WF-05/06/08/09 仍未测试；本轮不伪造通过。

## 下一步

1. 安排真机 / 跨浏览器与高清批量验收；未通过前不宣称全面正式验收。
2. 补齐 Cloudflare Pages 部署与 D001–D010 线上验收。
3. 新增范围或输出语言开关（I18N-011）先走 CR 流程，不直接改 PRD。

入口：[CONTEXT](../CONTEXT.md)、[AGENTS](../AGENTS.md)、[PRD](PRD.md)、[TASKS](TASKS.md)、[CR 索引](changes/INDEX.md)。
