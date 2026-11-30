# 部署（GitHub Pages 与 Cloudflare Pages）

> 状态：**GitHub Pages 已部署并验证**，地址为
> <https://dsx875438615.github.io/MemoryStamp-Trae/>。Actions 的构建与部署任务均成功，
> 线上地址 E2E 于 2026-11-30 通过 **43/43** 项检查。Cloudflare Pages 已配置但
> **尚未部署**（无 Cloudflare Token），因此不声称任何 Cloudflare 线上地址。

## 同一份构建为何能同时用于两个目标

`vite.config.ts` 读取 `VITE_BASE_PATH`：

| 托管方 | URL 形态 | `VITE_BASE_PATH` |
|---|---|---|
| GitHub Pages 项目站点 | `https://user.github.io/MemoryStamp-Trae/` | `/MemoryStamp-Trae/`（自动） |
| GitHub Pages 用户站点 | `https://user.github.io/` | `/`（自动） |
| GitHub Pages + 自定义域名 | `https://example.com/` | `/`（仓库变量） |
| Cloudflare Pages | `https://memorystamp.pages.dev/` | `/`（默认） |
| Cloudflare + 自定义域名 | `https://example.com/` | `/`（默认） |

GitHub Actions 工作流会计算该值；通常你无需修改任何内容。

已能感知 base path 的资源：

- `index.html` 的 script/CSS 标签：由 Vite 重写。
- favicon：`%BASE_URL%favicon.svg`。
- ZIP Web Worker：`new Worker(new URL('../../workers/zipWorker.ts', import.meta.url), { type: 'module' })`
  → 输出为 `assets/zipWorker-*.js`，并从 base path 加载（已验证）。
- 本阶段没有 WASM 或外部字体文件，因此没有其他需要重写的内容。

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
界面截图见 README（`docs/deployment/`）。

## Cloudflare Pages

1. 控制台 → **Workers & Pages → Create → Pages → Connect to Git**。
2. 选择仓库和 `main` 分支。
3. 构建命令 `npm run build`；输出目录 `dist`；Node 20（已包含 `.nvmrc`）。
4. 可选环境变量 `VITE_BASE_PATH=/`（根路径已是默认值）。
5. 部署。在 **Custom domains** 下添加自定义域名。

CLI：

```bash
npm run build
npx wrangler pages deploy dist --project-name memorystamp
```

已包含 `wrangler.toml` 和 `public/_headers`。GitHub Pages 会忽略 `_headers`；它是为
Cloudflare 的安全响应头与不可变资源缓存而准备的。

## 实际执行过的本地验证

```bash
# Root (Cloudflare-like)
npm run build
npm run preview -- --port 4173
npm run test:e2e

# GitHub Pages project subpath
VITE_BASE_PATH=/MemoryStamp-Trae/ npm run build
mkdir -p /tmp/pages-site
cp -r dist /tmp/pages-site/memorystamp
(cd /tmp/pages-site && python3 -m http.server 4180)
E2E_BASE_URL=http://127.0.0.1:4180/MemoryStamp-Trae/ npm run test:e2e
```

两次运行均为 **43/43 项检查**，包括：
- EXIF 读取、水印预览、JPEG 导出与字节级重新解析；
- ZIP 下载、解包，并重新解析其中的 JPEG；
- Worker 资源从 `./assets/zipWorker-*.js` 加载；
- base path 下所有 HTML/CSS/JS/favicon/worker 均无 HTTP ≥ 400；
- 无跨域请求。

日志：`docs/test-results/e2e-root.txt`、`docs/test-results/e2e-subpath.txt`。

## 线上地址验收（凭据就绪前受阻）

```bash
E2E_BASE_URL=https://<user>.github.io/MemoryStamp-Trae/ npm run test:e2e
# or
E2E_BASE_URL=https://<project>.pages.dev/ npm run test:e2e
```

这会对公开地址执行完整的上传 → EXIF → 水印 → JPEG → ZIP 流程。
它**不只**检查首页是否返回 200。

解除阻塞所需条件：

- GitHub：一个包含本代码的仓库，已为 GitHub Actions 启用 Pages，并具备
  Actions 运行权限；或
- Cloudflare：一个已连接该仓库的 Pages 项目，或为 `wrangler` 准备
  `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID`。

提供上述 Cloudflare 凭据后即可执行 Cloudflare 线上运行并记录日志。GitHub Pages 已于
2026-11-30 完成线上部署与验收；Cloudflare 在取得凭据前仍为**未部署**。

## 不在范围内

- 自定义域名 DNS 配置、CI 密钥、监控、法律页面、SEO。
- GitHub Actions 已在 GitHub 上实际运行：2026-11-30 的 build 与 deploy 均成功。
- Cloudflare Pages 部署与线上验收（缺少 Token）。
