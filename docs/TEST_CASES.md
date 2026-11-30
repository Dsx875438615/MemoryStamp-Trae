# 测试用例 — 阶段 0 与 1

只有适用于阶段 1 单张照片可行性范围的测试用例才标记为已执行。更晚阶段的用例一并列出，
以明确边界。

图例：**PASS** 已验证 · **PARTIAL** 部分层次已验证，其他未验证 · **NOT RUN** 无证据。

| ID | 用例 | 预期 | 状态 | 证据 |
|---|---|---|---|---|
| T001 | 带 GPS 的 JPEG → 导出 | 水印正常；导出的 JPEG 不含 GPS | **PASS** | E2E S1；`tests/exifRoundtrip.test.ts` |
| T002 | 透明 PNG | 可渲染；导出为白色背景，无黑色 | **PASS** | E2E S3（左上角像素 RGB > 245） |
| T003 | EXIF Orientation 6 | 预览方向正确；导出未被二次旋转 | **PASS** | E2E S1：1600×1200 原始 → 1200 宽正向 → 导出 1200×1789，Orientation=1 |
| T004 | 损坏的 `.jpg` | 给出可读错误；其他照片不受影响；可继续操作 | **PASS** | E2E S4（批量规则的单张照片版本） |
| T005 | 无日期的照片 | 不伪造日期；提示输入日期或隐藏该字段 | **PASS** | E2E S2：状态为“缺少日期”，关闭日期字段前导出被阻止，无 DateTimeOriginal |
| T006 | 带 GPS 的照片 | 坐标可用但默认隐藏 | **PASS** | E2E S1：点击“显示”前隐藏，之后可见；`tests/metadata.test.ts` |
| T007 | 人工修正日期 | 水印与导出元数据与输入值一致 | **PASS** | E2E S5：从下载文件重新读出 `2023:05:20 09:15:00` |
| T008 | JPEG/PNG/HEIC 混合批量 | 无批量丢失；HEIC 标注为不支持 | **NOT RUN** | 批量属阶段 3；HEIC 拒绝仅有规则测试 |
| T009 | 显示非法日期值 | 显示问题，不将其当作有效日期 | **PARTIAL** | `parseExifDate` + `metadataFromParsed` 单元测试通过；该状态没有专门的浏览器样张 |
| T010 | 畸形 EXIF 日期 | 拒绝并提示人工输入 | **PASS** | `tests/exifDate.test.ts`、`tests/metadata.test.ts`；界面显示“无法读取 DateTimeOriginal”提示 |
| T011 | 默认隐藏 GPS | 初始公开界面中不出现坐标 | **PASS** | E2E S1（正文文本检查） |
| T012–T015 | 100 张批量、排序、重复文件、ZIP 分组 | 见规格 | **NOT RUN** | 超出阶段 1 范围 |
| T020 | 设置持久化 | 刷新后保留模板/字段 | **NOT RUN** | 未实现 |
| T024 | 不上传照片字节 | 仅本地处理 | **PASS** | E2E P1：所有请求同源（无跨域请求） |

## 阶段 1 附加检查（不在原始编号清单内）

