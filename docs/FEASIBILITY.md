# MemoryStamp 阶段 1 技术可行性验证报告

- 文档版本：1.0
- 验证日期：2026-11-30（阶段 1 初测 2026-11-22；ZIP/子路径 2026-11-29；GitHub Pages 线上验收 2026-11-30）
- 验证范围：**仅阶段 0 与阶段 1**（项目骨架 + 单张照片闭环）
- 代码位置：本仓库根目录
- 结论（先行）：在**已验证的 Chromium 131 + JPEG/PNG** 范围内，单张照片“读 EXIF → 正确方向显示 → 底部信息条 → 导出 JPEG → 回读校验”的技术路径成立。HEIC、Safari、iOS/Android 实机、批量场景**尚未验证**，不能据此宣称完整 MVP 已可行。

---

## 1. 阶段目标与验收口径

来自需求文档第 14 节与第 2 节：

| 阶段 1 要求 | 本仓库是否覆盖 | 证据 |
|---|---|---|
| 选择一个文件，读取 EXIF 并在界面显示 | 是 | E2E S1/S2/S6；[MetadataPanel](file:///workspace/MemoryStamp-Trae/src/poc/MetadataPanel.tsx) |
| 显示原图与加水印预览 | 是 | E2E S1；预览截图 |
| 导出 JPEG | 是 | E2E S1–S6 |
| 导出后重新解析文件，确认尺寸、日期、方向、GPS 状态 | 是 | `verifyExportedJpeg` + E2E 对下载文件的 Node 二次解析 |
| 不要求批量、HEIC、正式页面、自动部署 | 未实现，符合范围 | 页面与文档均明确标注 |
| 兼容性问题必须记录，不得用“代码写完”代替实际验证 | 是 | 本文第 6、7 节；E2E 日志 |

阶段 0（项目骨架、可运行、可构建、可测试）同样完成，见第 4 节命令结果。

---

## 2. 验证环境

```text
OS        Linux 6.18.5 x86_64 (remote CI sandbox)
Node.js   v24.1.0
npm       11.4.2
Browser   Playwright Chromium 131.0.6778.33 (headless)
Playwright 1.49.1
```

运行环境不是目标用户的真实设备；它只能用来说明“在该浏览器内核上实测通过”。iPhone、Android、Safari 的结论见第 7 节。

---

## 3. 技术栈与依赖

| 用途 | 依赖 | 版本 | 许可证 |
|---|---|---|---|
| UI | React / React DOM | 18.3.1 | MIT |
| 构建 | Vite | 6.0.3 | MIT |
| 语言 | TypeScript | 5.6.3 | Apache-2.0 |
| 样式 | Tailwind CSS | 3.4.17 | MIT |
| EXIF 读取 | exifr | 7.1.3 | MIT |
| EXIF 写入 | piexifjs | 1.0.6 | MIT |
| ZIP | fflate | 0.8.2 | MIT |
| 单测/集成 | Vitest | 3.2.4 | MIT |
| E2E | Playwright | 1.49.1 | Apache-2.0 |
| 测试内 JPEG 编解码 | jpeg-js | 0.4.4 | BSD-3-Clause |

完整清单与传递依赖策略见 [DEPENDENCIES.md](DEPENDENCIES.md)。

---

## 4. 实测命令与结果

全部命令均在 `/workspace/memorystamp` 执行，原始日志保存在 `docs/test-results/`。

### 4.1 类型检查

```bash
npm run typecheck
```

结果：退出码 0，无 TypeScript 错误。日志：[typecheck.txt](test-results/typecheck.txt)。

### 4.2 单元与元数据闭环测试

```bash
npm test
```

结果：**9 个测试文件，62 个测试全部通过**。

覆盖内容：

| 测试文件 | 数量 | 覆盖点 |
|---|---:|---|
| `tests/exifDate.test.ts` | 12 | EXIF 日期字符串解析、闰年、非法日期、无时间、非法时间忽略、时区不偏移、格式化、EXIF 序列化 |
| `tests/orientation.test.ts` | 6 | EXIF Orientation 1–8 的矩阵与宽高交换、非法值回退 |
| `tests/layout.test.ts` | 8 | 自动折行、超长单词硬断、空内容不占高度、条高随行数增长、字号上下限、文本不进入照片区 |
| `tests/fileRules.test.ts` | 9 | 50 MB 边界、0 字节、HEIC 明确拒绝、扩展名/MIME 冲突、导出文件名 |
| `tests/stampContent.test.ts` | 8 | 日期/时间/地点/备注顺序、空字段不显示占位符、缺失日期不伪造、仅日期提示 |
| `tests/metadata.test.ts` | 6 | 原始 EXIF 字段提取、GPS 范围、缺失/非法状态、方向归一化 |
| `tests/exifRoundtrip.test.ts` | 5 | **真实 JPEG 字节**：写入最小 EXIF → exifr 复读；GPS/相机/序列号移除；仅日期不写时间；非法日期拒写 |
| `tests/imageBytes.test.ts` | 6 | 解码前剥离 JPEG EXIF、PNG eXIf 结构移除、无 EXIF 时字节不变 |
| `tests/zipExport.test.ts` | 2 | 单张 ZIP 内容与文件名、按月命名 |

日志：[unit.txt](test-results/unit.txt)。

### 4.3 时区独立性

```bash
TZ=UTC npx vitest run
TZ=Asia/Shanghai npx vitest run
TZ=America/Los_Angeles npx vitest run
```

结果：三种时区均为 **62/62 通过**，验证日期处理不依赖 `Date` 自动时区转换。

日志：[unit-tz-los-angeles.txt](test-results/unit-tz-los-angeles.txt)。

### 4.4 生产构建

```bash
npm run build
```

结果：成功。产物约 323 KB（JS 296.62 KB / gzip 102.57 KB，CSS 16.89 KB / gzip 3.95 KB，ZIP Worker 8.93 KB）。日志：[build.txt](test-results/build.txt) · [build-subpath.txt](test-results/build-subpath.txt)。

### 4.5 真实浏览器端到端（根路径 + GitHub Pages 子路径）

```bash
# 根路径（Cloudflare Pages / 自定义域名形态）
npm run build
rm -rf /tmp/root-site && mkdir -p /tmp/root-site
cp -r dist/. /tmp/root-site/
(cd /tmp/root-site && python3 -m http.server 4181)
E2E_BASE_URL=http://127.0.0.1:4181/ npm run test:e2e

# GitHub Pages 项目页形态
VITE_BASE_PATH=/MemoryStamp-Trae/ npm run build
# 用静态服务器把 dist 映射到 /MemoryStamp-Trae/
E2E_BASE_URL=http://127.0.0.1:4180/MemoryStamp-Trae/ npm run test:e2e
```

结果：两种路径均为 **43/43 项检查通过**。E2E 使用 Chromium 真实解码、Canvas 渲染、Worker 压缩、下载文件，并在 Node 中用 exifr + jpeg-js + fflate 重新解析下载得到的字节。

日志：[e2e-root.txt](test-results/e2e-root.txt) · [e2e-subpath.txt](test-results/e2e-subpath.txt)。

### 4.6 GitHub Pages 线上验收

2026-11-30 已部署到 <https://dsx875438615.github.io/MemoryStamp-Trae/>，GitHub Actions 的
build 与 deploy 两个 job 均成功。随后对线上地址执行同一套浏览器验收：

```bash
E2E_BASE_URL=https://dsx875438615.github.io/MemoryStamp-Trae/ npm run test:e2e
```

结果：**43/43 项检查通过**。HTML、CSS、JS、favicon 与 ZIP Worker 均从
`/MemoryStamp-Trae/` 加载，无 4xx/5xx；下载 ZIP 内的 JPEG 再次通过日期、方向、尺寸与
GPS 移除校验。日志：[e2e-online.txt](test-results/e2e-online.txt)。

| 场景 | 验证内容 | 结果 |
|---|---|---|
| S1 完整 EXIF | 1600×1200 原始像素、Orientation 6、GPS、相机型号；预览转为 1200 宽；导出后日期逐字符一致、Orientation=1、无 GPS、无相机/序列号、像素为 1200×(1600+条高) | PASS |
| S1 长文本 | 长地点 + 长备注启用后信息条增高，不覆盖照片、不崩溃 | PASS |
| S1 GPS 隐私 | 默认隐藏坐标，点击“显示”后才显示 | PASS |
| S1 ZIP | 下载 `memorystamp-2024-06.zip`；ZIP 内仅一张 JPEG；解压后日期/方向/尺寸正确、无 GPS；Worker 脚本从 base path 加载 | PASS |
| S2 无 EXIF | 状态为 missing；日期字段开启时导出被阻止；提示“不使用文件修改时间”；关闭日期后可导出；不伪造 DateTimeOriginal；空内容不增加信息条，输出仍为 1600×1200 | PASS |
| S3 透明 PNG | 接受 PNG；导出 900 宽 + 信息条；透明区域被白底填充 | PASS |
| S4 损坏文件 | `sample-corrupt.jpg` 给出可读错误；随后仍可正常加载有效照片 | PASS |
| S5 人工改日期 | 输入 2023-05-20 09:15 后，水印与导出 EXIF 均为 `2023:05:20 09:15:00` | PASS |
| S6 仅日期 EXIF | 识别为有效日期、提示不会写时间；导出不含 DateTimeOriginal；水印仍有日期 | PASS |
| P1 网络隐私 | 全流程仅本地请求，无跨域/上传请求 | PASS |
| P2 资源加载 | HTML、CSS、JS、favicon、Worker 均在 base path 下返回 2xx，无 404 | PASS |

截图：

- [编辑与两种预览](screenshots/phase1-editor.png)
- [导出后校验结果](screenshots/phase1-verified.png)

---

## 5. 关键实现决策与依据

### 5.1 原始 EXIF 日期不经 `Date` 转换

exifr 默认会把 `DateTimeOriginal` 复活成 JS `Date`，再按浏览器时区解释，导致“相机当地时间”偏移。实现使用：

```ts
export const RAW_EXIF_OPTIONS = {
  tiff: true,
  exif: true,
  gps: true,
  reviveValues: false,
  translateValues: false,
  silentErrors: true,
}
```

日期只做字符串解析（`YYYY:MM:DD HH:MM:SS`），不经过时区。三种时区下测试结果一致。

### 5.2 方向只应用一次：先剥离 EXIF，再解码

**这是本次验证最重要的发现。**

- 代码最初按常规写法调用 `createImageBitmap(file, { imageOrientation: 'none' })`，预期得到未旋转的原始像素。
- 实测 Chromium 131 对 Blob 源**忽略** `imageOrientation: 'none'`：

  ```text
  {"imageOrientation":"none"}      → 1200×1600
  {"imageOrientation":"from-image"}→ 1200×1600
  {}                               → 1200×1600
  原始 JPEG 像素（去掉 EXIF 后）   → 1600×1200
  ```

  即浏览器在解码阶段已自动旋转，如果再应用一次 EXIF Orientation 6，导出图会被旋转两次（第一轮 E2E 中出现 1600×1449、照片宽高错误）。
- 修复方式：解码前从内存副本中剥离 JPEG 的 `APP1 Exif` 段（PNG 则剥离 `eXIf` chunk），得到一个不含方向信息的 Blob 再解码，随后由我们自己的 1–8 变换矩阵统一处理。原始 `File` 只用于读取 EXIF，不被修改。
- 结果：E2E 中 Orientation 6 的样张预览为 1200×1707（1600 + 信息条），导出为 1200×1789（长文本时条更高），Orientation 写为 1，未出现二次旋转。

对应实现：[imageBytes.ts](file:///workspace/MemoryStamp-Trae/src/utils/imageBytes.ts)、[orientation.ts](file:///workspace/MemoryStamp-Trae/src/features/render/orientation.ts)。

### 5.3 水印信息条在照片之外

- 输出画布宽 = 旋转后的原图宽；照片区域保持原始像素比例。
- 信息条追加在照片下方，高度由纯函数按行数计算；空内容时条高为 0，不产生空白。
- 字体大小按输出宽度缩放并限制在 18–72 px（主行）/ 13–44 px（次行）；长文本自动折行，单个超长单词按字符硬断。
- 单元测试验证所有行宽不超过内边距范围。

对应实现：[layout.ts](file:///workspace/MemoryStamp-Trae/src/features/render/layout.ts)、[renderStamp.ts](file:///workspace/MemoryStamp-Trae/src/features/render/renderStamp.ts)。

### 5.4 导出 EXIF 采用白名单重建

导出时**不复制**原 EXIF，只写入：

- `Orientation = 1`（像素已旋转为正向）
- `DateTimeOriginal`（仅当存在“完整的日期 + 时间”且校验通过）
- 不写 GPS、相机型号、序列号、拥有者、MakerNote。

随后 `verifyExportedJpeg` 用同一套 exifr 原始选项重新解析导出的 Blob，并逐项给出 PASS/FAIL：

1. 可解码且尺寸等于画布尺寸；
2. `DateTimeOriginal` 与预期逐字符一致（或按策略确实不存在）；
3. `Orientation` 为 1 或缺失；
4. 无 GPS 标签；
5. 无相机/所有者/序列号标签；
6. 对 `OffsetTimeOriginal` 的已知限制给出 NOTE。

对应实现：[exifWrite.ts](file:///workspace/MemoryStamp-Trae/src/features/exif/exifWrite.ts)、[exportJpeg.ts](file:///workspace/MemoryStamp-Trae/src/features/export/exportJpeg.ts)。

### 5.5 缺失日期与人工修正

- 缺失/非法 EXIF 日期时不使用文件修改时间、文件名日期或当前日期。
- 日期字段开启但无可用日期时，**导出按钮禁用**并提示“输入日期或关闭日期字段”。
- 人工输入的日期/时间会明确标注为人工值；只有“日期 + 时间”都完整时才写入 `DateTimeOriginal`。仅日期则水印显示日期，但不写时间字段。

### 5.6 PNG 透明背景

PNG 的透明像素在导出 JPEG 前统一填充白色，避免出现黑底。E2E S3 对导出文件左上角透明区域取样，确认 RGB 均 > 245。

---

## 6. 验证过程中发现并修复的问题

| 序号 | 现象 | 根因 | 处理 | 复测 |
|---|---|---|---|---|
| 1 | Orientation 6 样张被旋转两次，导出宽高错误 | Chromium 对 Blob 忽略 `imageOrientation:'none'`，解码即旋转 | 解码前剥离 EXIF/eXIf，再按矩阵旋转一次 | E2E S1 通过 |
| 2 | 已加载照片后再选择损坏文件，界面无错误提示 | 紧凑型 DropZone 未传入 `error` 属性 | 传入 `error={importError}` | E2E S4 通过 |
| 3 | 首轮测试预期“无内容也应有信息条” | 测试口径错误：规格要求空内容不占空间 | 修正测试为“输出尺寸等于照片尺寸” | E2E S2 通过 |

首轮 E2E 为 29/35，修复后为 37/37；加入 ZIP、Worker 与子路径资源检查后为 43/43。该过程本身说明测试是在验证真实行为，而不是复述实现。

---

## 6.5 静态部署与子路径验证

### 配置

- `vite.config.ts` 从 `VITE_BASE_PATH` 读取 base，并统一补全首尾 `/`；未设置时为 `/`。
- `.github/workflows/deploy-pages.yml`：push 到 `main` 后依次 `npm ci` → `typecheck` → `test` → `build` → 上传并部署 Pages。
  - 项目页自动使用 `/<repo>/`；
  - `<user>.github.io` 根站点自动使用 `/`；
  - 自定义域名/特殊路径可用仓库变量 `VITE_BASE_PATH` 覆盖。
- Cloudflare Pages：`wrangler.toml` 指定 `pages_build_output_dir = "./dist"`，构建命令 `npm run build`，默认根路径 `/`。
- `public/.nojekyll` 避免 GitHub Pages 的 Jekyll 处理；`public/404.html` 提供静态 404；`public/_headers` 供 Cloudflare 使用（GitHub Pages 会忽略）。
- favicon 使用 `%BASE_URL%favicon.svg`；ZIP Worker 通过 `new Worker(new URL(..., import.meta.url))` 生成独立 chunk，Vite 会自动加上 base。

### 本地实测

| 目标形态 | 构建 | 服务方式 | 结果 |
|---|---|---|---|
| Cloudflare / 自定义域名（根路径） | `npm run build` | 静态服务器根目录 | **43/43** |
| GitHub Pages 项目页（`/MemoryStamp-Trae/`） | `VITE_BASE_PATH=/MemoryStamp-Trae/ npm run build` | `python3 -m http.server` 将 `dist` 挂到 `/MemoryStamp-Trae/` | **43/43** |

子路径构建产物中确认：

```text
/MemoryStamp-Trae/favicon.svg
/MemoryStamp-Trae/assets/index-*.js
/MemoryStamp-Trae/assets/index-*.css
/MemoryStamp-Trae/assets/zipWorker-*.js
```

E2E 的 P2 检查会记录 base path 下任何 HTTP ≥ 400 的资源；两种形态均为 0 个失败。ZIP Worker 实际 URL 为 `./assets/zipWorker-*.js`，证明 Worker 也走 base path，而不是硬编码根路径。

当前项目**没有 WASM 与外部字体**，因此这两类资源无法“实测”；代码中也没有任何根绝对路径资源引用。后续若新增，应继续使用 `import.meta.env.BASE_URL` 或 `new URL(..., import.meta.url)`，并扩展 P2 检查。

### 线上验收状态

**GitHub Pages 已通过（2026-11-30）。** 公开地址：
<https://dsx875438615.github.io/MemoryStamp-Trae/>。

| 检查 | 结果 |
|---|---|
| GitHub Actions `build` job（npm ci、typecheck、test、build） | 成功 |
| GitHub Actions `deploy` job（upload-pages-artifact、deploy-pages） | 成功 |
| 首页 HTTP 状态 | 200 |
| 线上 E2E | **43/43**，日志 [e2e-online.txt](test-results/e2e-online.txt) |
| base path | `/MemoryStamp-Trae/`，资源与 Worker 无 404 |

首次部署时 `configure-pages` 返回 403（Actions Token 无权创建 Pages 站点），由仓库管理员在
**Settings → Pages → Source: GitHub Actions** 手动启用后重跑成功；该限制已写入 README 与
DEPLOYMENT.md。

**Cloudflare Pages 未部署。** 配置已完成并通过本地根路径 43/43，但没有 Cloudflare 账户
Token，未创建公开地址，因此不作线上可用性声明。

---

## 7. 已知限制与未验证项

> 以下项目**不得视为通过**。它们不影响“单张 Chromium 闭环成立”的结论，但影响完整 MVP 的可行性判断。

### 7.1 功能限制（明确未实现）

| 项目 | 状态 | 说明 |
|---|---|---|
| HEIC/HEIF | **未实现**（阶段 2） | 文件规则会明确拒绝并提示阶段 2；未用真实 HEIC 文件验证解码路径 |
| 批量导入 / 100 张 | 未实现（阶段 3） | 仅有规则常量 `MAX_PHOTOS_PER_SESSION = 100`，未做批量 UI 或内存测试 |
| 单张 ZIP 导出 | **已实现并本地验证** | 通过 Web Worker + fflate 打包已校验的 JPEG；E2E 解压后重新解析 |
| 批量 / 按月分组 ZIP | 未实现（阶段 3） | 当前 ZIP 只含单张照片；E2E 不覆盖批量分组 |
| 婴儿年龄 / 旅行地图 / 正式产品页面 | 未实现（阶段 4–6） | 本仓库仅为 PoC |
| 设置持久化（LocalStorage） | 未实现 | 刷新后回到默认模板与选项 |
| 反向地理编码 | 未实现 | 地点由用户手输，不调用地图 API |
| `OffsetTimeOriginal` 写入 | **不支持** | piexifjs 1.0.6 无该标签定义，写入会报错；导出报告中以 NOTE 明示。读取侧可解析，但无真实带 offset 的样张（piexif 无法生成） |
| DPI / 打印密度保留 | 未实现 | 导出未写入/继承 DPI；文档第 10.2 节中该项为“在可行时”，本次未实现 |
| 无损导出 | 不承诺 | JPEG 二次编码有损，默认质量 0.92 |

### 7.2 浏览器与设备兼容性

| 环境 | 状态 | 风险 |
|---|---|---|
| Chromium 131（Linux，headless） | **实测通过** | 当前唯一有完整 E2E 证据的浏览器 |
| Chrome / Edge 桌面版 | 同内核，推断可用 | 未在具体版本实机复测 |
| Safari（macOS/iOS） | **未测试** | `createImageBitmap` 的选项行为、`canvas.toBlob`、下载属性、超长文件名、内存压力均未知 |
| Firefox | **未测试** | 剥 EXIF 解码方案理论上通用，但未验证 |
| iPhone / Android 实机 | **未测试** | HEIC 默认格式、相册选择、下载保存、移动端内存均未验证 |
| 50 MB 大文件 | 规则级通过，**未做真机大文件测试** | 解码前会复制文件字节；峰值内存未测量 |
| 超大像素图（>16384 px） | 有代码保护，**未用真实文件触发** | 会给出可读错误并拒绝导出 |
| GitHub Pages 线上地址 | **已部署/已验收** | <https://dsx875438615.github.io/MemoryStamp-Trae/>；线上 E2E 43/43 |
| Cloudflare Pages 线上地址 | **未部署/未验收** | 无 Cloudflare Token/账户；仅完成配置与本地根路径实测 |
| GitHub Actions 实际运行 | **已运行并通过** | build（typecheck/test/build）与 deploy 均成功 |
| WASM / 外部字体资源 | 不适用 | 当前项目不含该类资源；Worker 已通过子路径实测 |

### 7.3 场景与数据限制

- “仅日期”样张使用非标准值 `2024-06-15` 写入 `DateTimeOriginal`；真实相机通常写完整时间。该场景验证的是解析与“不伪造时间”的策略，不是现实相机行为。
- 未测试包含多段 APP1（EXIF + XMP）、损坏 EXIF 段、渐进式 JPEG、CMYK JPEG、灰度图。
- 未测试方向 1–8 的**视觉**结果，自动化只验证尺寸、矩阵、导出的 Orientation 标签；2/3/4/5/7/8 的像素方向未逐一目视确认。
- 未验证导出文件在 macOS 预览、Windows 照片、Google Photos 等查看器中的显示效果（只验证了字节级 EXIF 与 Chromium 解码）。
- 未验证中文/emoji 等 Unicode 水印的字体回退（当前系统字体渲染；未截图对照）。
- 未验证超长文件名、同名文件、下载被浏览器拦截时的兜底（页面提供了“再次下载”链接，但未在 Safari/移动端实测）。

---

## 8. 对后续阶段的建议（基于本次证据）

1. **阶段 2（HEIC）之前先补浏览器矩阵**：优先在真实 iPhone Safari 与 Android Chrome 上复测“剥 EXIF 解码 + canvas 导出 + 下载”。本次发现的行为表明，不能假设 `imageOrientation` 选项在所有引擎一致。
2. **HEIC 建议在 Web Worker 中解码**，避免主线程卡死；同时保留“无法解码时明确报错”的路径，不要静默降级。
3. **阶段 3（批量/100 张）必须重做内存方案**：当前单张实现会一次性 `arrayBuffer()` 并在内存中生成多个副本；批量场景应顺序处理、及时释放 `ImageBitmap` 与 Canvas，并用真实 100 张样张测量峰值内存。
4. **导出可靠性**：移动端程序化下载可能被拦截，应保留“再次下载”链接并测试；必要时使用 File System Access API（仅支持的浏览器）。
5. **EXIF 写入库评估**：如果后续必须写 `OffsetTimeOriginal`、DPI、`UserComment`（中文），piexifjs 1.0.6 不够；需要评估升级/替换写入库，或自行构造 APP1 段，并补充对应真实文件测试。

---

## 9. 结论

- **阶段 0 完成**：项目可安装、可开发、可类型检查、可构建、可运行测试，并提供 GitHub Pages 与 Cloudflare Pages 静态部署配置。
- **阶段 1 完成（限定范围）**：单张 JPEG/PNG 在 Chromium 131 上完成“读 EXIF → 正确方向 → 底部信息条 → 导出 JPEG → 回读校验 → 单张 ZIP”的闭环；根路径、`/MemoryStamp-Trae/` 本地子路径与真实 GitHub Pages 地址各 **43/43** 项浏览器检查通过，**62** 项自动化测试通过。
- **可行性判断**：就“不做 AI、不上传、纯前端单张处理”这一核心假设，技术可行；GitHub Pages 的自动构建、子路径部署与线上资源加载已用真实公开地址验证。
- **不可外推**：Cloudflare Pages 尚未部署（仅有配置与本地根路径实测）；HEIC、Safari/iOS/Android、50 MB 大图、100 张批量尚未验证。完整 MVP 的跨浏览器、性能与多平台部署可行性仍需后续实测证据。

---

## 10. 证据索引

| 证据 | 路径 |
|---|---|
| 类型检查日志 | [docs/test-results/typecheck.txt](test-results/typecheck.txt) |
| 单测/集成日志 | [docs/test-results/unit.txt](test-results/unit.txt) |
| 时区测试日志 | [docs/test-results/unit-tz-los-angeles.txt](test-results/unit-tz-los-angeles.txt) |
| 构建日志 | [docs/test-results/build.txt](test-results/build.txt) |
| E2E 日志（根路径，43 项） | [docs/test-results/e2e-root.txt](test-results/e2e-root.txt) |
| E2E 日志（`/MemoryStamp-Trae/` 子路径，43 项） | [docs/test-results/e2e-subpath.txt](test-results/e2e-subpath.txt) |
| 环境版本 | [docs/test-results/environment.txt](test-results/environment.txt) |
| 编辑界面截图 | [docs/screenshots/phase1-editor.png](screenshots/phase1-editor.png) |
| 导出校验截图 | [docs/screenshots/phase1-verified.png](screenshots/phase1-verified.png) |
| GitHub Pages 部署示意图 | [docs/deployment/github-pages-steps.svg](deployment/github-pages-steps.svg) |
| Cloudflare Pages 部署示意图 | [docs/deployment/cloudflare-pages-steps.svg](deployment/cloudflare-pages-steps.svg) |
| 测试样张 | `tests/fixtures/`（无真实个人数据） |
| E2E 脚本 | [tests/e2e/single-photo.mjs](file:///workspace/MemoryStamp-Trae/tests/e2e/single-photo.mjs) |
