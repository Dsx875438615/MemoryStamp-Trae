# 部署（GitHub Pages 与 Cloudflare Pages）

> 状态：**GitHub Pages 已部署并验证**，地址为
> <https://dsx875438615.github.io/MemoryStamp-Trae/>。2026-11-30 推送 V1.0 后
> Actions 构建与部署成功，**线上 E2E 91/91 通过**。Cloudflare Pages 配置已保留，
> 但本环境无 Cloudflare Token，**尚未实际部署**，因此不声称任何 Cloudflare 线上地址。
> 本地根路径与 `/MemoryStamp-Trae/` 子路径构建均已完成 **91/91** 项 Chromium E2E 检查。

## 同一份构建为何能同时用于两个目标

`vite.config.ts` 读取 `VITE_BASE_PATH`：

| 托管方 | URL 形态 | `VITE_BASE_PATH` |
|---|---|---|
| GitHub Pages 项目站点 | `https://user.github.io/MemoryStamp-Trae/` | `/MemoryStamp-Trae/`（自动） |
| GitHub Pages 用户站点 | `https://user.github.io/` | `/`（自动） |
| GitHub Pages + 自定义域名 | `https://example.com/` | `/`（仓库变量） |
| Cloudflare Pages | `https://memorystamp.pages.dev/` | `/`（默认） |
| Cloudflare + 自定义域名 | `https://example.com/` | `/`（默认） |

GitHub Actions 工作流会计算该值；通常无需手动修改。

已能感知 base path 的资源：

- `index.html`、`how-it-works/index.html`、`privacy/index.html` 的 script/CSS 标签：由 Vite 重写。
- favicon 与示例图片：`%BASE_URL%...`。
- ZIP Web Worker：`new Worker(new URL('../../workers/zipWorker.ts', import.meta.url), { type: 'module' })`
  → 输出为 `assets/zipWorker-*.js`，并从 base path 加载（已验证）。
- HEIC 解码器：`heic-decode` / `libheif-js` 通过动态 `import()` 拆成约 2.04 MB 的懒加载块，
  仅在用户导入 HEIC 时从同源加载；chunk 路径由 Vite 的 base 自动重写（已在子路径实测）。
- 没有外部字体或 CDN 依赖。

## 构建产物（V1.0）

- 三个静态页面：`/`、`/how-it-works/`、`/privacy/`。
- 主包约 349 KB（gzip 约 116 KB）；HEIC 解码块约 2.04 MB（gzip 约 714 KB），按需加载。
- `public/robots.txt`、`public/favicon.svg`、`404.html`（Vite 入口，构建后为 dist/404.html）、`public/_headers`、
  `public/.nojekyll` 随构建复制。

## GitHub Pages

1. 创建一个**公开**仓库（本仓库为 `MemoryStamp-Trae`）。
2. 将本项目推送到 `main`（不要提交 `node_modules/` 或 `dist/`）。
3. 仓库 **Settings → Pages → Build and deployment → Source: GitHub Actions**。
4. 内置的 `.github/workflows/deploy-pages.yml` 会在每次推送到 `main` 时运行：
   安装 → 类型检查 → 测试 → 按计算出的 base 构建 → 部署。
5. 打开 `https://<user>.github.io/<repository-name>/`。本仓库已上线于
   <https://dsx875438615.github.io/MemoryStamp-Trae/>。

如果 `actions/configure-pages` 返回 **403 “Resource not accessible by integration”**，说明
Actions Token 无法创建 Pages 站点。需要仓库管理员打开一次
**Settings → Pages → Build and deployment → Source: GitHub Actions**，然后重新运行工作流。
这是唯一需要手动完成的步骤；之后推送会自动部署。

如果你使用自定义域名，请创建一个名为 `VITE_BASE_PATH`、值为 `/` 的仓库变量
（**Settings → Secrets and variables → Actions → Variables**），然后重新运行工作流。

## Cloudflare Pages

1. 控制台 → **Workers & Pages → Create → Pages → Connect to Git**。
2. 选择仓库和 `main` 分支。
3. 构建命令 `npm run build`；输出目录 `dist`；Node 24 LTS（`.nvmrc` 与 GitHub Actions 保持一致）。
4. 可选环境变量 `VITE_BASE_PATH=/`（根路径已是默认值）。
5. 部署。在 **Custom domains** 下添加自定义域名。

CLI：

```bash
npm run build
npx wrangler pages deploy dist --project-name memorystamp
```

已包含 `wrangler.toml` 和 `public/_headers`。GitHub Pages 会忽略 `_headers`；它是为
Cloudflare 的安全响应头与不可变资源缓存而准备的。

## 实际执行过的本地验证（2026-11-30）

```bash
# 根路径（Cloudflare 形态）
npm run build
# 已有 http://127.0.0.1:4173 上的 vite preview 时直接运行
node tests/e2e/product.mjs

# GitHub Pages 项目子路径
VITE_BASE_PATH=/MemoryStamp-Trae/ npm run build
rm -rf /tmp/site/MemoryStamp-Trae && mkdir -p /tmp/site
cp -r dist /tmp/site/MemoryStamp-Trae
(cd /tmp/site && python3 -m http.server 4175 --bind 127.0.0.1)
E2E_BASE_URL=http://127.0.0.1:4175/MemoryStamp-Trae/ node tests/e2e/product.mjs
```

两次均为 **91/91 项检查**，覆盖：

- 首页 / 帮助页 / 隐私页、英文 SEO 与 JSON-LD；
- EXIF 读取、水印预览、JPEG 导出与字节级重新解析；
- 真实 HEIC 的 WASM 解码、日期读取、导出与 GPS 移除；
- 100 张批量导入、4 个 ZIP × 25 张、100 张逐张回读；
- 手机 390×844 布局、预览顺序、底部固定创建栏与手机端导出；
- Worker 与 HEIC 懒加载块在 base path 下无 HTTP ≥ 400；
- 全流程无跨域请求、无未捕获异常。

日志：`docs/test-results/e2e-root.txt`、`e2e-subpath.txt`、`e2e-latest.txt`；
截图：`docs/screenshots/product-*.png`。

## 线上地址验收

```bash
E2E_BASE_URL=https://dsx875438615.github.io/MemoryStamp-Trae/ node tests/e2e/product.mjs
# Cloudflare 部署后
E2E_BASE_URL=https://<project>.pages.dev/ node tests/e2e/product.mjs
```

这会对公开地址执行完整的上传 → EXIF → 水印 → JPEG → ZIP 流程，而不只检查首页是否返回 200。

## 不在范围内 / 未验证

- Cloudflare Pages 的实际部署与线上验收（缺少 `CLOUDFLARE_API_TOKEN` / 账户）。
- 自定义域名 DNS、CI 密钥、监控。
- iPhone Safari / Android Chrome 实机与 Safari 原生 HEIC 路径（详见 `docs/FEASIBILITY.md` 第 8 节）。
