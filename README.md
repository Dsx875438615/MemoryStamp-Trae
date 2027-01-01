# MemoryStamp

> Add dates, places and growing moments to photos — privately in your browser.

MemoryStamp 是一个面向海外家庭用户的照片纪念工具。它为照片底部增加一条不遮挡主体的纪念信息栏，写入拍摄日期、地点、宝宝年龄、昵称或一句小注记，并导出新的 JPEG / 分组 ZIP。所有照片处理都在浏览器本地完成，不上传、不注册、不付费。

- 线上地址（GitHub Pages）：<https://dsx875438615.github.io/MemoryStamp-Trae/>
- 界面默认英文，可切换简体中文（`EN / 中` 或 `?lang=zh-CN`）；水印输出默认英文，并可在高级设置独立切换为英文/中文。详见 [CR-002](docs/changes/CR-002-I18N.md)。
- 首页可直接「试用 1 张 / 3 张示例」，或先选日期水印 / 宝宝成长 / 旅行纪念场景再导入；单张与批量共用同一工作台。详见 [CR-004](docs/changes/CR-004-UX-Optimization.md)。
- 版本：V1.0.0

![首页](docs/screenshots/product-home-desktop.png)

---

## 项目上下文与协作

开发及产品讨论先读 [CONTEXT.md](CONTEXT.md)，再按任务查阅 [AGENTS.md](AGENTS.md)、[PRD](docs/PRD.md)、[TASKS](docs/TASKS.md) 和 [HANDOVER](docs/HANDOVER.md)。以下 V1.0 能力为基线记录；当前状态以 [TASKS](docs/TASKS.md) / [HANDOVER](docs/HANDOVER.md) 为准。

## 1. 产品能力（V1.0）

- 单张或最多 100 张批量导入：JPG / JPEG、PNG、HEIC / HEIF；首页提供同源内置示例，明确标识为演示数据。
- 单张为「预览 + 设置」两栏，两张及以上自动切换为「照片列表 + 预览 + 设置」三栏，不重建编辑会话。
- 场景预设只改显示字段（日期/时间/地点/宝宝年龄），视觉模板只改样式，二者独立。
- 「下载当前照片 JPEG」与「打包所选照片 ZIP」是两个独立操作，当前照片即使未勾选也可单独导出。
- 每张照片独立保存日期、时间、地点；全局共享模板、生日、昵称、注记与 JPEG 质量。
- 离线地点建议：从照片 GPS 本地生成英文附近地点，默认不加载数据，用户主动检测、接受后才进入水印；手工地点始终优先。
- 八种模板（CR-005）：Signature、Gallery、Instant、Diary、Cinema、Milestone、Postcard、Retro Date；支持精选配色、任意不透明 HEX 与一键恢复默认，颜色按模板分别保存。
- 外框模板在照片外侧扩展栏位，Retro Date 为右下角点阵日期叠印（唯一不扩画布的模板）。
- 宝宝年龄：按日历周年计算年 / 月 / 天，支持月末与 2 月 29 日边界。
- 日期可信规则：优先 EXIF `DateTimeOriginal`；缺失时明确提示；绝不使用文件修改时间或当前日期冒充拍摄日期；仅日期照片不编造时间。
- 导出：JPEG（默认质量 0.92），单张直接下载 JPEG，多张按 25 张一组生成 ZIP；重新写入最小 EXIF（Orientation=1，仅在日期时间完整时写入 `DateTimeOriginal` 与原始 `OffsetTimeOriginal`），默认移除 GPS、相机型号、序列号、所有者等敏感字段。
- 批量 ZIP：每 25 张一个 ZIP，100 张得到 4 个包；Web Worker 压缩；页面保留逐个下载链接，不强制触发多次下载。
- 手机端优先：预览优先、横向缩略图、底部固定创建栏。
- 帮助页、隐私页、基础 SEO、GitHub Pages 与 Cloudflare Pages 双平台静态兼容。

## 2. 隐私边界

