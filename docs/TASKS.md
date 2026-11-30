# 任务清单 — 阶段 0 与 1

状态说明：`[x]` 已完成并验证 · `[~]` 部分完成 / 证据有限 · `[ ]` 未开始。

最后更新：2026-11-30

## 阶段 0 — 项目骨架

- [x] 创建 Vite + React 18 + TypeScript 项目（`/workspace/memorystamp`）
- [x] 添加 Tailwind CSS（本地构建，无外部字体/CDN）
- [x] 添加 npm 脚本：`dev`、`build`、`preview`、`typecheck`、`test`、`test:tz`、`test:e2e`、`fixtures`
- [x] 配置 Vitest（Node 环境，`tests/**/*.test.ts`）
- [x] 配置路径别名 `@/*`
- [x] 锁定直接依赖并提交 `package-lock.json`
- [x] 添加 `.gitignore`
- [x] 添加包含零经验运行说明的 `README.md`
- [x] 添加依赖许可证清单（`docs/DEPENDENCIES.md`）
- [x] 生产构建通过（`npm run build`）
- [x] 明确记录本项目是 PoC，而非正式站点
- [x] 添加 `VITE_BASE_PATH` base path 处理，覆盖根路径与 `/<repo>/` 部署
- [x] 添加 GitHub Actions Pages 工作流（类型检查、测试、构建、部署）
- [x] 添加 Cloudflare Pages 配置、`_headers`、`.nojekyll`、`404.html`、favicon
- [x] 在 README 中添加图解式部署指南
- [x] 添加线上地址 E2E 模式（`E2E_BASE_URL`）

## 阶段 1 — 单张照片可行性闭环

### 导入与元数据

- [x] 支持通过文件选择器和拖放接收 JPEG/PNG
- [x] 校验扩展名/MIME、0 字节文件与 50 MB 上限
- [x] 对 HEIC/HEIF 以明确的“阶段 2”提示拒绝（不静默接受）
- [x] 使用 `exifr` 直接从原始 `File` 读取 EXIF
- [x] 将 `DateTimeOriginal` 保持为原始字符串（`reviveValues: false`）—— 不发生时区偏移
- [x] 解析并校验日历日期（闰年、月份长度、全零占位值）
- [x] 处理 `valid` / `missing` / `invalid` / `parse_error` 元数据状态
- [x] 提取 Orientation（1–8），并将非法值归一化为 1
- [x] 提取 GPS，坐标默认隐藏，仅在需要时展开
- [x] 显示原始日期、偏移、本地日历日期、解码后的像素与相机字段

### 渲染

- [x] 先剥离 EXIF 再解码像素，确保方向只应用一次
- [x] 实现 EXIF Orientation 1–8 矩阵与宽高交换
- [x] 展示“已应用方向的原始图”预览
- [x] 展示“带底部信息条”预览
- [x] 信息条追加在照片下方；照片像素从不被裁剪或覆盖
- [x] 长文本自动折行、超长单词硬断、信息条随行数增高
- [x] 空字段不产生占位符，也不增加信息条高度
- [x] 三套模板：极简白、暖日记、暗胶片
- [x] 可选的日期/时间/地点/备注字段
- [x] 人工日期/时间修正；只有完整的日期+时间才写入 EXIF
- [x] 日期字段开启但无日期时阻止导出
- [x] 将透明 PNG 像素压平到白色背景

### 导出与校验

- [x] 以用户可选质量编码 JPEG（默认 0.92）
- [x] 构建全新的最小 EXIF 块（Orientation=1，仅在日期时间完整时写 DateTimeOriginal）
- [x] 从不复制源文件的 GPS、相机型号、序列号、拥有者或 maker note
- [x] 提供原生下载以及“再次下载”链接
- [x] 重新解码导出的 JPEG 并比对宽高
- [x] 重新解析导出的 EXIF 并逐字符比对日期字符串
- [x] 校验 Orientation=1 以及 GPS/相机元数据缺失
- [x] 在界面中将每项检查报告为 PASS/FAIL/NOTE
- [x] 如实记录 `OffsetTimeOriginal` 写入限制

### 测试与文档

- [x] 62 项单元/集成测试通过
- [x] 测试在 UTC、Asia/Shanghai、America/Los_Angeles 下通过
- [x] 站点根路径的真实 Chromium E2E：43 项检查通过
- [x] `/MemoryStamp-Trae/` 子路径的真实 Chromium E2E：43 项检查通过
- [x] 生成非隐私样张（含/不含 EXIF、GPS、Orientation 6、仅日期、PNG 透明、损坏文件）
- [x] 记录发现的缺陷与修复（双重旋转、隐藏的导入错误）
- [x] `docs/FEASIBILITY.md`，按 PASS/PARTIAL/NOT TESTED 区分
- [x] `docs/TEST_CASES.md`
- [x] 编辑界面与校验面板截图

### ZIP（单张照片，部署范围）

- [x] 从已校验的 JPEG 创建 `memorystamp-YYYY-MM.zip`
- [x] 在能感知 base path 的 Web Worker 中压缩，并提供主线程兜底
- [x] 提供“下载 ZIP”按钮与“再次下载 ZIP”链接
- [x] 单元测试 ZIP 内容/命名；E2E 解包并重新解析 JPEG
- [ ] 批量 ZIP 与按月分组（阶段 3）

### 部署验证

- [x] 根路径生产构建与完整浏览器 E2E
- [x] `/MemoryStamp-Trae/` 子路径生产构建与完整浏览器 E2E
- [x] 确认 HTML/CSS/JS/favicon/Worker 均能在 base path 下加载且无 404
- [x] 确认无跨域请求
- [x] **GitHub Pages 线上部署与线上验收** —— 已部署至 <https://dsx875438615.github.io/MemoryStamp-Trae/>，线上 E2E 43/43
- [ ] **Cloudflare Pages 线上部署与线上验收** —— 受阻：无 Cloudflare Token
- [x] 在 GitHub 上运行 GitHub Actions —— build 与 deploy 均成功
- [x] 界面、文档、部署示意图与 E2E 输出统一为中文

## 阶段 2 — HEIC 与兼容性（未开始）

- [ ] 在 Worker 中解码 HEIC/HEIF
- [ ] 在真实 iPhone Safari 与 Android Chrome 上验证
- [ ] 测试 Safari 的 `createImageBitmap`、`canvas.toBlob` 与下载行为
- [ ] 决定扩展 EXIF 标签时保留还是替换 piexifjs
- [ ] 测试真实 50 MB 照片并测量峰值内存

## 阶段 3 — 批量、ZIP、100 张照片（未开始）

- [ ] 带逐文件状态的顺序队列
- [ ] 100 张照片的内存/性能测试
- [ ] 按拍摄月份分组的 ZIP
- [ ] 重复文件与混合格式样张集

## 阶段 4+ — 正式产品（未开始）

- [ ] 正式静态站点与内容页面
- [ ] LocalStorage 偏好设置
- [ ] SEO、隐私/条款页面、部署
- [ ] 婴儿年龄与地图功能
