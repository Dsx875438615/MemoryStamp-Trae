# 依赖许可证（直接依赖与随站点提供的字体）

已于 2026-11-30 对照已安装的 `node_modules/*/package.json` 核对。

## 运行时

| 包 | 版本 | 许可证 | 用途 |
|---|---|---|---|
| react | 18.3.1 | MIT | 界面 |
| react-dom | 18.3.1 | MIT | 界面 |
| exifr | 7.1.3 | MIT | EXIF 读取（JPEG/PNG 与 HEIC 的 Exif TIFF） |
| piexifjs | 1.0.6 | MIT | 导出 JPEG 的最小 EXIF 写入 |
| fflate | 0.8.2 | MIT | 分组 ZIP 创建（Web Worker） |
| heic-decode | 2.1.0 | ISC | HEIC/HEIF 解码封装（懒加载） |
| libheif-js | 1.23.5 | LGPL-3.0 | HEIC 的 libheif WASM 解码器（由 heic-decode 间接使用，动态加载 2.04 MB 块） |

## 开发 / 构建 / 测试

| 包 | 版本 | 许可证 | 用途 |
|---|---|---|---|
| vite | 6.0.3 | MIT | 构建/开发服务器 |
| @vitejs/plugin-react | 4.3.4 | MIT | React 插件 |
| typescript | 5.6.3 | Apache-2.0 | 类型检查 |
| tailwindcss | 3.4.17 | MIT | 样式 |
| postcss | 8.4.49 | MIT | CSS 处理管线 |
| autoprefixer | 10.4.20 | MIT | CSS 处理管线 |
| vitest | 3.2.4 | MIT | 单元/集成测试 |
| playwright | 1.49.1 | Apache-2.0 | 浏览器 E2E（仅开发） |
| jpeg-js | 0.4.4 | BSD-3-Clause | 测试中的 JPEG 编解码（仅开发） |
| @types/node | 22.10.2 | MIT | 类型定义 |
| @types/react | 18.3.12 | MIT | 类型定义 |
| @types/react-dom | 18.3.1 | MIT | 类型定义 |

## LGPL-3.0 说明（libheif-js）

- `libheif-js` 以 **未修改** 的 npm 包形式使用，通过 `heic-decode` 在用户浏览器中动态
  `import()` 加载，仅用于解码用户本地选择的 HEIC/HEIF 照片。
- 不修改、不静态嵌入应用主包；构建产物中表现为独立的 `assets/` 分块，可被替换。
- 仓库在 `package-lock.json` 中锁定版本，并在本文件与 `docs/FEASIBILITY.md` 第 7 节
  保留许可证与替换路径说明。
- 如未来需要更严格的合规策略，可替换为系统原生 `createImageBitmap` 解码，或随发布物
  提供 libheif 源码与替换说明。商用上线前建议由法务复核 LGPL 文本。

## Web 字体（D5，2026-12-05）

字体随静态站点自托管，运行时不请求 Google Fonts/CDN。字体 CSS 与 WOFF2 在首次使用对应模板时动态加载；CJK 字体按 Google Fonts 的 unicode-range 分片，只有文本需要的字形分片进入网络请求。Retro 使用独立点阵，不加载普通字体。下载的字体文件未由项目转换或子集化，保留上游 CSS 分片和文件；Vite 构建时把相对字体 URL 纳入本地静态资源。发布产物另含 `public/fonts/NOTICE.txt`、完整的 `public/fonts/licenses/<family>/OFL.txt` 和 `public/fonts/font-assets-manifest.json`。

| 字体家族 | 来源发布信息 | 字重 / 字形 | WOFF2 文件数 | 文件总字节 | 许可 |
|---|---|---|---:|---:|---|
| Lato | Google Fonts `google/fonts` commit `4662aa00aa3cbe69de11428b65ead922c2ab9683`，版本段 v25 | normal 400、700 | 4 | 57,784 | SIL OFL 1.1 |
| Noto Serif | 同上，版本段 v33 | normal / italic，400–700 variable | 16 | 1,032,824 | SIL OFL 1.1 |
| Comic Neue | 同上，版本段 v9 | italic 400 | 1 | 19,564 | SIL OFL 1.1 |
| Noto Sans SC | 同上，版本段 v41 | normal，100–900 variable；unicode-range 分片 | 101 | 4,500,544 | SIL OFL 1.1 |
| Noto Serif SC | 同上，版本段 v36 | normal 400、700；unicode-range 分片 | 101 | 6,030,988 | SIL OFL 1.1 |
| **合计** |  |  | **223** | **11,641,704** |  |

