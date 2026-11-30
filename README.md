# MemoryStamp — 阶段 0 与阶段 1 可行性 PoC

本仓库**不是 MemoryStamp 正式产品站点**。它是 `MemoryStamp_Codex_Development_Spec.md` 中
阶段 0 + 阶段 1 的交付物：

- **阶段 0** —— 可运行的项目骨架（Vite + React + TypeScript），包含类型检查、生产构建与自动化测试。
- **阶段 1** —— 一条完整的单张照片闭环，基于真实文件字节完成验证：

```
JPEG/PNG 文件
  → 用 exifr 读取原始 EXIF（DateTimeOriginal / OffsetTimeOriginal / GPS / Orientation）
  → 解码像素，避免浏览器重复应用方向
  → 预览已正确旋转的照片
  → 在照片下方添加信息条（绝不覆盖照片）
  → 编码 JPEG 并写入全新的精简 EXIF 块
  → 解码并重新解析导出的 JPEG，校验尺寸、日期、方向与 GPS 移除
```

一切都只在浏览器本地运行。没有任何照片字节、EXIF、GPS、文件名或统计数据离开当前标签页。

**在线演示：** <https://dsx875438615.github.io/MemoryStamp-Trae/> —— 由仓库内置的
GitHub Actions 工作流部署，并于 2026-11-30 通过线上 E2E 套件验证。

## 快速开始（无需前端经验）

1. 安装 **Node.js 20 或更高版本**（推荐 22 LTS）：<https://nodejs.org/>。
2. 在本项目文件夹中打开终端。
3. 首次安装依赖：

   ```bash
   npm install
   ```

4. 启动应用：

   ```bash
   npm run dev
   ```

5. 打开终端输出的地址（通常是 <http://localhost:5173>）。
6. 将一张 **JPEG 或 PNG** 拖入页面。对比两个预览，然后点击
   **导出 JPEG 并校验**。浏览器会下载 `*_memorystamp.jpg`，
   校验面板会列出从该实际文件重新读出的各项检查结果。
7. 点击 **下载 ZIP**，下载包含同一张已校验 JPEG 的 `memorystamp-YYYY-MM.zip`。
   这是单张照片 ZIP；批量 ZIP 不属于本阶段范围。

如果终端提示找不到命令，请确认你位于包含 `package.json` 的文件夹内。

## 已验证内容（及验证方式）

| 领域 | 结果 | 证据 |
|---|---|---|
| TypeScript 类型检查 | PASS | `docs/test-results/typecheck.txt` |
| 生产构建 | PASS | `docs/test-results/build.txt` |
| 单元/集成测试 | **62 / 62 通过** | `docs/test-results/unit.txt` |
| 其他时区下的测试 | **62 / 62**，覆盖 UTC、Asia/Shanghai、America/Los_Angeles | `docs/test-results/unit-tz-los-angeles.txt` |
| Chromium E2E（站点根路径） | **43 / 43 项检查通过** | `docs/test-results/e2e-root.txt` |
| Chromium E2E（`/MemoryStamp-Trae/` 子路径） | **43 / 43 项检查通过** | `docs/test-results/e2e-subpath.txt` |
| Chromium E2E（GitHub Pages 线上地址） | **43 / 43 项检查通过** | `docs/test-results/e2e-online.txt` |
| 单张照片，EXIF 日期 + GPS + Orientation 6 | PASS | E2E 场景 1，截图 |
| 无 EXIF 照片（不伪造日期） | PASS | E2E 场景 2 |
| 透明 PNG → 白底压平的 JPEG | PASS | E2E 场景 3 |
| 损坏/无法解码文件的错误提示 | PASS | E2E 场景 4 |
| 人工修正日期并写入 EXIF | PASS | E2E 场景 5 |
| 仅日期 EXIF（不虚构时间） | PASS | E2E 场景 6 |
| 单张照片 ZIP 下载（Web Worker） | PASS | E2E 场景 1 的 ZIP 检查 |
| 所有 HTML/CSS/JS/favicon/worker 资源均能在 base path 下加载 | PASS | E2E P2 |
| 无跨域网络请求 | PASS | E2E P1 |

详细结果、实测限制与未测试项：**[docs/FEASIBILITY.md](docs/FEASIBILITY.md)**。

