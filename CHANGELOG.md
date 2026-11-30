# 更新日志

## [0.3.0] — 2026-11-30

界面、文档与测试输出统一为中文；GitHub Pages 已完成部署并通过线上验收。

### 变更

- 全站界面文案中文化，包括上传区、EXIF 面板、水印设置、导出校验、错误提示与页脚。
- 水印日期改为中文格式（如 `2024年6月15日`），时间仍使用 24 小时制。
- README、可行性报告、部署说明、测试用例、任务清单、依赖清单与更新日志中文化。
- 两张部署示意图更新为中文说明与当前仓库名。
- E2E 检查名称与断言同步中文化，截图重新生成。

### 已验证

- GitHub Actions `build` 与 `deploy` 均成功。
- 线上地址 <https://dsx875438615.github.io/MemoryStamp-Trae/> 的 E2E 43/43 通过。
- 本地根路径与 `/MemoryStamp-Trae/` 子路径 E2E 各 43/43 通过；单元测试 62/62 通过。

## [0.2.0] — 2026-11-29

静态部署兼容性与单张照片 ZIP。

### 新增

- 由 `VITE_BASE_PATH` 驱动的 Vite `base`，覆盖 GitHub Pages 项目子路径、用户站点、
  自定义域名以及 Cloudflare Pages 根路径部署。
- GitHub Actions 工作流 `.github/workflows/deploy-pages.yml`：每次推送到 `main` 时执行
  类型检查、测试、构建与部署，自动解析 base path，并支持用仓库变量覆盖自定义域名。
- Cloudflare Pages 配置（`wrangler.toml`）、`public/_headers`、`public/.nojekyll`、静态
  `404.html` 以及能感知 base path 的 favicon。
- 在 Web Worker 中运行的单张照片 ZIP 下载（`fflate`），并提供主线程兜底。
  压缩包包含已经校验过的 JPEG，命名为 `memorystamp-YYYY-MM.zip`。
- README 中的图解式零经验部署指南，以及 SVG 示意图。
- 针对 ZIP、Worker 资源加载以及子路径下资源 404 的 E2E 覆盖。
- 针对 ZIP 内容与归档命名的单元测试（共 62 项测试）。

### 已验证

- 根路径构建：43/43 项 Chromium E2E 检查。
- `/memorystamp/` 子路径构建：43/43 项 Chromium E2E 检查，包括从
  `./assets/zipWorker-*.js` 加载的 ZIP Worker，且没有任何资源失败。
- 类型检查、62 项单元/集成测试，以及三个时区下的测试。

### 未验证 / 受阻

- 没有公开的 GitHub Pages 或 Cloudflare Pages 部署：环境没有 Git 仓库、
  GitHub 登录或 Cloudflare Token。**未声称**完成线上地址验收。
- GitHub Actions 未在 GitHub 上实际执行；相同命令在本地运行。
- 批量/按月分组 ZIP 仍属阶段 3；本版本仅提供单张照片 ZIP。

## [0.1.0] — 2026-11-22

阶段 0 + 阶段 1 可行性交付物。仅包含单张照片闭环。

### 新增

- Vite + React 18 + TypeScript + Tailwind 项目骨架，含类型检查、构建与测试脚本。
- 使用 `exifr` 读取原始 EXIF（`reviveValues: false`），确保 `DateTimeOriginal` 不被时区偏移。
- EXIF 日期解析器，包含闰年/月份长度校验、仅日期支持以及明确的非法状态。
- EXIF Orientation 1–8 变换矩阵与 canvas 渲染器。
- 解码前剥离 EXIF/eXIf，避免浏览器重复应用方向。
- 底部信息条布局引擎：自动折行、强制换行、字号收缩、内容为空时高度为零。
- 三套水印模板，以及可选的日期/时间/地点/备注字段。
- 人工日期/时间修正，并清晰标注来源。
- JPEG 导出，写入全新的最小 EXIF 块（Orientation=1，仅在日期时间完整时写 DateTimeOriginal）。
- 导出校验：重新解码并重新解析生成的文件（尺寸、日期、方向、GPS、相机标签）。
- 隐私界面：GPS 默认隐藏、需显式展开；无跨域请求。
- 60 项 Vitest 测试，以及 37 项检查的 Playwright Chromium E2E 场景。
- 非隐私样张：完整 EXIF + GPS + Orientation 6、仅日期、无 EXIF、透明 PNG、损坏文件。
- 文档：可行性报告、任务清单、测试用例、依赖许可证、部署说明。

### 校验期间修复

- **双重旋转：** Chromium 131 对 Blob 源忽略 `imageOrientation: 'none'`，因此浏览器已经
  应用了 EXIF 方向。现在改为先从剥离元数据的副本解码像素，再执行我们自己的变换。
- **静默导入错误：** 已加载照片后，紧凑型拖放区不再显示导入错误。

### 已知限制

- `OffsetTimeOriginal` 无法由 piexifjs 1.0.6 写入；该限制会以 NOTE 形式显示在导出报告中。
- HEIC/HEIF、批量/ZIP、100 张照片运行、婴儿年龄、地图和正式产品页面均未实现。
- Safari、Firefox、iOS 和 Android 未测试。
- DPI 未保留。
- 大文件与 100 张照片的内存行为未测量。
