# MemoryStamp GPS 离线地点识别设计

- 日期：2026-11-30
- 分支：`feature/offline-geolocation`
- 依据：用户上传的 `MemoryStamp_GPS_Offline_PRD_v1.0.md`
- 状态：方案 A 已获用户批准；本文件是实现与验收边界，不替代主 PRD

## 1. 目标与范围

在保留现有手工地点功能的前提下，从照片已有的 EXIF WGS84 经纬度生成可编辑的英文附近居民点建议。所有查询在浏览器本地完成；不使用在线地图 API、后端、账号、付费服务或浏览器实时定位。

地点识别默认不由导入触发。用户主动启用后才下载固定同源公共数据；候选只有经用户明确接受且 `Show location` 开启时才进入预览和导出像素。原始 EXIF、人工值、候选和导出值保持分离。

P0 包括坐标校验、英文城市/国家建议、保守国家与边界校验、手工兜底、显示开关、批量独立查询、失败恢复、隐私及双平台静态兼容。P1 的行政区显示和批量手工覆盖只有在来源与行为均可验证时提供。街道、门牌、景点识别、在线逆地理编码、时区转换和地图导航不在范围内。

## 2. 现有基线与集成边界

当前 `main` 安全提交为 `d8751d8`。专项从该提交创建独立分支，不重新初始化项目。

复用以下现有能力：

- `src/features/exif/readMetadata.ts`：JPEG/PNG 与 HEIC 共用十进制 GPS 输出。
- `src/app/types.ts`：`PhotoRecord` 保存每张照片的原始元数据与 `locationLabel`。
- `src/app/App.tsx`：导入、逐张编辑、批量队列、预览和导出快照。
- `src/app/components/EditorPanel.tsx`：现有手工地点输入与高级 GPS 信息。
- `src/features/stamp/content.ts`、`renderStamp.ts`：现有地点文本渲染。
- `src/features/export/*`：JPEG 白名单元数据、ZIP 分组与回读校验。
- `vite.config.ts`：`VITE_BASE_PATH`、多页静态构建和 Vitest 配置。

不改动已验证的图像解码、方向矩阵、日期/年龄算法和 ZIP 格式。专项只通过新增地理模块、照片地点状态和编辑面板接入。

## 3. 方案选择

采用“构建期精简 + Natural Earth 保守边界 + 国家分区空间索引 + 单个 Geo Worker”。

未采用单一全球 JSON 索引，因为它需要反复扩大最近邻搜索才能保证本国最近点，资源和初始化风险更高。未采用预计算地理网格，因为边界点、跨国竞争、距离排序与反经线正确性更难证明。

## 4. 数据流水线

新增手工触发的 `scripts/geo/prepare-data.mjs` 与 `verify-data.mjs`。正常 `npm ci`、测试、构建和用户运行不访问上游数据。

### 4.1 输入快照

下载并记录以下真实文件的 URL、UTC 下载时间、Last-Modified（如提供）、SHA-256 和字节数：

- GeoNames `cities5000.zip`、`cities1000.zip`；
- `countryInfo.txt`、`admin1CodesASCII.txt`、`alternateNamesV2.zip`；
- 官方 feature codes 说明与代码；
- Natural Earth 1:10m Admin 0 及争议区相关图层；
- 各数据源许可证和使用条款。

原始快照留在开发数据目录，不进入浏览器产物。两个城市库尽量使用同日快照；日期不同必须记录。

### 4.2 清洗与名称规则

按 19 列 TSV 的零基索引流式解析，保留字符串代码及前导零。只接受官方定义且适合作为现代居民点建议的 P 类 allowlist；未知、历史、废弃和毁坏类别默认拒绝并统计。PPLX 不作为独立城市候选。

geonameId 必须唯一且稳定，经纬度必须有限且合法。同坐标不同 ID 不无理由合并。缺失或未知国家映射的记录不得自动建议。

显示名优先级为：明确英语、非历史的首选别名；GeoNames 主名称；ASCII 转写。别名必须有语言标记，禁止从无标注名称猜测英文。国家名使用固定 `countryInfo` 快照。admin1 仅作为候选城市所属区域的可说明来源，不能冒充拍摄点行政归属。