截图：[编辑界面](docs/screenshots/phase1-editor.png) ·
[导出校验结果](docs/screenshots/phase1-verified.png)。

## 命令

```bash
npm run dev        # 开发服务器
npm run typecheck  # 仅做 TypeScript 类型检查
npm test           # 单元与元数据往返测试（Vitest）
npm run test:tz    # 在另外两个时区运行单元测试
npm run build      # 类型检查 + 生产构建到 dist/
npm run preview    # 本地预览生产构建（默认端口 4173）
```

### 浏览器端到端测试

E2E 测试使用 Playwright 和真实的 Chromium：

```bash
npx playwright install --with-deps chromium
npm run build
npm run preview -- --port 4173         # 保持运行，另开一个终端
npm run test:e2e
```

要验证与 `username.github.io/MemoryStamp-Trae/` 完全一致的**子路径构建**：

```bash
VITE_BASE_PATH=/MemoryStamp-Trae/ npm run build
rm -rf /tmp/pages-site && mkdir -p /tmp/pages-site
cp -r dist /tmp/pages-site/MemoryStamp-Trae
(cd /tmp/pages-site && python3 -m http.server 4180)
# 在另一个终端运行：
E2E_BASE_URL=http://127.0.0.1:4180/MemoryStamp-Trae/ npm run test:e2e
```

E2E 测试会上传 `tests/fixtures/*` 中的文件，导出真实 JPEG 和 ZIP，用
exifr/jpeg-js/fflate 重新解析下载得到的字节，并在 base path 下任何资源返回
HTTP 4xx/5xx 时判定失败。截图会更新到 `docs/screenshots/`。

### 重新生成测试照片

样张已提交到仓库，因此这一步是可选的。重新生成需要 ImageMagick（`convert`），
并使用 piexifjs 注入合成的 EXIF：

```bash
npm run fixtures
```

样张不包含任何真实人物的数据。

## 部署到 GitHub Pages（零编码）

![GitHub Pages 部署步骤](docs/deployment/github-pages-steps.svg)

> 示意图，非 GitHub 真实截图；界面文字以 GitHub 当前版本为准。

1. **创建仓库。** 登录 GitHub → **New repository** → 命名为
   `MemoryStamp-Trae` → 选择 **Public** → **Create repository**。
2. **上传本项目。** 使用 GitHub Desktop（“Add local repository” → publish），或浏览器中的
   **Add file → Upload files**。上传项目内容，**不要**上传 `node_modules/` 或 `dist/`。
3. **启用 Pages。** 在仓库中进入 **Settings → Pages → Build and deployment**。
4. **将 Source 设为 “GitHub Actions”。** 不要选择 “Deploy from a branch”。工作流已经位于
   `.github/workflows/deploy-pages.yml`。
5. **推送到 `main`。** 工作流会运行 **Deploy to GitHub Pages**：依次安装、类型检查、
   测试、按正确的 base path 构建并部署。
6. **打开** `https://<your-username>.github.io/<repository-name>/`。本仓库已经上线于
   <https://dsx875438615.github.io/MemoryStamp-Trae/>。

工作流会自动为项目站点使用 `/<repository-name>/`，为 `<username>.github.io` 根站点使用 `/`。
如果你绑定了**自定义域名**，请在 **Settings → Secrets and variables → Actions → Variables →
New variable** 中添加名为 `VITE_BASE_PATH`、值为 `/` 的仓库变量，然后重新运行工作流。

常见问题：

| 现象 | 解决方法 |
|---|---|
| 页面能打开，但 CSS/JS 404 | 仓库名必须与 base path 匹配；或显式设置 `VITE_BASE_PATH` 后重新运行。 |
| Actions 在部署阶段失败 | Settings → Pages → Source 必须为 **GitHub Actions**，且工作流需要 `pages: write` / `id-token: write` 权限（已配置）。 |
| `Configure Pages` 返回 403 | Actions Token 无法创建 Pages 站点。需要仓库管理员在 **Settings → Pages → Source: GitHub Actions** 中手动启用一次，然后重新运行工作流。 |
| 推送后仍是旧内容 | 等待工作流完成；检查 **Actions** 标签页。 |
| 工作流没有运行 | 工作流监听 `main` 分支。请将默认分支重命名为 `main`，或修改工作流中的 `branches: [main]`。 |

