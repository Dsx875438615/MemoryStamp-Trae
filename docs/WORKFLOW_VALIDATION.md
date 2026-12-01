# 文档治理迁移与验收记录（真实工作区）

- 合并日期：2026-12-01
- 来源：`MemoryStamp_Documentation_Upgrade_v1.0.zip`，基线 `d8751d82103d2a623a05b2c22a9360f062b4bb18`
- 实际工作区：`/workspace/memorystamp`，分支 `main`，合并前父提交 `8bbf15d`（GPS 线上验收文档）
- 本轮性质：在真实 Git 工作区逐文件合并，不是 ZIP 覆盖；保留比基线更新的 GPS、测试与部署成果。

## 迁移映射

- 新增入口与治理：`CONTEXT.md`、`AGENTS.md`、`docs/PROJECT_CONTEXT.md`、`docs/PRD.md`、`docs/ARCHITECTURE.md`、`docs/DECISIONS.md`、`docs/ROADMAP.md`、`docs/HANDOVER.md`、`docs/changes/*`、`docs/archive/PRD-v1.1-original.md`、`scripts/check-docs.mjs`。
- 合并修改：`README.md`、`docs/TASKS.md`、`docs/TEST_CASES.md`、`docs/FEASIBILITY.md`、`docs/WORKFLOW_VALIDATION.md`、`package.json`（仅新增 `docs:check`）。
- 未采用：overlay 的 `package.json` 会删除 `geo:*`、`test:geo:*`、`bench:geo`、`kdbush`、`geokdbush`、`shapefile`、`yauzl` 等现有能力，已拒绝整文件覆盖，只补文档检查命令。
- 保留现有成果：`src/features/geo/**`、`src/workers/**`、`tests/geo/**`、`public/geo/**`、GPS 三份专项报告、测试日志与截图。
- 状态修订：CR-003 追加实施状态并改为 APPROVED；CR-002 追加“未实施”核实；PRD 第 7/8/16/17/18 节、TASKS、HANDOVER、ARCHITECTURE、ROADMAP、DECISIONS 按真实进度更新。

## 冲突及处理

| 冲突 | 处理 |
|---|---|
| overlay 假设 GPS 尚未实现 | 保留现有 GPS 代码与数据；CR-003/PRD/DECISIONS/ROADMAP 记录已实现与部署 |
| overlay `TEST_CASES` 为 101 项旧结果 | 保留当前 183 项、91 项 E2E 与 GPS 专项入口，仅补第 6 节链接 |
| overlay `FEASIBILITY` 仅改章节引用 | 采用修订后的章节号；GPS 结论另存 `GPS_FEASIBILITY` |
| overlay `package.json` 删除 GPS 依赖与脚本 | 不覆盖；只新增 `docs:check` |
| overlay `HANDOVER/WORKFLOW` 不知道真实 Git/测试 | 重写为实际分支、提交、命令与结果 |
| 原 PRD 仅英文与中文目标冲突 | 保留英文默认；CR-002 维持 PROPOSED 且标注未实施 |

## 治理验收（WF-01–15）