| ID | 用例 | 预期 | 状态 | 证据 |
|---|---|---|---|---|
| P1-01 | EXIF 日期不发生时区偏移 | 任意进程 TZ 下均为相同的 `YYYY-MM-DD HH:MM:SS` | **PASS** | UTC、Asia/Shanghai、America/Los_Angeles 下 62/62 测试通过 |
| P1-02 | 方向只应用一次 | 无双重旋转 | **PASS** | E2E S1；根因与修复见 FEASIBILITY §5.2 |
| P1-03 | 空水印内容 | 无信息条，照片尺寸不变 | **PASS** | E2E S2：导出为 1600×1200 |
| P1-04 | 长地点/备注 | 信息条增高；无溢出 | **PASS** | E2E S1 长文本预览 1200×1707 → 导出 1200×1789；布局单元测试 |
| P1-05 | 仅日期 EXIF | 显示日期；EXIF 中不虚构时间 | **PASS** | E2E S6；无样板式 `DateTimeOriginal` |
| P1-06 | 导出文件重新解析 | 从字节重新检查尺寸/日期/方向/GPS | **PASS** | E2E S1、S2、S3、S5、S6；`verifyExportedJpeg` |
| P1-07 | 不复制相机/拥有者元数据 | 无 Make/Model/Serial/Owner/MakerNote | **PASS** | E2E S1；`tests/exifRoundtrip.test.ts` |
| P1-08 | 损坏文件后加载有效文件 | 应用无需刷新即可恢复 | **PASS** | E2E S4 |
| P1-09 | 已加载照片时的导入错误可见 | 紧凑型拖放区显示错误 | **PASS** | E2E S4（已发现并修复缺陷） |
| P1-10 | 生产构建 | `tsc --noEmit && vite build` 成功 | **PASS** | `docs/test-results/build.txt` |
| P1-11 | OffsetTimeOriginal | 若存在则语义保留；写入限制如实披露 | **PASS（读取） / NOTE（写入）** | 读取路径用合成对象做单元测试；piexifjs 1.0.6 无法写入该标签 |
| P1-12 | 单张照片 ZIP | 归档可下载、可打开，包含已校验的 JPEG | **PASS** | E2E S1：`memorystamp-2024-06.zip`，仅一个条目，日期/方向/尺寸重新解析，无 GPS |
| P1-13 | base path 下的 ZIP Worker | Worker chunk 从 `/<base>/assets/` 加载 | **PASS** | E2E S1：根路径与 `/MemoryStamp-Trae/` 下均为 `./assets/zipWorker-*.js` |
| P1-14 | 子路径部署 | HTML/CSS/JS/favicon/Worker 均能在 `/MemoryStamp-Trae/` 下加载 | **PASS** | 模拟 GitHub Pages 子路径的 E2E 43/43；P2 中 HTTP ≥ 400 为零 |
| P1-15 | 根路径部署 | 同一应用可在 `/` 下用于 Cloudflare/自定义域名 | **PASS** | 根路径 E2E 43/43 |
| P1-16 | GitHub Actions 工作流 | 推送到 `main` 后构建并部署 | **PASS** | 运行 46393134087：GitHub 上的 build + deploy 成功 |
| P1-17 | Cloudflare Pages 部署 | 静态构建可部署并提供服务 | **NOT RUN** | 已提供 `wrangler.toml`；无 Cloudflare Token/账户 |
| P1-18 | 线上地址验收 | 线上导入/EXIF/水印/JPEG/ZIP 已验证 | **PASS** | <https://dsx875438615.github.io/MemoryStamp-Trae/> 上 43/43；日志 `docs/test-results/e2e-online.txt` |

## 分层覆盖矩阵

| 层次 | 自动化 | 说明 |
|---|---|---|
| 纯日期解析 | 是 | 12 项测试，3 个时区 |
| 方向矩阵运算 | 是 | 6 项测试；仅对 Orientation 6 做了目视检查 |
| 布局/折行 | 是 | 8 项测试，使用确定性的模拟测量 |
| 文件规则 | 是 | 9 项测试 |
| 元数据提取 | 是 | 6 项测试，使用合成的 exifr 结构对象 |
| 真实 JPEG 字节上的 EXIF 写/读 | 是 | 5 项 Node 测试 |
| 解码前的 EXIF 剥离 | 是 | 6 项 Node 测试 |
| ZIP 内容/命名 | 是 | 2 项 Node 测试 |
| 浏览器解码 + canvas + ZIP + 下载 | 是 | 根路径与 `/MemoryStamp-Trae/` 下各 43 项 Chromium 检查 |
| Safari / Firefox / 移动端 | **否** | 见 FEASIBILITY §7.2 |
| GitHub Pages 线上 | **是** | <https://dsx875438615.github.io/MemoryStamp-Trae/> 上 43/43，见 FEASIBILITY §6.5 |
| Cloudflare Pages 线上 | **否** | 无 Cloudflare Token；见 FEASIBILITY §6.5 |
| HEIC 像素、50 MB 照片、100 张批量 | **否** | 更晚阶段 |
