# MemoryStamp V1.0 技术可行性报告

- 文档版本：2.0（V1.0 产品化验证）
- 更新日期：2026-11-30
- 代码位置：仓库根目录
- 结论（先行）：在 **Playwright Chromium 131** 中，单张闭环、真实 HEIC（WASM）、100 张批量、分组 ZIP、日期/方向/GPS 元数据与隐私检查均已通过自动化实测。**iPhone Safari 实机、Android Chrome 实机、Safari 原生 HEIC、Edge 单独实机、Cloudflare Pages 实际部署未验证**，不标记为通过。

---

## 1. 验证环境

```text
OS           Linux (remote CI sandbox)
Node.js      v24.1.0（GitHub Actions 当时使用 Node 20；SEC-02 后 CI 使用 Node 24）
npm          11.4.2
Browser      Playwright Chromium 131.0.6778.33 (headless)
Playwright   1.49.1
Viewports    1440×1000 桌面；390×844 / DPR 2 手机模拟
Build        历史基线 Vite 6.0.3；SEC-02 升级至 Vite 6.4.6。历史根路径/子路径记录不代表本轮 CI 执行
```

该环境只能证明“Chromium 内核 + 本地文件系统样本”下的行为。实机结论见第 8 节。

---

## 2. PRD 核心关口逐项结果

| PRD 关口 | 结果 | 实际证据 |
|---|---|---|
| 导入照片 → 读取 EXIF → 正确方向显示 → 底部信息条 → 导出 JPEG → 回读校验 | 通过 | E2E S1；下载的 ZIP 在 Node 中再次解码并解析 EXIF |
| 真实 HEIC/HEIF 解码 | Chromium 通过；Safari 实机未验证 | E2E S6；Node 单元测试；真实 HEVC 编码样本 |
| 批量 100 张、分组 ZIP | 通过 | E2E S7；4 个 ZIP × 25 张；100 张逐张回读 |
| 内存与异常 | 通过（本样本规模） | 100 张导入/导出完成；JS 堆保持约 10 MB；损坏文件隔离 |
| 网络隐私 | 通过 | E2E S9：全部请求同源，无资源 404，无未捕获异常 |
| 日期/方向/GPS 安全 | 通过 | 导出 `Orientation=1`、GPS 不存在、相机标签不存在、完整日期原样保留 |
| 宝宝年龄边界 | 通过 | 5 个 PRD 边界用例 + 月末/闰年单测 |
| 三种模板 | 通过 | 三套模板可切换；Warm Diary 导出背景色实测 `247,239,225` |
| 正式英文 UI / 移动端 | 通过（模拟） | 首页、工作台、帮助、隐私；390px 无横向溢出 |
| 公开部署 | GitHub Pages 已验证；Cloudflare 未部署 | 推送后由 Actions 构建并部署 |

---

## 3. HEIC / HEIF 结论

### 3.1 实现路径

1. 先尝试浏览器原生 `createImageBitmap(HEIC Blob)`（Safari 可走此路径）。
2. 原生失败时，动态导入 `heic-decode@2.1.0`（ISC），其内部使用 `libheif-js@1.23.5`（LGPL-3.0）的 WASM 构建。
3. 解码得到 RGBA，放入 Canvas → `ImageBitmap` → 与 JPEG/PNG 相同的渲染管线。
4. HEIC 的 EXIF 不由 exifr 直接读取：自实现最小 ISO-BMFF 解析，从 `meta → iinf/iloc → Exif item` 取出 TIFF，再由 exifr 解析 `DateTimeOriginal`、GPS、Orientation。
5. HEIC 像素由解码器按容器 `irot/imir` 摆正，因此渲染阶段强制 `orientation=1`，避免二次旋转。

### 3.2 实测样本