### 4.3 输出与校验

为两个数据集分别生成同 schema 的版本化资源：

```text
public/geo/manifest.json
public/geo/<version>/places.bin
public/geo/<version>/countries.bin
public/geo/<version>/boundaries.bin
public/geo/<version>/NOTICE.txt
```

实际文件格式可由实测在紧凑 JSON 与二进制之间选择，但必须在报告中记录。manifest 包含 schemaVersion、datasetVersion、rulesVersion、sourceSnapshots、rowCounts、路径、原始/gzip 字节数和 SHA-256。构建校验检查记录数、ID、必要字段、坐标范围、映射和哈希。运行时检查 schema、版本、长度和必要字段；任何不一致均 fail closed。

资源进入仓库或项目控制的固定制品，CI 只校验，不自动更新。更新需独立提交、差异对比、完整回归和旧版本回滚说明。

## 5. 查询算法

### 5.1 输入与状态

输入只含任务 ID、纬度、经度及数据/规则版本。缺少任一字段返回 `missing_gps`；非有限数、字符串、空值或越界返回 `invalid_gps`。合法 0 不视为缺失，但 `(0,0)` 不自动建议。未来若读取到定位误差且大于 5 km，不自动采纳。

状态为 `idle | loading | suggested | needs_confirmation | no_match | missing_gps | invalid_gps | unavailable`。

### 5.2 归属与边界

Natural Earth 仅作为保守公共参考，不声称法定边界。几何模块处理多边形、洞、多重多边形、岛屿、极地和反经线；点在线/边界上的情况采用固定规则并由合成测试锁定。

只有唯一可信国家/地区归属、非争议区且不在边界缓冲带时，才允许自动城市建议。海上、归属不明、争议区、边界缓冲或映射缺失返回 `needs_confirmation` 或 `no_match`，不自动写入。边界数据不可用时不得静默降级为自动建议。

### 5.3 最近邻与排序

构建国家分区 KDBush/geokdbush 索引及用于跨国保护的全局候选检索。距离使用 Haversine 或等效球面公式，禁止经纬度差直接当公里。

查询本国最近合格居民点，而不是先取全球前三个再过滤。另查其他国家候选以计算竞争差距。候选排序固定为距离升序、人口降序、ID 升序。

初始规则版本冻结为：

- `maxCityDistanceKm = 15`，恰好 15 km 可通过距离规则；
- `borderBufferKm = 5`，距离小于或等于 5 km 需确认；
- `competingCountryGapKm = 5`；
- 界面最多 3 个候选；
- 缓存键包含原始坐标、数据版本和规则版本，不做粗网格合并。

5/15/30 km 只在调参集比较。留出集冻结后不得反复调参；若修复留出集发现的错误，需新增未见验收样本。

独立朴素球面全扫描作为正确性参照，至少 500 个确定性查询要求 ID 一致、距离误差不超过 10 米。

## 6. Worker 与资源生命周期

一个会话对同一版本只初始化一次，所有并发调用共享 in-flight Promise。数据 URL 只由固定 base path、数据版本和文件名组成，不包含坐标、地点或文件名。

Worker 不接收照片字节、完整 EXIF、生日或手工地点。解析、索引和批量计算在 Worker 内执行；Worker 不可用时保持手工输入，除非分时降级经实测满足全部门槛。

支持取消、404、下载中断、损坏、版本错误和 Worker 崩溃。失败显示 `unavailable`，允许重试，主应用和导出继续可用。清空照片清除坐标缓存与任务引用；会话结束终止 Worker；内存压力时允许释放地理数据，下次启用重新加载。

## 7. 产品状态与交互

为每张照片新增独立地点状态，不覆盖 `metadata.gps`：

```ts
type PhotoLocation = {
  result?: GeoResult
  manualLabel?: string
  choice: 'unset' | 'accepted' | 'manual' | 'hidden'
  acceptedCandidate?: PlaceCandidate
  requestId?: number
}
```

现有 `locationLabel` 在迁移期可作为有效手工文本来源，但最终由单一有效地点选择函数输出渲染值，避免双状态竞争。