来源为 [Google Fonts 官方仓库](https://github.com/google/fonts) 和其 CSS API/字体分发；Noto CJK 上游项目为 [notofonts/noto-cjk](https://github.com/notofonts/noto-cjk)。完整 SIL OFL 1.1 文本随各字体目录保存为 `OFL.txt`。字体名称与 CSS family 名按上游保留；项目没有做格式转换或静态字符子集裁剪。每个字体文件、对应上游 URL、字重/样式、SHA-256、体积及许可证 SHA-256 见 `docs/test-results/d5-font-system-20261205-final/font-assets-manifest.json`。

原始 D5 报告的异步 response 回调在汇总后才全部完成，造成少计。A3 修正脚本等待全部响应，再区分 response body 与 `PerformanceResourceTiming.transferSize`（网络传输字节，含响应头）并统计缓存命中。Windows Chrome 158.0.8127.88 的新鲜上下文均无缓存命中：

| 模板 | 请求数 | 响应 body 字节 | 浏览器传输字节 | 缓存命中 |
|---|---:|---:|---:|---:|
| Signature | 4 | 198,124 | 199,324 | 0 |
| Gallery | 4 | 266,600 | 267,800 | 0 |
| Instant | 14 | 749,888 | 754,088 | 0 |
| Diary | 17 | 1,033,596 | 1,038,696 | 0 |
| Cinema | 4 | 198,124 | 199,324 | 0 |
| Milestone | 5 | 221,164 | 222,664 | 0 |
| Postcard | 5 | 221,164 | 222,664 | 0 |
| Retro | 0 | 0 | 0 | 0 |

每模板数字是测试会话累计（双语常规样本；Instant/Diary 还包含混合/长文本与高清样本），不是单照片首次使用固定值。完整响应条目见 `docs/test-results/a3-font-audit-20261205-final-instant-note/font-e2e-results.json`。字体已加载后 100 张批量导出期间无重复字体请求；GitHub Pages 子路径测试中的资源 URL 保持子路径且全部同源。

字体总构建资源约 11.64 MB；这是静态产物中的全部分片体积，不等于首屏下载量。仓库现有文档未定义 web-font 预算，不能据此调整预算；后续质量专项需结合真实生产网络下载和设备缓存行为复核。Noto SC 分片不保证覆盖全部繁体、日文或生僻字；未匹配字符保留原始输入并由浏览器/系统字体栈回退，Safari/iOS/Android 覆盖尚未实测。Instant 中文使用 Noto Sans SC 无衬线回退，手写质感留待人工视觉评审。Noto Serif SC 当前提供正体字重，Diary 中文斜体由浏览器按正体合成。

浏览器的实际 CSS 字重选择如下：Lato 500→400、Lato 600→700、Comic Neue 500→400、Noto Serif SC 500→400，均记录为 `nearest-available`，不是精确匹配；Noto Serif 500 与可变 Noto Sans SC 请求字重在字体声明范围内精确匹配。测试同时检查 Instant 中文的 Comic Neue 斜体主字体与 Noto Sans SC 汉字 fallback 已加载，Diary 中文的 Noto Serif SC 主字形和 Noto Sans SC 辅助字形已加载，并实际输出 Canvas JPEG。故障注入时加载错误明确返回；去除故障后重新加载页面可恢复渲染。

## 说明

- `package-lock.json` 锁定了构建与测试所使用的完整传递依赖树。
- 本清单仅覆盖**直接**依赖与上述关键传递依赖。尚未对全部传递依赖的许可证进行正式法务审查；
  商业发布前必须完成该审查。
- Playwright 与 jpeg-js 仅用于开发，不会随 `dist/` 发布。
- Web 字体资源及完整许可信息见上方 D5 清单；未增加图标包、统计 SDK 或远程脚本。