- 照片字节、EXIF、GPS、地点、生日和文件名不发送到任何服务器。
- 页面只拉取同源静态资源；HEIC 解码器仅在需要时从同源懒加载。
- 不加载第三方分析、广告、字体或像素。
- 本地存储只保存样式偏好，不保存照片。
- 导出文件默认不含精确 GPS；坐标只有用户在“More options”中显式开启时才会印在图片上。

详见 [隐私页](https://dsx875438615.github.io/MemoryStamp-Trae/privacy/) 与 [FEASIBILITY.md](docs/FEASIBILITY.md)。

## 3. 技术栈

React 18 + TypeScript + Vite 6 + Tailwind CSS 3；`exifr` 读取 EXIF，`piexifjs` 写入最小 EXIF，`fflate` 在 Web Worker 中生成 ZIP；HEIC 使用浏览器原生解码优先，失败时懒加载 `heic-decode`（libheif WASM）。纯静态，无后端、无数据库。

## 4. 本地运行

环境：Node.js 24 LTS（CI 与 `.nvmrc` 均使用 24；本地验证使用 Node 24.14.1）。

```bash
# 先在终端进入现有项目目录
npm ci
npm run dev
```

打开终端提示的地址（通常是 <http://localhost:5173/>）。

生产构建与本地预览：

```bash
npm run build
npm run preview
```

## 5. 测试

```bash
npm run docs:check       # 文档链接、编号及状态基础检查
npm run typecheck        # TypeScript 严格检查
npm test                 # Vitest 单元 / 集成测试（含双语字典与上下文导出）
npm run test:tz          # 两个时区各跑一遍全部测试（跨平台）
npm run test:e2e         # 自动构建 + Playwright 真实浏览器测试
npm run test:geo:e2e     # 离线 GPS 专项浏览器测试
npm run context:export   # 生成白名单上下文 ZIP + MANIFEST（输出在 context-export/）
```

CR-004 UX 专项（先构建，再跑验收与截图）：

```bash
npm run build -- --emptyOutDir false
E2E_BROWSER_CHANNEL=chrome node tests/ux/e2e.mjs
E2E_BROWSER_CHANNEL=chrome node tests/ux/screenshots.mjs --label=after
E2E_BROWSER_CHANNEL=chrome node tests/ux/online.mjs   # GitHub Pages 线上专项
```

结果写入 `docs/test-results/ux-e2e.txt` 与 `ux-online.txt`，截图写入 `docs/screenshots/ux-after-*.png`。

E2E 默认使用 Playwright 自带 Chromium；若本机已安装 Chrome/Edge 而未安装 Playwright 浏览器，可设置 `E2E_BROWSER_CHANNEL=chrome` 或 `msedge` 后再运行测试脚本。子路径构建使用 `VITE_BASE_PATH=MemoryStamp-Trae`（`vite.config.ts` 会自动补首尾斜杠）；若某个 shell 会重写以 `/` 开头的环境变量值，请使用这种裸仓库名写法。

当前结果（2026-12-01 接手复验）：

- 类型检查、文档检查：通过。
- 单元 / 集成测试：**204 / 204 通过**；双时区（Asia/Shanghai、America/Los_Angeles）各 204 / 204。
- 产品 E2E：本机 Chrome 通道根路径与 `/MemoryStamp-Trae/` 子路径各 **92 / 92 通过**；离线地理 E2E **26 / 26**。
- CR-004 UX 验收：**30 PASS / 0 FAIL / 2 NOT_TESTED**（UX-001–030 自动化通过；UX-031 真机、UX-032 用户抽测如实未测），见 [ux-e2e.txt](docs/test-results/ux-e2e.txt)。
- GitHub Pages 线上复验：产品 E2E **92 / 92**、CR-004 线上专项 **10 / 10**（[ux-online.txt](docs/test-results/ux-online.txt)）；部署 run 46607144542 成功。
- 线上地址：<https://dsx875438615.github.io/MemoryStamp-Trae/>（线上 E2E 结果见历史日志，本轮未重新部署）。
- 构建：`npm run build` 通过；主包约 449 KB（gzip 150 KB），HEIC WASM 为懒加载块。
- 证据：[docs/test-results](docs/test-results)、[docs/TEST_CASES.md](docs/TEST_CASES.md)。

E2E 实际执行的内容包括（不是“代码写完”的声明）：

- 真实 JPEG（含 GPS 与 Orientation 6）导入、预览、方向、长文本、模板切换、导出、二次解析。
- 真实 HEVC 编码的 HEIC 样本导入、WASM 解码、日期读取、导出、GPS 移除。
- 无 EXIF、仅日期 EXIF、手动日期 / 时间、损坏文件、透明 PNG。
- 100 张批量导入与导出，4 个 ZIP 各 25 张；100 张全部回读校验日期、GPS、方向和像素宽度。
- 刷新后照片清空、样式偏好保留。
- 全流程网络监控：无跨域请求、无资源 404、无未捕获异常。

## 6. HEIC / HEIF 说明

- 使用真实 HEVC 编码样本验证，不是重命名的 JPEG。
- Chromium：原生解码失败后懒加载 `libheif-js` WASM，已在 Playwright Chromium 131 上通过导入、预览与导出。
- HEIC 的 EXIF 从 HEIF 的 `Exif` item 中提取 TIFF 后再解析；日期、GPS、方向均可读取。
- HEIC 像素已由解码器按容器方向摆正，渲染时不再重复应用 EXIF Orientation。
- 未验证：iPhone Safari 的原生 HEIC 解码路径、真实 iPhone / Android 设备、Cloudflare Pages 的实际线上部署。详见 [FEASIBILITY.md](docs/FEASIBILITY.md)。

## 7. 目录

```text
src/
  app/                  产品首页、工作台与页面组件
  pages/                帮助页、隐私页
  features/
    heic/               原生优先 + WASM 兜底的 HEIC 解码与 HEIF Exif 提取
    exif/               EXIF 读取、最小 EXIF 写入
    decode/             JPEG/PNG 解码（先剥离方向再自行旋转）
    babyAge/            日历年龄算法
    render/             方向矩阵、布局与 Canvas 渲染
    stamp/              文案、日期来源、输出语言与场景预设（presets.ts）
    export/             JPEG 导出、校验、分组 ZIP
    batch/              25 张分组、命名去重、并发队列
    import/             文件计划、缩略图、内置示例（samples.ts）
    settings/           仅样式偏好（含 outputLang）的 localStorage
  workers/              ZIP Worker
tests/
  fixtures/             非隐私测试样本（含真实 HEIC）
  e2e/product.mjs       产品级真实浏览器测试
  ux/e2e.mjs            CR-004 UX-001–032 验收脚本
  ux/screenshots.mjs    改造前后截图脚本
docs/                   可行性、测试用例、部署、依赖、截图与结果
```

## 8. 部署

- GitHub Pages：推送 `main` 后由 `.github/workflows/deploy-pages.yml` 自动执行类型检查、单测、构建与部署；base path 自动解析为 `/<repo>/`。
- Cloudflare Pages（兼容性已验证，尚未实际部署）：构建命令 `npm run build`，输出目录 `dist`，环境变量 `VITE_BASE_PATH=/`。
- 详细步骤与回滚见 [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)。

## 9. 未验证事项（明确标注）

- iPhone Safari 实机与 Android Chrome 实机上的选择、预览、HEIC、单张 / ZIP 下载。
- Safari 原生 HEIC 解码路径；当前只在 Chromium 的 WASM 路径上实测。
- Microsoft Edge 单独实机（与 Chromium 同内核，但未单独跑）。
- Cloudflare Pages 的实际线上部署与自定义域名。
- 极高像素（例如 48MP）单张照片在低内存手机上的峰值内存。

这些项目不会被标记为“已通过”。实机验收步骤见 [docs/TEST_CASES.md](docs/TEST_CASES.md)。

## 10. 基线 V1.0 范围（当前以 PRD 为准）

账号、支付、云存储、AI 生成、PDF 相册、地图逆地理编码、跨设备同步。核心功能不依赖后端。离线 GPS 已按 [CR-003](docs/changes/CR-003-GPS-Offline.md) 验收并集成，见 [GPS_FEASIBILITY](docs/GPS_FEASIBILITY.md)。
