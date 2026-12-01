# MemoryStamp GPS 离线地点识别测试记录（G001–G052）

- 执行日期：2026-12-01
- 分支：`feature/offline-geolocation`
- 数据版本：`2026-11-30-cities5000-v1`
- 规则版本：`2026-11-30.v1`
- 环境：Node v24.1.0 / Linux x64；Playwright Chromium 159.0.8154.6（headless，1440×1000 与 390×844 模拟）
- 命令：`npm run test:tz`、`npm run test:geo`、`node tests/geo/e2e/product.mjs`、`node tests/e2e/product.mjs`、`npm run build`、`VITE_BASE_PATH=/MemoryStamp-Trae/ npm run build`
- 汇总：单元/集成 **183/183**（双时区）；离线地理 E2E **25/25**（根路径、子路径与 GitHub Pages 线上各一次）；原产品 E2E **91/91**（根路径与线上）。
- 线上地址：https://dsx875438615.github.io/MemoryStamp-Trae/

状态：**通过** = 有断言的实际执行结果；**部分通过** = 部分路径实测、其余未测；**未测试** = 无环境；**不适用** = P1 未实现。

## 9.1 单元及数据测试

| ID | 状态 | 证据与说明 |
|---|---|---|
| G001 | 部分通过 | `tests/metadata.test.ts` 提取北纬东经 GPS；`tests/exifRoundtrip.test.ts` 保留/移除 GPS。南纬西经 DMS 由同一 EXIF 库负责，但未单独构造样本断言。 |
| G002 | 通过 | `tests/geo/unit/resolve.test.ts`：缺任一字段返回 `missing_gps`；产品不加载地理数据。 |
| G003 | 通过 | 同上：NaN/Infinity/字符串/空串/91/181/-91/-181 → `invalid_gps`，无异常。 |
| G004 | 通过 | 同上：0、±90、±180 合法；`(0,0)` 返回 `needs_confirmation/zero_zero_placeholder`。 |
| G005 | 通过 | `resolve.test.ts` 与 `boundaries.test.ts`：反经线距离、同坐标并列、ID/人口 tie-break 与全扫描一致。 |
| G006 | 通过 | `boundaries.test.ts`：陆地/海洋/洞/岛屿/多重多边形/边界/争议/重叠多边形保守处理。 |
| G007 | 通过 | `resolve.test.ts`：14.999/15/15.001 km；15 km 可通过距离规则。 |
| G008 | 通过 | `resolve.test.ts`：4.999/5/5.001 km 边界与跨国差距；≤5 km 需确认。 |
| G009 | 通过 | `resolve.test.ts`：全球最近 3 个在外国时仍找到本国最近点并做跨国保护。 |
| G010 | 通过 | `tests/geo/unit/binary.test.ts`：重复 ID、非 UTF-8 名称、错误映射拒绝；`prepare-data` 统计拒绝行。 |
| G011 | 通过 | `binary.test.ts` + `location-format.test.ts`：前导零、Unicode、ASCII/英文别名选择确定且不伪造行政区。 |
| G012 | 通过 | `location-format.test.ts`：无空逗号、无 `undefined`；仅国家可用时只输出国家。 |
| G013 | 通过 | `tests/geo/unit/index-consistency.test.ts`：两库各 500 个确定性查询与朴素球面全扫描一致。 |
| G014 | 通过 | `data-loader.test.ts` + `binary.test.ts`：manifest 错误、同长度损坏、schema 不一致、跨源 base 均拒绝；手工输入仍可用。 |
| G015 | 通过 | `resolve.test.ts` 的缓存键包含原始坐标/数据版本/规则版本；`data-loader` 会话内单次加载。 |

## 9.2 真实数据与照片集成

| ID | 状态 | 证据与说明 |
|---|---|---|
| G016 | 通过 | `tests/geo/unit/landmarks.test.ts`：Eiffel → Paris, France（`suggested`）。 |
| G017 | 通过 | 同上：Central Park → Manhattan（纽约行政区，国家 US），符合“纽交所/都市分区需可接受”的独立参考口径。 |
| G018 | 通过 | 同上：Big Ben → London, United Kingdom。 |
| G019 | 通过 | 同上：Tokyo Tower → Tokyo, Japan。 |
| G020 | 通过 | 同上：外滩 → Shanghai, China。 |
| G021 | 通过 | 同上：Sydney Opera House → Sydney, Australia（南纬正确）。 |
| G022 | 通过 | 同上：Detroit River 坐标返回 `needs_confirmation`，不自动跨国。 |
| G023 | 通过 | 同上：Grand Canyon 不强行识别景点；非 suggested 或仅 US 附近居民点。 |
| G024 | 通过 | 同上：太平洋 0,-140 返回 `no_match`，无城市候选。 |
| G025 | 通过 | `accuracy.test.ts` + `reference-locations.csv`：200 条独立公开坐标（tune 120 / holdout 80），双库 A/B；留出集国家错误 0、准确率 100%、dangerous verified 0。 |
| G026 | 通过 | 地理 E2E：导入真实 EXIF GPS 的合成 JPG，点击 UI 入口后得到 Kyoto, Japan；非直接调用算法。 |
| G027 | 部分通过 | 地理 E2E：无 GPS JPG 不参与检测并保留手工兜底；HEIC 的 GPS 读取/导出由 `tests/heic.test.ts` 覆盖，但对 HEIC 照片执行检测的完整路径未单独 E2E。 |
| G028 | 通过 | 地理 E2E：方向 6、日期、GPS；接受建议后导出 1200×1748 JPEG，日期保留，独立解析无 GPS。 |
| G029 | 部分通过 | 产品 E2E S1 验证超长地点文本换行不溢出，React 默认转义；未单独注入 `<script>` 字符串做 XSS 断言。 |