编辑面板提供 `Detect nearby places`、候选列表、`Use suggestion`、`Edit`、`Hide`、`Reset to suggestion`。识别开关与水印显示开关分离；手工编辑、主动清空和隐藏不被晚到结果覆盖。所有异步更新校验 photoId、requestId、会话 generation 和当前 choice。

批量检测复用 Worker，显示总数及无 GPS、需确认、失败分类。`Apply suggestions` 只处理 selected、suggested、unset 的照片，并在执行前显示数量。导出开始时沿用现有设置快照，冻结每张照片已接受地点；识别未结束不阻断导出。

地点格式首版提供 City, Country、City only、Country only 和 Custom location。只有可靠值才输出，不产生空逗号或 `undefined`。P1 区域格式未验证时隐藏。

## 8. 隐私、安全与许可

网络测试拦截 HTTP(S)、WebSocket、sendBeacon 及 Worker 请求。两组不同合成坐标/地点/文件名的请求集合不得出现敏感值或坐标相关 URL。加载公共数据后阻断网络，查询和 JPEG/ZIP 导出必须继续成功。

GPS、候选、手工地点、文件名和照片数据不得进入 LocalStorage、IndexedDB、CacheStorage、Service Worker 或远程日志。公共静态数据可使用正常 HTTP 缓存。导出继续执行元数据白名单，GPS IFD、GPS 标签及敏感位置 XMP/IPTC 不得存在。

站点增加 Data Sources/Credits 链接，产物保留 GeoNames CC BY 4.0、Natural Earth 公共领域说明、快照、转换和免责声明。测试只使用公开坐标和合成照片。

## 9. 测试与验收

建立 G001–G052 结果矩阵，每项记录命令、commit SHA、数据/规则版本、环境、期望、实际、状态和日志。没有断言的输出不算通过。

参考集至少包含 200 个有效公开坐标及 20 个无效/缺失输入，覆盖规定类别、至少 25 个国家/地区和 6 个有人居住的大洲。期望不得来自被测 GeoNames 返回值。按类别冻结约 60% 调参集和至少 80 条留出集。

硬门槛：

- suggested 国家错误为 0；
- 含城市 suggested 的城市/国家准确率至少 95%；
- 大城市正确覆盖至少 90%，小城镇/郊区至少 70%；
- 应拒绝/确认样本的危险 suggested 为 0；
- 非法输入、索引一致性、用户覆盖保护全部通过；
- 分母为 0 记 N/A，不算通过；不得通过全部拒绝伪造准确率。

性能按 PRD 测量：未启用 0 次地理请求；静态资源 gzip 不超过 5 MiB、原始不超过 20 MiB；冷初始化、解析、单查、100 次批量、主线程长任务、增量内存和 5 轮清理分别记录。至少 20 轮计算 p95，使用排序后 `ceil(0.95*n)`。无法测量的手机/内存项目标未测，不填估计值。

两套数据库使用相同样本、边界、规则和硬件进行 A/B。先过安全与准确性门槛，再比较体积和性能；优先达标且更小者。小数据集覆盖不足而大数据集达标且资源合格时选择 cities1000。

原产品 Vitest、双时区测试和完整 Playwright E2E 必须回归通过。任何敏感外发、危险自动建议、错误国家、导出 GPS、手工值覆盖、许可缺失或原核心回归失败均停止集成/发布。

## 10. 阶段与发布

- A：真实数据、两套产物、许可和校验全部通过。
- B：独立 PoC 达到安全、准确性、覆盖和桌面性能门槛后，提交选型报告。
- C：仅在 B 达标后集成正式工作流，并完成核心 E2E 和原产品回归。
- D：根路径与 `/MemoryStamp-Trae/` 构建通过，GitHub Pages 实际部署并执行线上网络、地点、导出和元数据测试。
- E：真实 iPhone Safari、Android Chrome、Safari/Edge 和 Cloudflare 实际部署在缺少环境时明确标记未测；不得据此宣称全面正式验收。

若门槛失败，`offlineGeoEnabled` 保持关闭，正式产品保留手工地点，报告失败原因和修复计划。线上结果只对实际测试样本和环境负责，不外推为全球保证。