| ID | 状态 | 证据 / 尚需操作 |
|---|---|---|
| WF-01 | PASS | 实际 `git diff --stat` 核对；业务源码与 GPS 数据未回退 |
| WF-02 | PASS | `npm run docs:check`：16 份文档、3 个 CR、13 个任务行，本地链接通过 |
| WF-03 | PASS | 实际工作区已合并；CR 决策状态与代码现状逐项核对 |
| WF-04 | PASS | 原 v1.1 原件保存至 `docs/archive/`；T001–025、D001–010、G001–052、I18N-001–024 编号保留 |
| WF-05 | NOT_TESTED | 模拟产品 CR 全流程演练未执行 |
| WF-06 | NOT_TESTED | 模拟流程 CR 全流程演练未执行 |
| WF-07 | PARTIAL | 状态定义与证据分离；仍需一次完整模拟验收 |
| WF-08 | NOT_TESTED | 新工具独立恢复演练未执行 |
| WF-09 | NOT_TESTED | 真实未提交状态冲突演练未执行 |
| WF-10 | PASS | `npm run context:export` 生成白名单 ZIP + MANIFEST，记录分支/HEAD/脏状态、文件 SHA-256 与缺失项；`tests/contextExport.test.ts` 核对内容 |
| WF-11 | PASS | `tests/contextExport.test.ts` 用临时伪造凭证验证拒绝导出，日志不输出秘密值；样例未进入仓库 |
| WF-12 | PASS | 业务源码、public、Vite 配置未改；根路径与子路径构建通过 |
| WF-13 | PASS | 本轮实际执行 typecheck、Vitest、双时区、产品 E2E、地理 E2E |
| WF-14 | PASS | 真实 Git 工作区提交并推送（提交后由 `git log` 复核） |
| WF-15 | PASS | 索引编号、状态、链接静态检查通过；语义审查仍需人工确认 |

## 本轮实际执行记录

- 环境：Node v24.1.0，Linux x64；Playwright Chromium 159.0.8154.6；无真实手机。
- `npm run docs:check`：退出 0，16 份文档、3 个 CR、13 个任务行。
- `npm run typecheck`：通过。
- `npx vitest run`：183/183 通过。
- `npm run test:tz`：Asia/Shanghai 与 America/Los_Angeles 各 183/183 通过。
- `npm run build`：根路径通过；`VITE_BASE_PATH=/MemoryStamp-Trae/ npm run build`：子路径通过。
- `node tests/e2e/product.mjs`：91/91（根路径）；GitHub Pages 线上 91/91。
- `node tests/geo/e2e/product.mjs`：25/25（根路径、子路径、GitHub Pages 线上）。
- 部署：GitHub Pages run `46557858760` 成功；Trae 静态站点 Deployment `dep_6b0e2c5a72be2a267dc25e05` 成功（仅自己可见）。
- 未执行：`npm ci` 全 clean checkout、Cloudflare 实际部署、真实 iPhone/Android、Safari/Edge、48MP/50MB 高清批量、浏览器冷下载性能。

静态校验不是语义审查，也不替代真机与双平台验收。历史日志不得当作本轮结果；本文件只记录本轮实际命令与输出。

## 2026-12-01 接手复验（Windows 工作区）

- 环境：Node v24.14.0、npm 10.9.7、本机 Google Chrome 通道；Playwright 自带 Chromium 未安装，故使用 `E2E_BROWSER_CHANNEL=chrome`。未做真机测试。
- `npm ci`、`npm run typecheck`、`npm run docs:check`：退出 0；文档校验从 13 个任务行更新为 16 个。
- `npm test`：196/196；`npm run test:tz`：两个时区各 196/196（原 `TZ=...` 语法在 Windows 失败，已改为 `scripts/run-tz.mjs`）。
- `npm run build` 与 `VITE_BASE_PATH=MemoryStamp-Trae npm run build`：均通过。
- `E2E_BROWSER_CHANNEL=chrome node tests/e2e/product.mjs`：根路径 92/92（新增 OffsetTimeOriginal 回读）。
- `VITE_BASE_PATH=MemoryStamp-Trae npm run build` + `E2E_BASE_URL=http://127.0.0.1:4175/MemoryStamp-Trae/ node tests/e2e/product.mjs`：子路径 92/92。本 shell 会重写以 `/` 开头的 VITE_BASE_PATH 值，故用裸仓库名。
- `E2E_BROWSER_CHANNEL=chrome node tests/geo/e2e/product.mjs`：26/26（新增导出偏移回读）。
- `npm run context:export`：21 个白名单文件 + MANIFEST，ZIP 生成成功；`tests/contextExport.test.ts` 3/3 覆盖白名单、缺失项、伪造凭证拒绝。
- 本轮未执行：Playwright 自带 Chromium 路径、GitHub Pages 线上重新部署、Cloudflare、真机 Safari/Edge、48MP/50MB 高清批量、G047–G050。