## 9.3 端到端与异常

| ID | 状态 | 证据与说明 |
|---|---|---|
| G030 | 通过 | 地理 E2E：未启用检测时 `/geo/` 请求 0；日期/导出正常。 |
| G031 | 通过 | 地理 E2E：首次启用只加载 4 个固定同源资源；Worker 同源；无定位权限调用；候选不自动写入。 |
| G032 | 通过 | 地理 E2E：接受建议但关闭 Location 时水印高度不变；开启后高度增加；格式下拉存在。 |
| G033 | 通过 | `photo-location.test.ts`：手工/隐藏/已接受时晚到结果被丢弃；请求 ID 不符丢弃；仅 Reset 恢复候选。 |
| G034 | 部分通过 | 地理 E2E：2 张 GPS + 1 张无 GPS 批量检测进度与分类正确；100 个不同坐标的批量性能由 `benchmark.test.ts` 覆盖，但 100 张混合照片 UI E2E 未单独执行。 |
| G035 | 通过 | 地理 E2E：`Apply suggestions (2)` 仅应用 selected/suggested/unset；应用后变 `(0)`；`photo-location.test.ts` 覆盖手工/隐藏/需确认不被应用。 |
| G036 | 不适用 | P1 批量手工覆盖未实现，入口不展示。 |
| G037 | 部分通过 | 导出使用设置与照片对象快照（`sourceOf(item.photo, snapshot)`），异步结果不会修改已捕获对象；未构造“导出过程中检测完成”的定时 E2E。 |
| G038 | 部分通过 | `data-loader.test.ts` 覆盖 manifest 损坏/哈希不符/schema 不符；地理 E2E 覆盖断网继续查询与导出；Worker 崩溃后重试未单独注入。 |
| G039 | 部分通过 | 晚到结果按 photoId 查找，删除后无对象可更新；`clearAll` 终止 Worker、清缓存、递增批次 token；快速重新启用由地理 E2E 清空后再次检测覆盖。 |
| G040 | 通过 | 产品 E2E S1b 刷新后照片清空；地理 E2E 检查 localStorage/sessionStorage 无坐标或 Kyoto；仅偏好保留。 |
| G041 | 部分通过 | 产品 E2E S7 100 张完整 ZIP、分组、日期/GPS/方向全部通过；该批未应用地点建议。 |
| G042 | 通过 | 地理 E2E：加载后断网，重置并再次检测成功，导出成功且无 GPS。 |
| G043 | 部分通过 | 地理 E2E 检查组请求集合无跨源、URL 无坐标/文件名；未用两组不同坐标做请求集合全量对比。 |
| G044 | 部分通过 | 地理 E2E 检查 localStorage/sessionStorage 与 CacheStorage 为空；未枚举 IndexedDB 全部数据库与远程日志。 |
| G045 | 通过 | 地理 E2E + `exifRoundtrip.test.ts`：导出 JPEG 经 exifr 独立解析，GPS/GPS IFD 不存在。 |
| G046 | 部分通过 | 页脚新增 Data sources & credits，隐私页增加“仅在点击检测后下载公共地名数据”；键盘/屏幕阅读器未单独自动化。 |
| G047 | 部分通过 | Chromium 159 桌面与手机模拟通过；Edge/Safari 未运行。 |
| G048 | 未测试 | 无真实 iPhone/Android 设备。 |
| G049 | 通过 | 根路径与 `VITE_BASE_PATH=/MemoryStamp-Trae/` 构建均通过；GitHub Pages 部署 run `46557858760` 成功，线上 `https://dsx875438615.github.io/MemoryStamp-Trae/` 地理 E2E 25/25、产品 E2E 91/91。Cloudflare 未实际部署，仅完成根路径构建验证。 |
| G050 | 部分通过 | Node 桌面代理：初始化 p95 86.8 ms、单查 1.50 ms、批量 73.3 ms、保留堆 12.2 MiB，5 轮复用无崩溃；浏览器冷下载、主线程长任务、真机内存未测。 |
| G051 | 部分通过 | 本机构建/测试通过；未从全新 clean checkout 执行 `npm ci` 流水线。 |
| G052 | 通过 | 原产品 Vitest 183/183（双时区）；产品 E2E 91/91（根路径与 GitHub Pages 线上）；原有手工地点、日期、年龄、EXIF、ZIP、手机模拟与同源隐私检查全部通过。 |

## 10. 未通过/阻塞项

无硬门槛失败。以下为交付时必须保留的未测项：

- G048 真实手机浏览器；
- G047 Safari/Edge；
- G050 浏览器冷下载与手机性能；
- G049 Cloudflare 实际部署与 GitHub Pages 线上复核（若部署未完成）。
