# VIS-05 Retro 日期完整性验收

- 修复基线：A2.1 提交 `c1c018d` + VIS-05 当前未提交改动。
- 日期格式：`YYYY.MM.DD`。CR-005 §3.2 与 PRD §8.2 只规定 5×7 点阵显示日期，未规定字符串格式；候选 V0.3 设计文件未包含在仓库或本轮候选 ZIP 中。按任务授权采用统一数字格式。
- 来源：`resolveStampContent()` 把 `StampSource.effectiveDate`（原样 `YYYY-MM-DD` 本地日历日）写入 date group 的 `calendarDate`。Retro 只读取这个字段，验证日历日期后生成点阵字符；不解析本地化日期文本，也不转换时区。
- 环境：Windows、Node v24.14.1、系统 Chrome 158.0.8127.88。
- 真实 Canvas 命令：`$env:E2E_BROWSER_CHANNEL='chrome'; node tests/template/visual-render.mjs --out=docs/test-results/vis-05-retro-20261205`，结果 **327/327 PASS**。覆盖 1–12 月、个位数月/日、2024-02-29、跨年、中英文、横竖方向、全尺寸/预览 Canvas；无日期/非法日期为空。
- 产品预览/导出：`$env:E2E_BROWSER_CHANNEL='chrome'; node tests/template/e2e.mjs`，**27/27 PASS**。Retro 产品预览 JPEG 与实际下载 JPEG 均为 1200×1600；右下日期色像素 6093/6130，区域平均 RGB 差异 1.63。
- 样本：`retro-date-en-landscape.jpg`、`retro-date-en-portrait.jpg`、`retro-date-zh-CN-landscape.jpg`、`retro-date-zh-CN-portrait.jpg`。日期均为 `2026.06.18`；来源为合成白底测试照片，JPEG 由生产 Canvas 渲染函数生成。
- 另执行 `npm run typecheck`、`npm test`（32 文件/218 项）、`npm run test:tz`（上海与洛杉矶各 218 项）及 `npm run build`，均通过；build 保留既有 2,043.93 kB chunk 警告。文档校验见交接记录。
