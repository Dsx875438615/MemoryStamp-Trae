# 依赖许可证（直接依赖）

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

## 说明

- `package-lock.json` 锁定了构建与测试所使用的完整传递依赖树。
- 本清单仅覆盖**直接**依赖与上述关键传递依赖。尚未对全部传递依赖的许可证进行正式法务审查；
  商业发布前必须完成该审查。
- Playwright 与 jpeg-js 仅用于开发，不会随 `dist/` 发布。
- 不包含任何 Web 字体、图标包、统计 SDK 或远程脚本。