- `tests/fixtures/sample-real.heic`：无 EXIF，真实 HEVC 编码，1600×1200。
- `tests/fixtures/sample-real-exif.heic`：含 `DateTimeOriginal=2024:06:15 14:30:00`、GPS、容器旋转；解码后 1200×1600。
- 两个样本均由 `pillow-heif` 从自有测试图重新编码生成，不是重命名 JPEG。

### 3.3 结果

| 项目 | 结果 | 说明 |
|---|---|---|
| Node 端 HEVC 解码 | 通过 | 1600×1200 / 1200×1600，RGBA 长度正确 |
| HEIC Exif item 提取 | 通过 | 返回合法 TIFF 头，exifr 正确解析日期与 GPS |
| Chromium 浏览器解码 | 通过 | 首次导入约 1.2 秒；懒加载 2.04 MB WASM 块 |
| HEIC 导出 | 通过 | 1200 宽，保留日期，GPS 被移除，Orientation=1 |
| Safari 原生解码 | **未测试** | 无 macOS/iOS 实机 |
| iPhone / Android 实机 | **未测试** | 沙箱无真机 |
| 其他 HEIC 变体（多图、深度、HDR） | **未测试** | 失败时会显示可读错误，不会崩溃 |

---

## 4. 批量与内存

### 4.1 实测数据（本沙箱一次运行）

- 100 张 640×480、含 EXIF 日期、部分含 GPS、每 10 张一张 Orientation=6 的 JPEG。
- 导入：100/100 完成；进度可见；损坏文件单独报错。
- 导出：100/100 成功；4 个 ZIP，每个 25 张；100 个导出文件名不重复。
- 逐张回读：日期 100/100 保留；GPS 0 泄漏；Orientation 全部为 1 或缺失；旋转照片导出宽度 480。
- JS 堆：导入后约 10 MB，导出后约 9 MB；无崩溃、无未捕获异常。
- 具体耗时以 [test-results/e2e-latest.txt](test-results/e2e-latest.txt) 为准（脚本会写入）。

### 4.2 内存控制策略

- 导入：一次只解码一张原图，生成 260px 缩略图后立即 `bitmap.close()`。
- 预览：只保留当前照片的一个全尺寸 `ImageBitmap`，切换时关闭上一张。
- 导出：`runQueue` 有限并发（手机 1，桌面 2；低内存设备降为 1），每张渲染后立即关闭 bitmap、释放 canvas，只保留已编码 JPEG。
- ZIP：每 25 张成一组，组内压缩后立即释放 JPEG Blob，只保留 ZIP 链接。
- 对象 URL：删除照片、清空、重新导入、卸载时显式 `revokeObjectURL`。
- 大画布：渲染前检查安全像素上限，超过则给出可读错误，不静默失败。

### 4.3 未覆盖

- 真实 48MP / 50MB 单张照片在低内存 iPhone 上的峰值内存。
- 浏览器内存不足时的系统级中断（代码会捕获渲染/编码异常并继续其他照片，但未在真实 OOM 下实测）。

---

## 5. 日期、方向与元数据

| 检查 | 结果 |
|---|---|
| `DateTimeOriginal` 原值读取 | 通过（`2024:06:15 14:30:00`） |
| 时区不影响日历日期 | 通过；`npm run test:tz` 在 Asia/Shanghai 与 America/Los_Angeles 各跑一遍 |
| 无 EXIF | 明确提示缺失；不使用文件修改时间；允许手动输入 |
| 仅日期 EXIF | 显示日期；不写入虚构时间；`DateTimeOriginal` 不写入 |
| 手动日期 + 时间 | 导出后原样读回 `2024:06:15 09:15:00` |
| Orientation 6 | 解码像素不旋转、渲染矩阵旋转一次；导出 Orientation=1 |
| GPS | 默认隐藏；导出不含 GPS 标签；显式开启才绘制坐标 |
| 相机/所有者/MakerNote | 未复制到导出文件 |
| 长文本 | 信息条高度增加，图片主体不裁剪、不覆盖 |
| 空内容 | 信息条高度为 0，输出尺寸等于原图 |

