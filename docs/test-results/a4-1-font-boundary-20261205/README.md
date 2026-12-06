# A4.1 字体系统缺陷修复与边界验收 — 证据

- 日期：2026-12-06
- 基线：`7ffc23b5efe815d07f0224f958ba5e605a34df8d`（`handoff/a3-20261205`）
- 环境：Linux Ubuntu 24.04 / Node v24.1.0 / npm 11.4.2 / Playwright Chromium 140.0.7339.186（headless）
- 限制：**非** Windows Chrome、Safari、iPhone、Android 真机结果；系统字体缺失时无法保证所有字符有可用字形，跨操作系统像素不保证一致。

## 1. 四项问题：复现与修复结论

| 编号 | 复现（修复前证据） | 根因 | 修复后结论 |
|---|---|---|---|
| FONT-01 Instant 日期+备注 | 冷缓存下仅准备 `Comic Neue`，而绘制把日期降为 secondary 用 Lato → 日期缺字回退 | `fontLoader.familyFor` 与 `renderStamp` 各自判定角色 | 同时准备 Lato（日期）与 Comic Neue italic（备注），准备=绘制 |
| FONT-02 Postcard 标题 | 纯地点（role=secondary）时准备 Lato 400，但标题实际以 600 绘制 | 准备按 `role` 而非实际绘制权重 | 按 600 准备；Lato 600→最近 700（nearest-available）；纯中文由变体 Noto Sans SC 承载 |
| FONT-03 Milestone 复合年龄 | 无 age 时日期准备 Lato 500，实际绘制 600 | 同上 | 有年龄：Noto Serif 600 + Lato 400；无年龄：按 600 准备 |
| FONT-04 字符覆盖 | 纯 emoji / 生僻字 / ZWJ 触发 `could not be prepared` 并阻断渲染（0×0 JPEG） | 零覆盖字形被误判为加载失败 | A 类（FontFace error）显式报错、可重载恢复；B 类（未覆盖）系统回退、不阻断 |

## 2. 字体角色 → 实际加载映射（统一后）

| 模板 | 字段条件 | 角色 roleKey | 绘制 family | 加载 family（自托管） | 字重 |
|---|---|---|---|---|---|
| signature | primary / secondary | primary / secondary | Lato | Lato | 500 / 400 |
| gallery | primary / secondary | gallery-serif / secondary | Noto Serif | Noto Serif | 500 / 400 |
| instant | 有 note：note / 其他；无 note：role | primary / secondary | Comic Neue italic / Lato | Comic Neue / Lato | 500 / 400 |
| diary | primary / secondary | diary-italic / secondary | Noto Serif italic / Lato | Noto Serif / Lato | 400 / 400 |
| cinema | primary / secondary | cinema-primary / cinema-secondary | Lato | Lato | 500 / 400 |
| milestone | 有 age：age / 其他；无 age | milestone-number / milestone-unit / milestone-secondary | Noto Serif / Lato | Noto Serif + Lato | 600 / 400 |
| postcard | 有 location：location / 其他；无 location | postcard-title / postcard-secondary | Lato | Lato | 600 / 400 |
| retro | 仅 date | — | 点阵位图 | 不加载任何 web 字体 | — |

含 CJK 的文本额外准备 `Noto Sans SC`（变体 100–900，按 400 加载即覆盖 100–900 渲染）或 `Noto Serif SC`（离散 400/700，按绘制字重加载）。Lato 仅有 400/700，500/600 请求按浏览器最近可用匹配，报告标注 `nearest-available`。

## 3. 自动化结果

- `a41-font-e2e-results.json`：A4.1 真实冷缓存 Canvas 专项 **50/50**（每用例独立 browser context，无跨模板字体缓存）。
- 同批 JPEG：`font01-instant-date-note-en.jpg`、`font01-instant-date-note-zh.jpg`、`font02-postcard-location-zh.jpg`、`font03-milestone-composite-en.jpg`、`font03-milestone-day0-zh.jpg`、`font03-milestone-noage-date.jpg`、`font04-emoji-only.jpg`、`font04-rare-han.jpg`、`font04-mixed-cjk-emoji.jpg`、`retro-zero-fonts.jpg`（合成照片，正式 `renderStampedPhoto` 输出）。
- D5 字体专项 105/105：见 `../a4-1-font-special-20261206/font-e2e-results.json`（含近似字重、失败恢复、延迟加载、同源断言）。
- 其他：`npm test` 235/235（含 `tests/fontRoles.test.ts` 11 项）；产品 E2E 93/93；typecheck、生产构建通过。
- 关键断言：全部字体请求同源；Retro 零普通字体请求；预览（maxWidth）与全尺寸导出字体家族一致；A 类网络失败仍显式报错且重载可恢复。

## 4. 未覆盖 / 限制

- Safari、iPhone、Android、Windows Chrome 真机未执行；Linux 结果不外推。
- A4.3 400 组布局矩阵与完整配色验收、A5 真实照片人工视觉、高清与批量压力、性能、Node 24 在线 CI 与正式部署未执行。
- CR-005 保持 IMPLEMENTED，本轮不构成整体验收通过。