## 部署到 Cloudflare Pages

![Cloudflare Pages 部署步骤](docs/deployment/cloudflare-pages-steps.svg)

> 示意图，非 Cloudflare 真实截图。

1. Cloudflare 控制台 → **Workers & Pages → Create → Pages → Connect to Git**。
2. 选择 `memorystamp` 仓库和 `main` 分支。
3. 构建设置：**Framework preset: Vite**、**Build command: `npm run build`**、
   **Build output directory: `dist`**。
4. 环境变量（可选）：`VITE_BASE_PATH=/`（根路径部署为默认值）。
5. **Save and Deploy**。每次推送到 `main` 都会重新构建站点。
6. 在 **Custom domains** 下添加自定义域名；保持 `VITE_BASE_PATH=/`。

`npm run build` 之后也可使用 CLI：

```bash
npx wrangler pages deploy dist --project-name memorystamp
```

仓库已包含 `wrangler.toml`、`public/_headers`、`public/.nojekyll` 和 `public/404.html`。
Cloudflare 从 `/` 提供服务；GitHub Pages 项目站点从 `/<repo>/` 提供服务。
同一个 `VITE_BASE_PATH` 设置即可同时覆盖两者。

## 验证已部署地址（不仅是首页）

同一套 E2E 套件可以对真实部署运行：

```bash
E2E_BASE_URL=https://<your-username>.github.io/MemoryStamp-Trae/ npm run test:e2e
```

它会执行真实的浏览器上传，并验证：

1. 页面和所有资源都能在 base path 下加载（无 404）；
2. 从 JPEG 中读出 EXIF 日期与方向；
3. 生成水印预览；
4. 导出 JPEG 可下载，且其字节可被重新解析（尺寸、日期、方向、GPS）；
5. ZIP 可下载、可打开，且包含同一张已校验的 JPEG；
6. 没有任何请求离开站点来源。

> **线上状态：** 已于
> <https://dsx875438615.github.io/MemoryStamp-Trae/> 部署并验证。GitHub Actions 的
> 构建/部署均成功，线上地址的 E2E 运行于 2026-11-30 通过 **43/43** 项检查。Cloudflare Pages
> 已配置但尚未部署。

## 明确不在范围内

- HEIC/HEIF 解码 —— 以明确的“阶段 2”提示拒绝；绝不静默接受。
- 批量导入、批量/按月分组 ZIP、100 张照片运行 —— 阶段 3。
- 婴儿年龄、旅行地图、正式产品页面、SEO —— 更晚阶段。
- Safari/iOS/Android 真机验证 —— **未测试**；见 FEASIBILITY.md。
- 写入 `OffsetTimeOriginal` —— piexifjs 1.0.6 没有该标签的定义。本地墙上时钟时间原样保留；
  该限制会在界面报告中显示。

## 仓库结构

```
src/
  features/exif/        read raw EXIF, build minimal export EXIF
  features/render/      orientation matrix, bar layout, canvas renderer, templates
  features/stamp/       watermark content rules and honest date notices
  features/export/      JPEG encode, EXIF insert, export verification, ZIP
  workers/              ZIP compression Web Worker (base-path aware)
  poc/                  Phase 1 single-photo UI
  utils/                date parsing, file rules, JPEG/PNG metadata stripping
public/                 favicon, 404, .nojekyll, Cloudflare _headers
.github/workflows/      GitHub Pages build + deploy
tests/
  *.test.ts             Vitest unit + Node EXIF/ZIP tests
  e2e/single-photo.mjs  real Chromium scenario run (root or subpath)
  fixtures/             generated sample photos (no private data)
scripts/                fixture generator
docs/                   feasibility, task list, test cases, deployment guides
```

## 隐私模型

- EXIF 从内存中的原始 `File` 读取。
- 解码使用一份已剥离元数据的副本，确保方向只应用一次。
- 渲染使用 Canvas API；导出使用 `canvas.toBlob` 加一个按白名单重建的 EXIF 块。原始 EXIF
  从不复制。
- 导出校验步骤会重新读取生成的文件，一旦 GPS、相机元数据或错误方向进入文件就明确报错。
- 没有服务端组件、上传接口、统计调用或外部字体/CDN 请求。