`OffsetTimeOriginal` 无法由 piexifjs 1.0.6 写入；产品保持本地墙上时间，不进行时区换算，并在代码注释与可行性文档中说明。

---

## 6. 隐私验证

- E2E 在首页、帮助、隐私、导入、HEIC、批量、导出、手机端全流程收集全部请求。
- 结果：所有请求均同源；无 `fetch`/`XHR` 指向第三方；无资源 404；无未捕获页面错误。
- HEIC WASM 解码器从同源静态资源懒加载，不包含照片数据。
- localStorage 仅保存模板、开关、生日、昵称、注记、日期格式与质量；单元测试断言序列化内容不含照片字段。
- 源码扫描：无 `fetch`/`XMLHttpRequest`/`navigator.sendBeacon` 上传照片；无第三方分析 SDK。

---

## 7. 许可证

| 依赖 | 版本 | 许可证 | 用途 |
|---|---|---|---|
| exifr | 7.1.3 | MIT | EXIF 读取 |
| piexifjs | 1.0.6 | MIT | 最小 EXIF 写入 |
| fflate | 0.8.2 | MIT | ZIP |
| heic-decode | 2.1.0 | ISC | HEIC 封装 |
| libheif-js | 1.23.5 | LGPL-3.0 | libheif WASM 解码器 |
| React / React DOM | 18.3.1 | MIT | UI |
| Vite | 6.0.3 | MIT | 构建 |
| Tailwind CSS | 3.4.17 | MIT | 样式 |
| Playwright | 1.49.1 | Apache-2.0 | E2E |
| Vitest | 3.2.4 | MIT | 单元测试 |
| jpeg-js | 0.4.4 | BSD-3-Clause | 测试内解码 |

`libheif-js` 为 LGPL-3.0，未修改，作为独立懒加载模块使用；仓库保留依赖与许可证说明。若未来需要更严格的静态链接合规策略，可替换为系统原生解码或提供解码器源码与替换说明。商用可用，但上线前建议法务复核 LGPL 合规文本。

---

## 8. 未验证 / 风险

| 项目 | 状态 | 影响 | 建议 |
|---|---|---|---|
| iPhone Safari 实机 | 未测试 | 选择、HEIC、下载可能受浏览器限制 | 用真机按 TEST_CASES 第 5 节验收 |
| Android Chrome 实机 | 未测试 | 同上 | 用真机验收 |
| Safari 原生 HEIC | 未测试 | 尚未证明原生路径可用 | 有 Mac/iOS 后实测；失败时 WASM 兜底 |
| Edge 单独实机 | 未测试 | 与 Chromium 同内核，风险低 | 手动跑一次核心流程 |
| Cloudflare Pages 实际部署 | 未验证 | 构建配置已兼容根路径 | 用 `npm run build` + `dist` 部署 |
| 48MP / 50MB 单张 | 未验证 | 可能触发 Canvas 上限或内存峰值 | 真机测试；必要时提示缩小副本 |
| 多图 HEIC / HDR HEIC | 未验证 | 可能解码失败 | 已有可读错误；后续收集样本 |
| 100 张高清照片 | 未验证（本次用 640×480） | 内存与耗时更高 | 用真机 + 12MP 样本复测 |

这些项目不计入“已通过”。

---

## 9. 结论

V1.0 的核心技术路径在 Chromium 中成立，关键自动化证据可复现：

- 单张与 100 张批量闭环；
- 真实 HEIC 的 WASM 解码与 EXIF 读取；
- 分组 ZIP 与逐张元数据回读；
- 日期、方向、GPS 与隐私边界；
- 英文产品 UI 与移动端布局。

上线前仍需完成真机与 Cloudflare 部署验证。技术阻塞：无。剩余风险主要是设备兼容性与极高像素照片的内存，不是架构问题。
