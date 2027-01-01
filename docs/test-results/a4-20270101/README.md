# A4 八模板视觉优化 · 2027-01-01

## 第二轮复验 · 渲染提交 6291c97

[第二轮中英文样张](thumbnail-overview-r2.jpg) · [当前清单](../../../public/template-thumbnails/manifest.json)

在 3879f45 上只精修专业摄影、成长时光和黑色电影。按下列第一轮方法重生成 16 张，核对 SHA-256。仅专业摄影和黑色电影双语、成长时光英文共五张改变。英文 54,521 B，中文 54,537 B。

- 类型检查通过。新增年龄段间距测试。并行运行时首次单测 G050 性能门槛未过，单独复跑 npm test 为 229/229，通过标准未改。并发负载下的性能仍有风险。
- 复跑视觉 Canvas 327/327，A4 专项 400 组排版、96 组配色、48 次 JPEG 编解码通过。用同一组仓库示例比对中英文底栏，中文年龄间距不变。
- 子路径构建通过，缩略图 45/45。用 Playwright Chromium 对本地子路径导入方向为 6 的 GPS 测试图，放大至 8000×6000。390px 模拟触屏下用尾部补零至 52,428,800 字节的 JPEG 导出 Cinema 6000×9170，1440px 桌面下导出 Signature 6000×8738。回读方向均正常，日期保留，未检出 GPS，未发现跨站请求。超出 1 字节时拒绝导入，但提示中显示的大小舍入为 50.0 MB。此检查只覆盖大小边界和单图解码，不能替代真机或高复杂度原片。
- 根路径 npm run test:e2e 93/93（含 100 张常规样本分包），模板 29/29，根路径缩略图 45/45。两种路径构建通过，约 2.04 MB 的构建块警告仍存在。
- 本轮未改变 GPS、字体文件、导出或发布流程。独立 A3、A5、真机、高清批量和线上验证仍单列。

## 第一轮历史记录

基于 handoff/a3-20261205 的 7ffc23b。CR-006 登记 f17828b，渲染源 6073ae5。Linux、Node 24.24.0、Playwright Chromium 140.0.7339.186。所有浏览器结果来自本地。样张只使用合成画面。

[八模板中英文总览](thumbnail-overview-en-zh.jpg) · [经典相纸、艺术画廊和温暖日记底栏放大图](d5-footer-highres-en-zh.jpg) · [第一轮清单](https://github.com/Dsx875438615/MemoryStamp-Trae/blob/3879f45/public/template-thumbnails/manifest.json)

## A4-01 / 02

- `npm ci --no-fund --no-audit`、`npm run typecheck` 通过。单测 `npm test` 228/228。`npm run test:tz` 在 Asia/Shanghai、America/Los_Angeles 各 228/228。
- `node tests/template/visual-render.mjs --out=../visual-final` 327/327。检查 Canvas 实际测量与绘制、主体坐标和字段语义。
- `node tests/template/a4.mjs` 通过。TM-015 共 400 组。8 模板 × 2 语言 × 320×480、1080×1080、1920×1080、3024×4032、4032×3024 × 单日期、单地点、单年龄、单短句及长文本组合。外框检查字形旋转后边界、装饰碰撞、字段顺序和主体位置。Retro 检查日期限制和尺寸。
- TM-020 共 96 组。各模板八个内置色与 #767676、#808080、#B8B8B8、#FF4433。独立计算前景与背景的相对亮度对比度，均达到 4.5∶1。Retro 只度量字色和描边。
- TM-003 覆盖三个仓库示例 × 八模板 × 双语共 48 次。用正式渲染函数、浏览器 JPEG 编解码和尺寸断言，未留存示例照片副本。未逐张人工审图，未逐组从 UI 下载。

## A4-03

| 检查 | 本地结果 |
|---|---|
| `FONT_E2E_OUT_DIR=../font-a4-final node tests/font-system/e2e.mjs` | 105/105，含延迟、失败恢复和同源检查 |
| `THUMBNAIL_EVIDENCE_DIR=../a4-thumbs node tests/template-thumbnails/generate.mjs` | 16 张缩略图，英文 54,268 B，中文 54,272 B。核对 16 个 SHA-256。清单使用与本地生成时 Git 文件树一致的远程渲染提交 |
| `E2E_EVIDENCE_ROOT=../product npm run test:e2e` | 根路径构建成功，93/93。100 张分为四包，每包 25 张，未发现 GPS 残留和跨站请求 |
| `TEMPLATE_E2E_OUT_DIR=../template TEMPLATE_E2E_RESULT=../template-results.txt node tests/template/e2e.mjs` | 29/29，八模板导出、预览切换、改色与迁移 |
| `node tests/geo/e2e/product.mjs` | 30/30。根路径 Vite preview 在 4185，指定 E2E_BASE_URL 和独立证据目录，含断网和元数据检查 |
| `node tests/template-thumbnails/e2e.mjs` | 根路径 45/45。使用 THUMBNAIL_EVIDENCE_DIR 分离报告，E2E_BASE_URL 指向本地 4186 端口 |
| `VITE_BASE_PATH=MemoryStamp-Trae npm run build` | 子路径构建成功。同一缩略图脚本在 /MemoryStamp-Trae/ 下 45/45。字体 subpath-e2e.mjs 仅重定向历史报告输出位置，4/4 |
| `npm run docs:check`、`git diff --cached --check` | 校验文档链接及提交差异 |

初次把高清证据移至仓库外时，Vite 无法读取用于合成对照图的文件。生成脚本已改为直接传递 JPEG 数据，复跑成功。A3 测试目录保留。两种构建均有约 2.04 MB 的现有大块警告。dist 未包含研发文档。

## A4-04 待验收

独立 A3 复验、A5 真实照片审图、复杂背景的 Retro 可读性、Safari 与手机真机、48MP / 50MB 和高清批量压力、线上 CI 与部署未在本轮确认。CR-005、CR-006 保持 IMPLEMENTED。
