# MemoryStamp — GPS 离线地点识别专项 PRD 与验收规范

> 版本：v1.0（开发输入稿） | 日期：2026-11-30  
> 目标项目：MemoryStamp-Trae（现有项目，不重新初始化）  
> 功能定位：从照片 EXIF 经纬度生成可编辑的英文附近地点建议（Reverse Geocoding / Nearby Place Suggestion）  
> 技术路线：GeoNames 静态数据 + 浏览器本地空间查询；必要时使用本地边界数据辅助判断  
> 发布策略：先专项 PoC，再功能集成，达标后才进入 V1.0；失败时保留手动地点功能  
> 文档状态：需求与测试设计已整理；全量数据库、移动端和现有项目集成尚未验收

---

## 实施状态（2026-12-01 合并记录，不改写上方原始需求）

- 决策状态：APPROVED（用户确认方案并授权集成与部署）；实施状态：RELEASED（GitHub Pages + Trae 静态站点）。
- 选定数据：`cities5000`（64,728 行，gzip 4,999,763 B）；`cities1000` 因 gzip 7.10 MB 超过 5 MiB 预算未选。
- 实测：留出集 80 条国家错误 0、城市准确率 100%、大城市覆盖 100%、城镇覆盖 93.3%；危险 verified 建议 0；Node 桌面代理初始化 p95 86.8 ms、单查 1.50 ms、批量 73.3 ms、保留堆 12.2 MiB。
- 集成：单 Geo Worker、同源固定路径与 SHA-256 校验、fail closed、照片地点状态机、手工/隐藏/接受/重置、批量检测与 Apply suggestions、导出冻结与 GPS 剥离。
- 证据：[GPS_FEASIBILITY](../GPS_FEASIBILITY.md)、[GPS_TEST_CASES](../GPS_TEST_CASES.md)、[GPS_DATA_SOURCES](../GPS_DATA_SOURCES.md)、[TASKS](../TASKS.md)。
- 未完成：真实 iPhone/Android、Safari/Edge、浏览器冷下载与手机性能、Cloudflare 实际部署；G048 等不得标记通过。
- 复评说明：留出集在修正零人口站点期望、边界缓冲标注与乡村最近居民点统计后复评一次，之后未再调参。

---


1. 完整阅读现有 `docs/PRD.md`、任务清单、测试记录、照片数据模型、EXIF 处理模块和构建配置；本文仅补充 GPS 地点识别，不替代主 PRD 的其他要求。
2. 在现有仓库创建 `feature/offline-geolocation` 或等效独立分支；不要覆盖正在开发的功能或创建第二套产品。现有任务正在进行时，先完成当前安全提交，再开展专项验证，避免多个代理同时修改同一文件。
3. 先完成完整数据选型及算法 PoC，输出实际报告；不得把之前 15 条样本或模拟数据结果当作全球验收证据。
4. 在验收门槛满足后再接入正式照片工作流；普通技术问题自行排查、修复、测试。核心指标失败时记录原因，继续可独立完成的任务，但不得绕过发布门槛。
5. 使用已有项目技术栈；不得为该功能引入服务器、在线地理查询、账号、付费服务或新的运行时基础设施。
6. 每个阶段提交真实代码、测试日志及报告。允许推送功能分支；通过回归后按现有发布流程合并、部署 GitHub Pages。Cloudflare 正式发布仍按主 PRD 的用户确认流程。
7. 若数据下载网络、仓库权限或实机不可用，提供具体命令、错误和所需操作；不编造结果，不将未测试写为通过。

## 1. 背景、来源与变更边界

### 1.1 已有产品约束

主需求《MemoryStamp_Codex_Development_Spec_v1.1.md》第 2、6、7、8、10、12、13 节规定：纯前端静态部署，EXIF GPS 仅本地读取，原始元数据和人工值分离，地点原先手工输入，精确坐标默认不展示，导出移除 GPS；同一套源码适配 GitHub Pages 子路径和 Cloudflare Pages 根路径。

本专项建议变更原 PRD 第 7.2 条 6 和第 8.1 地点字段规则：在保留手工输入的基础上，增加由本地数据计算的地点候选。在线 API 仍禁止；原有照片处理、日期、年龄、批量 ZIP、安全及回归标准继续有效。将变更写入主 PRD/变更记录时明确标识来源及批准状态。用户目前要求整理需求，不代表已批准生产发布。

### 1.2 既有 PoC 的证据边界

已有 `GeoNames_Offline_PoC.html` 可直接双击运行：内置 15 条城市记录、读取本地 TSV、球面距离最近邻、15 km 实验阈值、跨国近邻差值 5 km 实验规则；采用 CSP 限制网络连接。源码没有国家多边形、英文别名筛选、照片 EXIF 接入或生产空间索引。

之前会话报告的小样本结果与 5 万/13 万条模拟坐标的测速只能支持初步技术方向，不能证明全球覆盖、实际数据体积、行政归属或移动端性能。完整数据下载、真实对照数据及实机仍需 Trae 实测；本文件不是通过报告。

## 2. 产品目标与范围

### 2.1 用户故事

- 家庭/旅行用户：选择已有照片后，在打开地点功能时自动看到附近城市、国家建议，不必手工逐张查地图。
- 宝宝成长用户：仍可只生成日期和年龄；地点是可选功能，默认不额外暴露家庭位置。
- 批量用户：一次导入最多 100 张，每张照片独立匹配，重复坐标复用结果，错误不阻断其他照片。
- 隐私敏感用户：照片、坐标、文件名、EXIF、手工地点等均不传出设备；无需注册、授权浏览器定位或 API Key。

### 2.2 范围

| 优先级 | 需求 |
|---|---|
| P0 | 本地 GPS 验证、城市候选、国家/地区名、可编辑、手工兜底、地点显示开关、批量独立查询、按需加载、无外部请求、失败恢复、双平台兼容 |
| P0 | 国家/地区边界或等效保守校验；边境、争议区、海上及低置信结果不自动写入水印 |
| P1 | 州/省格式（仅能明确说明来源且结果可信时提供）、本地候选切换、选中照片批量手工应用地点 |
| P2（不在本次门槛） | 更丰富城镇及行政边界、景点库、其他语言、离线 PWA |
| 不做 | 街道/门牌/具体景点自动识别、在线逆地理编码、坐标遥测、自动更改照片时区、地图导航、设备实时定位 |

P1 若未达标，可隐藏相应选项，不得影响 P0；若现有主产品已有手工批量地点功能，不得删减。

### 2.3 产品承诺

输出是附近城市/居民点的建议，不是拍摄地点行政边界证明，也不是景点识别。营销使用 “Suggest nearby places from photo GPS, privately on your device.” 不使用“精确识别全球任何拍摄地点”“100%准确”等未经验证的承诺。数据包下载成功后可在当前会话断网查询；不承诺冷启动离线或刷新后一定可用。

## 3. 数据源、许可证及选型

| 数据源 | 作用 | 本次要求 |
|---|---|---|
| GeoNames `cities5000.zip` | 约 5 万居民点及部分行政中心 | 完整真实数据 A |
| GeoNames `cities1000.zip` | 约 13 万居民点及部分行政中心 | 完整真实数据 B |
| `countryInfo.txt` | 国家/地区代码与英文名 | 必须，固定映射 |
| `admin1CodesASCII.txt` | 一级行政区名称 | 必须预处理，P1 使用 |
| `alternateNamesV2.zip` | 带语言标签的名称 | 构建时筛选英语别名；禁止整包发给浏览器 |
| `featureCodes_en.txt` 或官方 feature codes | 解释及过滤地名类别 | 必须核查 |
| Natural Earth Admin 0、边界线、争议区图层 | 陆地、国家/地区及边界保守判断 | 建议 1:10m 起测，必要时保守简化；不得假定其为精确法定边界 |
| KDBush + geokdbush | 静态空间索引、球面距离最近邻 | 推荐候选，允许更轻量且实测达标的实现 |

GeoNames 城市包不是严格的仅人口筛选，也包含特定级别行政中心。以上数量为官方近似说明，实际记录数及下载大小由脚本记录。GeoNames 数据为 CC BY 4.0，Natural Earth 数据为公共领域；库许可证以锁定版本的 LICENSE 为准。使用数据不产生按次 API 查询费用，但静态托管流量、维护及构建仍有成本。

### 3.1 可复现数据流水线

开发阶段下载源文件 → 校验与保存快照 → 流式解析 UTF-8 TSV → 过滤/规范化 → 连接国家及行政区映射和英文别名 → 生成精简版本化资源 → 验证记录数、哈希、许可 → 纳入静态构建。

- 记录来源 URL、下载时间 UTC、上游 Last-Modified（若可得）、SHA-256、原始字节数、版本/快照、有效/拒绝行数和理由。两个候选数据库尽量取同一天快照；不同日期应注明。
- 输入 19 列 GeoNames 主表，零基索引：0 id、1 name、2 asciiname、4 lat、5 lon、6 featureClass、7 featureCode、8 countryCode、10 admin1、14 population。保留字符串代码前导零，不允许空字符串被 Number 转换为 0。
- 保留有效 P 类居民点。排除历史、废弃、毁坏等不应当作为现代地点的代码（例如 PPLH/PPLQ/PPLW/PPLX 需分别按官方代码定义处理：PPLX 为居民点分区，不是废弃点；首版不作为独立城市候选，必要时使用经证实的父级映射）。实际 allowlist 建立在官方 feature code 与数据分布上，未知类别默认不进入自动建议，记录数量。
- ID 唯一且稳定；同坐标的不同地名不得无理由合并。国家或行政区映射缺失要统计，未识别国家不得作为自动候选。
- 英文显示名优先有效、非历史的英语首选别名，再用 GeoNames 主名称（含 Unicode）及 ASCII 转写兜底；转写不是英文翻译。多个同级别名以固定 ID/字典顺序决胜。不得使用未验证的翻译 API 或从无语言标注的别名随意挑选英语名称。国家名使用固定快照映射保证跨浏览器一致；有争议或无可靠映射则手工确认。
- 仅构建时接触源 ZIP/全量别名数据；正常 `npm ci`、`npm run build`、用户使用不能依赖临时下载上游全量文件。把已校验的精简资源和 manifest 纳入仓库或项目控制的固定版本制品，并包含许可证。CI 不自动更新数据，不使用未经核验的第三方 CDN。
- 初期手工触发更新，每季度评估一次；更新生成独立 PR，对比数量、差异、包大小和全套回归，保留旧快照支持回滚。禁止在用户会话中切换数据版本。

### 3.2 建议文件结构（以现有仓库调整）

```text
scripts/geo/prepare-data.mjs
scripts/geo/verify-data.mjs
public/geo/manifest.json
public/geo/<datasetVersion>/places.json
public/geo/<datasetVersion>/boundaries.json
public/geo/<datasetVersion>/NOTICE.txt
src/features/geo/types.ts
src/features/geo/resolve.ts
src/features/geo/data-loader.ts
src/features/geo/geo.worker.ts
src/features/geo/location-format.ts
src/features/geo/LocationEditor.tsx
tests/geo/unit/
tests/geo/fixtures/
tests/geo/e2e/
docs/GPS_OFFLINE_PRD.md
docs/GPS_FEASIBILITY.md
docs/GPS_TEST_CASES.md
docs/GPS_DATA_SOURCES.md
```

资源可用 JSON、紧凑数组或二进制；由真实性能选型。manifest 至少含 schemaVersion、datasetVersion、datasetName、sourceSnapshots、rowCounts、文件路径、每项字节数与 SHA-256。运行时验证 schema、记录数、必要字段、版本一致性；校验不通过时 fail closed，不得混用半套数据。若采用二进制索引，生产读取格式与构建版本锁定且测试兼容性。

## 4. 业务规则与接口

### 4.1 输入

仅使用已存在的 EXIF 读取模块输出的 WGS84 十进制度数（纬度、经度）。DMS 和 N/S/E/W 转换由元数据模块负责，禁止对已经带符号的十进制度数再次乘方向符号。不得使用浏览器当前 GPS、IP、文件名或其他照片地点补齐缺失值。

- 纬度 [-90,90]，经度 [-180,180]；必须是有限数字。合法的单独 0 纬度或经度不得被当成缺失。
- 缺少任一字段 → missing_gps；NaN/Infinity/非数字/越界 → invalid_gps；(0,0) 是合法坐标但可疑常见占位，应保守返回 needs_confirmation 或 no_match，不自动写入地点。
- 如已有 GPS 定位误差字段且大于 5 km（暂定），不自动采纳。没有误差字段不等于精度高。
- 同时维护原始 EXIF 与地点处理结果，绝不覆盖原 EXIF、修改照片拍摄日期或自动转换时区。

### 4.2 查询规则（初始参数，必须由真实 PoC 校准）

| 参数 | 初始值 | 说明 |
|---|---:|---|
| maxCityDistanceKm | 15 | 超出不推荐自动地点；可做 5/15/30 km 对比 |
| borderBufferKm | 5 | 距边界小于或等于此值需确认，粗略边界非法律依据 |
| competingCountryGapKm | 5 | 最近其他国家候选距离差不超过此值，保守提示 |
| candidateLimit | 3 | 界面最多展示 3 个候选，不限制内部正确检索 |
| cache | 会话内精确坐标键 | 版本 + 规则版本 + 原始数值；不按粗网格合并临界点 |

算法步骤：

1. 校验坐标及版本数据状态；无效立即退出。
2. 使用本地多边形检查陆地/国家或地区归属、争议区及边界缓冲带。明确处理反经线、洞、多重多边形、边界点及极地。没有唯一可信归属、海上、争议或映射缺失时不得直接自动应用。
3. 空间索引使用经度 x、纬度 y；采用地球曲率距离（Haversine 或等效算法），禁止用经纬度差直接当公里。KDBush/geokdbush 需验证实际 API 与固定版本。独立朴素球面全扫描作正确性对照。
4. 在可信国家/地区内寻找最近合格居民点；同时查找其他国家候选用于边境保护。不能只取全球前 3 个再过滤国家；应使用带过滤的搜索或独立分区索引，保证能查到最近合格点。
5. 以距离升序、距离相同时人口降序、ID 升序确定候选，保持结果可复现。禁止为了知名大城市任意覆盖最近点。大城市分区只通过可靠父级映射归并，否则宁可保留明确的附近居民点或提示确认。
6. 未找到、最近点大于 15 km、跨国候选接近或处于边界缓冲区：不自动写入。若有可信国家且城市太远，允许提供仅国家的待确认建议；海洋或归属不明不猜测国家。
7. 满足距离、国家、边界及数据完整性条件时返回 suggested；地点仍然是附近建议，非行政归属证据。
8. 记录距离和规则原因用于本地调试，不向用户展示虚构的置信百分比。所有阈值集中配置、报告对比及冻结版本；不得根据最终留出集调参。

边界数据不可用时只允许手工输入，或呈现明确需确认的附近候选；禁止静默降级为自动应用。若 Natural Earth 简化导致错误，可改用经许可核验的更合适数据；仍达不到标准则保持功能关闭。

### 4.3 数据模型（示意 TypeScript）

```ts
type GeoStatus = 'idle' | 'loading' | 'suggested' | 'needs_confirmation'
  | 'no_match' | 'missing_gps' | 'invalid_gps' | 'unavailable';
type PlaceCandidate = {
  geonameId?: number; city?: string; region?: string; countryCode: string;
  countryName: string; distanceKm?: number;
  regionSource?: 'candidate_admin1' | 'verified_boundary';
};
type GeoResult = {
  status: GeoStatus; candidate?: PlaceCandidate; alternatives?: PlaceCandidate[];
  reasonCode?: string; datasetVersion?: string; rulesVersion?: string;
};
type PhotoLocation = {
  rawGps?: { lat: number; lon: number }; // 复用原始照片数据，不复制到持久层
  result?: GeoResult; manualLabel?: string;
  choice: 'unset' | 'accepted' | 'manual' | 'hidden';
  acceptedCandidate?: PlaceCandidate;
};
// 纯函数或 Worker 内部：resolve(lat, lon, dataset, rules): GeoResult
// 渲染层：effectiveLocation(photo, settings): string | undefined
```

manualLabel 空值与主动清除区别：清除地点设置 choice=hidden，防止异步结果将其重新填回。`Reset to suggestion` 才恢复系统候选。自动任务返回时检查 photoId、请求 ID、会话 generation、当前 choice 与开关；过期任务必须丢弃。

## 5. 用户体验与英文文案

### 5.1 入口和默认行为

- 导入照片时沿用已有 EXIF 提取；不在首次页面加载时下载数据库。
- 保留现有手工地点输入；有 GPS 的照片显示 `Detect nearby places`，由用户主动启用自动识别后才加载数据。自动识别默认关闭；不需要浏览器定位权限。
- 识别开关与水印 `Show location` 分开。新会话默认不自动公开地点；已有明确手工地点的展示规则保持原 PRD。启用检测只生成候选，用户点 `Use suggestion`（或 `Apply suggestions` 批量接受 suggested 状态）才写入水印。needs_confirmation 只能逐张查看并显式确认或手工填写，不参与批量自动接受。
- 已接受/手工填写地点且 Show location 开启时才在最终水印显示。关闭开关不删除值；主动清空则不恢复候选；用户手工编辑永远优先。建议同时明确提醒地点文本将出现在导出照片中。
- 不自动保存 GPS、候选或照片名。只允许沿用主 PRD 保存非敏感模板偏好；本专项检测授权及地点值在会话内保留，刷新清空。

### 5.2 状态与文案

| 状态 | 页面文案（英文） | 可操作项 |
|---|---|---|
| 无 GPS | No GPS data in this photo. | Enter location manually |
| 无效 GPS | This photo has invalid GPS data. | Enter location manually |
| 数据加载 | Loading offline place data… | Cancel；手工输入仍可用 |
| 候选 | Nearby place suggestion: Paris, France | Use suggestion / Edit / Hide |
| 边界或不确定 | We couldn't confirm the nearby place. Please review. | 查看候选、手工输入或不显示 |
| 城市太远 | No nearby city found. | 国家建议（可靠才有）或手工输入 |
| 失败 | Location data unavailable. You can still enter a place. | Retry / Enter location manually |
| 已应用 | Location will appear on your exported photo. | Edit / Hide |

所有地点文字用安全文本渲染，不允许 HTML 注入。遵循已有长文本折行；提供可访问名称、键盘操作和 aria-live 状态，不抢占照片编辑焦点。

### 5.3 地点格式

| 选项 | 示例 | 规则 |
|---|---|---|
| City, Country（默认） | Paris, France | 城市为附近建议，国家/地区经保守校验 |
| City only | Paris | 只在城市有值时提供 |
| Country only | France | 只在国家有值时提供 |
| City, State/Region, Country（P1） | San Francisco, California, United States | 未验证行政区时隐藏该选项或省略区域；若只是候选城市所属区域，界面须明确说明并由用户确认 |
| Custom location | Eiffel Tower, Paris | 手工文本原样显示，不触发搜索 |
| GPS coordinates（原 PRD 已有可选项） | 48.8584° N, 2.2945° E | 默认关闭，单独明确启用；警告精确坐标将进入可见像素，即使 EXIF GPS 已删除 |

缺失字段不显示 `undefined`、空逗号或内部代码；长文本不截断照片主体、不覆盖原图。手工文本不被格式切换覆盖；若仅国家可用，显示国家前仍须确认。

### 5.4 批量交互

- 一次导入 100 张，检测队列复用同一份数据及 Worker；当前预览可优先。显示 `Location suggestions: n / total`，同时区分无 GPS、需确认和失败。
- `Apply suggestions` 仅应用选中且 suggested 且 choice=unset 的照片，确认前显示数量；不得覆盖已手工修改、主动隐藏或已确认地点。
- `Apply custom location to selected photos`（P1）先展示覆盖数量，显式确认后才覆盖；禁止默认将第一张地点用于其他照片。
- 删除/清空/取消检测释放任务引用并忽略晚到结果。导出开始时冻结当前设置与每张有效地点快照，随后完成的识别不能改变当前导出内容。
- 地点失败不影响日期、年龄、水印模板、照片导入或下载。等待地点不是导出必需条件；如仍有待处理项，提醒可跳过地点后导出，不阻断原功能。

## 6. 性能、架构与部署

### 6.1 运行时架构

EXIF 模块 → GPS 校验 → 懒加载同源静态数据 → 单个 Geo Worker（索引及匹配） → 每张照片候选状态 → 用户确认/手工编辑 → 既有水印渲染及导出。

- 一个会话只下载及初始化一次同版本数据库；并发请求共享 in-flight promise。重试允许重新请求失败数据，但不能重复初始化成功资源。Worker 不接收照片字节、生日或完整 EXIF，只接收必要 GPS 和任务 ID。
- 数据只从同站固定静态路径加载，不能按 GPS 拼接 URL、按经纬度选择远端国家包、通过第三方 CDN 查询或加载坐标相关分片。可使用统一资源 HTTP 缓存；不新增持久化用户数据。
- 大数据解析、空间索引与批量匹配优先在 Worker；不要求 SharedArrayBuffer、跨源隔离、专用服务器头。若 Worker 不可用，可通过分时处理实测验证或降级到手工输入。
- 处理文件损坏、版本不匹配、下载中断、离线、Worker 崩溃；明确失败状态、可重试、不可导致主应用崩溃。卸载或会话结束终止 Worker；清空照片清除查询缓存。内存不足可释放地理数据，下一次启用重新加载。
- 复用现有 Vite/Astro base 配置与资源 URL 生成器；不硬编码 `/geo/` 根路径。GitHub Pages `/MemoryStamp-Trae/` 子路径及 Cloudflare Pages `/` 根路径均验证数据、Worker、许可、JS 无 404，且不会向 GeoNames 官方服务器发运行时请求。

### 6.2 量化性能目标（新增建议门槛，不是现有测量值）

| 指标 | P0 门槛 | 测量口径 |
|---|---:|---|
| 未启用检测 | 地理数据请求 0 次 | 冷页面加载并完成一次非地点照片导出 |
| 首次启用的静态资源预算 | gzip 总计 ≤ 5 MiB；解压/原始静态文件总计 ≤ 20 MiB | 数据、边界、索引、额外 Worker/代码合计；记录真实线上传输量，不假设 CDN 压缩 |
| 冷初始化（含下载） | p95 ≤ 8 秒 | 10 Mbps、100 ms RTT、冷缓存，启用至可查询，桌面受控网络；实际手机同条件复测 |
| 本地初始化（已获取字节） | 桌面 p95 ≤ 500 ms，手机 ≤ 2 秒 | 解析、索引建立，排除下载；真实设备 |
| 单次查询 | 桌面 p95 ≤ 10 ms，手机 ≤ 50 ms | 完成初始化后，含边界及索引计算，非缓存命中 |
| 100 次不同坐标批量查询 | 桌面 p95 ≤ 1 秒，手机 ≤ 3 秒 | 含 Worker 消息与 UI 状态更新，不含图片解码/下载 |
| 主线程 | 地理模块引起的 >50 ms 长任务 0（支持测量的浏览器） | 用 PerformanceObserver/浏览器 trace 归因；不支持时记录替代测量 |
| 增量内存 | 桌面 ≤ 60 MiB，手机 ≤ 60 MiB（若可测） | 相同照片工作流关闭/开启地理功能的峰值差；注明工具与可测范围 |
| 清空与复用 | 5 轮 100 次查询无崩溃；清空后无照片 GPS 缓存 | 运行时数据可复用；验证无持续增长的任务/照片引用 |

至少 20 轮计时取 p95（排序后 ceil(0.95*n) 项），分别记录冷/热、缓存/非缓存、硬件、OS、浏览器版本及数据版本。使用 100 个不同有效坐标，另测重复坐标与取消。内存若平台无法测量，标为未测，提供真机稳定性及保留引用检测证据，不得伪造数值。资源预算超标优先精简/压缩、比较小数据集，而不是悄悄移除边界校验；若需调整目标，提交证据供产品确认。

## 7. 隐私、安全、许可（硬性门槛）

| ID | 要求 |
|---|---|
| SEC-01 | 不发送照片字节、GPS、EXIF、文件名、手工地点、生成的地点、宝宝生日或其他用户数据；不接入在线地图 API、统计事件或外部字体/脚本用于本功能 |
| SEC-02 | 静态资源 URL 与请求内容不依赖用户坐标、地点或文件名；不得写入查询参数、请求体、请求头、错误上报或远程日志 |
| SEC-03 | GPS、候选地点、照片相关数据不存入 LocalStorage、IndexedDB、CacheStorage、Service Worker 缓存或远程系统；可缓存仅公共静态数据库资源 |
| SEC-04 | JPEG 导出继续采用元数据白名单，GPS IFD / GPS 标签与敏感位置 XMP/IPTC 不得存在；方向及可信拍摄时间保持原要求；已确认的水印文字可见是用户主动选择 |
| SEC-05 | 数据来源及依赖版本固定，校验 manifest/资源；页面按现有安全策略限制连接，不允许未审查 CDN、动态 eval 或把地点当 HTML 注入 |
| SEC-06 | 仅使用非私人公开地理坐标与合成照片测试；真实用户照片不得作为 CI fixture；截图、HAR、日志先脱敏 |
| SEC-07 | 站点设置 Data Sources/Credits 链接及分发包 NOTICE：GeoNames、来源链接、CC BY 4.0 许可证链接、快照与精简/转换说明，保留上游许可通知及免责声明；Natural Earth 版本及边界政策、依赖许可证一起记录；不表示数据提供方背书 |

验收：浏览器自动化拦截全部 HTTP(S)、WebSocket、sendBeacon 等出站方式；审查请求 URL/头/请求体与 Worker 请求。加载公共数据后阻断网络，完成 GPS 查询及 JPEG 导出。对同一页面两组不同合成坐标对比请求集合，除公共资源缓存等可解释差异外不得出现坐标相关流量。检查存储、导出文件独立元数据解析和源代码。CSP 可加强，但不能替代真实网络测试；静态平台 CSP 能力不同，禁止依赖不支持的响应头。

## 8. 准确性评估与数据选型（必须实际执行）

### 8.1 独立参考样本

建立 `tests/geo/fixtures/reference-locations.csv`，不少于 200 个有效公开坐标，不从被评估 GeoNames 城市中心点直接抽样。另建无效/缺失用例不少于 20 个，及合成边界几何单元测试。有效样本分层如下（建议固定最低数量）：

| 类别 | 最少数量 | 期望 |
|---|---:|---|
| 大城市、常见旅行地 | 70 | 正确附近城市及国家；明确可接受的都市别名 |
| 小城市、城镇、郊区 | 45 | 合适居民点或明确需确认 |
| 乡村、山区、国家公园 | 25 | 不可靠时拒绝城市；可靠国家可待确认 |
| 跨国边界、争议区 | 20 | 保守确认，不跨国自动应用 |
| 海岸、海岛 | 20 | 正确归属或拒绝，不强行归到大陆城市 |
| 海洋、极地、反经线附近 | 20 | 海洋不自动给出城市；陆地按参考规则 |

覆盖至少 25 个国家/地区、6 个有人居住的大洲，含美国、加拿大、英国、法国、德国、日本、中国、澳大利亚、印度、巴西、南非等。至少包含非拉丁文字地名、同名城市、不同国家近邻、日期变更线两侧。以上不是代表性全球抽样；报告只描述该测试集表现。

每条 fixture 字段：`id,category,lat,lon,expectedCountryCodes,acceptableCityNames,expectedBehavior,sourceUrl,sourceDate,referenceNotes,split`。独立核对公共地图、城市/景区官网或权威地理资料，记录来源与可接受别名（包括 borough/metro 口径），不得用被测算法的返回值作为期望。边界不确定样本可定义应确认，无需指定政治归属。无法核验的样本不得计入准确率。

按类别分层冻结约 60% 调参集、40% 留出集（至少 80 条）；在比较数据集之前锁定留出集及期望。若在留出集发现真实错误，修复后另增未见过的验收样本，不能反复调整阈值直到原留出集通过。

### 8.2 指标定义和建议发布门槛

`autoEligible` 指 suggested（系统认为可直接供用户接受的候选），不是已经写入照片。`matchable` 指参考集明确期望附近城市建议的样本。needs_confirmation 或 no_match 不算正确建议，但可算正确拒绝。

| 指标 | 定义 | 门槛 |
|---|---|---:|
| 国家错误 | suggested 中不属于可接受国家/地区的数量 | 0 |
| 城市建议准确率 | 城市和国家均符合参考的 suggested / 所有含城市的 suggested | ≥ 95% |
| 可匹配覆盖率 | 正确给出城市建议的 matchable / 全部 matchable | ≥ 90%（大城市组）；≥ 70%（小城镇/郊区组） |
| 危险误匹配 | 应拒绝或需确认的样本却给出 suggested 城市 | 0 |
| 无 GPS/非法数据 | 所有预定义输入状态与拒绝结果正确 | 100% |
| 索引一致性 | 空间索引返回 ID/距离与朴素全扫描符合 | 100%（同规则同 tie-break，至少 500 查询；距离误差 ≤ 10 米） |
| 用户覆盖保护 | 手工值、清空、关闭、导出冻结无被异步覆盖 | 100% |

所有比率报告分子、分母、样本分组和错误明细；分母为零记 N/A，不算通过。上述准确率及覆盖率对调参集和冻结留出集分别报告；留出集必须达标。禁止通过全部拒绝来获得高准确率。零错误仅表示测试样本中没有观察到错误，不代表全球零错误。

### 8.3 A/B 选型方法

对 cities5000 和 cities1000 使用相同边界、别名规则、硬件、样本、候选排序；记录初始 5/15/30 km 等阈值在调参集上的准确与覆盖变化。先通过安全及准确性硬门槛，再比较资源大小和性能。优先选择满足门槛且更小的版本；如果小城市覆盖不达标而 cities1000 达标且资源符合预算，则选 cities1000。两者均不达标：功能保持实验开关关闭，提交修复计划或保留手工输入；不临时使用外部地图 API。

报告模板：`dataset, rows, rawBytes, gzipBytes, coldP95, initP95, queryP95, batchP95, peakMemory, countryErrors, cityCorrect/eligible, coverageByGroup, unsafeMatches, decision`。原始及压缩字节数必须实测。性能和准确率数据不混用模拟记录。

## 9. 可执行测试矩阵

所有测试初始状态均为「尚未测试」。每项记录实际命令、commit SHA、数据/规则版本、设备/浏览器、期望、实际、通过/失败/未测、日志或截图路径。测试脚本必须含断言；只打印输出不算通过。业务测试可沿用现有 Vitest / Playwright 或等效框架，禁止为了通过测试修改期望为实际结果。

### 9.1 单元及数据测试

| ID | 输入/操作 | 必须断言 |
|---|---|---|
| G001 | 正常 EXIF GPS，南纬西经 DMS 与十进制样本 | 坐标正确；符号只转换一次；原 EXIF 不变 |
| G002 | 两字段缺失/仅一字段缺失 | missing_gps，不加载地理数据 |
| G003 | NaN、Infinity、空串、字符串、91/181、-91/-181 | invalid_gps，不查询；无异常 |
| G004 | 0 纬度、0 经度、±90、±180 | 合法数值不误判缺失；按地理规则处理；(0,0) 不自动应用 |
| G005 | 反经线两侧合成点、同坐标并列点 | 距离正确、稳定排序，与全扫描一致 |
| G006 | 合成陆地/海洋/多边形洞、岛屿、边界、多重多边形 | 归属与保守策略符合固定参考；边界不自动应用 |
| G007 | 最近合格点距离 14.999/15/15.001 km（合成） | 阈值规则一致；正好 15 km 可建议，其余规则仍须通过 |
| G008 | 边界距离 4.999/5/5.001 km；跨国距离差同组 | 小于或等于 5 km 需确认；大于仅代表通过此规则 |
| G009 | 全球前 3 个点均在外国，第 4 个在本国 | 内部找到正确本国最近点，并执行跨国保护 |
| G010 | 同名城市、未知国家代码、重复 ID、错误 TSV、空值、非 UTF-8 | 拒绝或记录；不把缺失值当 0；构建校验按规则失败 |
| G011 | 英文首选/历史/Unicode/ASCII 别名、前导零行政区 | 正确选择非历史名称；输出稳定；不伪造行政区 |
| G012 | 无城市/无行政区/无国家及全部格式 | 无空逗号、undefined；不展示无可靠来源的值 |
| G013 | 500 个确定性查询对照独立全扫描 | ID 与距离满足第 8 节一致性门槛 |
| G014 | manifest 错误、文件损坏、版本不一致 | 不初始化或应用错误数据；手工输入可用 |
| G015 | 同坐标重复、不同坐标、规则或数据版本变化 | 同会话复用；不同版本或坐标不误复用 |

### 9.2 真实数据集及照片集成测试

下列公开坐标用于建立初始测试候选，地名期望需在独立参考源核验后才计入正式 200 条样本。不要仅凭此表或小样本报告声称准确率达标。

| ID | 候选测试输入 | 产品期望 |
|---|---|---|
| G016 | 巴黎埃菲尔铁塔 48.8584, 2.2945 | 附近 Paris, France；不声称自动识别铁塔 |
| G017 | 纽约中央公园 40.7829, -73.9654 | 按独立参考接受纽约或经确认的都市分区名；不能随意归并 |
| G018 | 伦敦大本钟 51.5007, -0.1246 | 附近 London, United Kingdom |
| G019 | 东京塔 35.6586, 139.7454 | 附近 Tokyo 或核验的当地居民点，日本 |
| G020 | 上海外滩 31.2400, 121.4900 | 附近 Shanghai, China 或核验的附近居民点 |
| G021 | 悉尼歌剧院 -33.8568, 151.2153 | 附近 Sydney, Australia；南纬正确 |
| G022 | 底特律河边境候选 42.316, -83.031 | 核验边界后应保守确认，不跨国自动应用 |
| G023 | 大峡谷南缘候选 36.057, -112.143 | 不强行识别景点；根据独立参考判断附近城镇或需确认 |
| G024 | 太平洋 0, -140；另建岛屿/极地用例 | 海洋不产生自动城市；其他按真实边界参考 |
| G025 | 200+ 公开坐标分层 A/B、80+ 冻结留出样本 | 第 8 节全部指标及每类分母满足门槛 |
| G026 | 合成 JPG 写入已知 GPS，导入后启用检测 | 从真实照片 EXIF 到候选，非手工直接调用算法代替 |
| G027 | 无 GPS JPG、PNG；带 GPS 的 HEIC（已有支持设备） | 无 GPS 手工兜底；HEIC 从原始文件读取；缺少真实 HEIC 标未测 |
| G028 | 有日期、方向、GPS 的横/竖图，接受建议后导出 | 水印正确，原图主体尺寸/方向/日期符合主 PRD；独立解析输出 GPS 缺失 |
| G029 | 特殊字符及超长地点 | 安全文本渲染，不执行脚本，不溢出或遮挡原图 |

### 9.3 端到端与异常测试

| ID | 操作 | 必须断言 |
|---|---|---|
| G030 | 新会话访问、导入照片但不启用检测 | 无地理包请求；日期/年龄/导出正常 |
| G031 | 第一次启用检测 | 公共数据只加载一次；无定位权限弹窗；候选不自动写入 |
| G032 | Use suggestion、Show location 开关及格式切换 | 仅接受并打开显示时进入预览/导出；关闭后不显示 |
| G033 | 手工编辑，后台识别完成；主动清空；Reset to suggestion | 不覆盖人工/清空；仅显式重置恢复候选 |
| G034 | 100 张不同坐标及重复坐标混合照片、部分损坏/无 GPS | 每张独立结果；进度准确；单个失败不影响其他；缓存复用 |
| G035 | 选中部分照片，Apply suggestions | 仅 selected、suggested、unset 被接受；需确认/手工/隐藏不受影响 |
| G036 | 批量手工地点覆盖（若 P1 实现） | 明确确认覆盖数量；取消无变更；未选中不变 |
| G037 | 导出时检测尚未结束，随后异步完成 | 当前导出冻结；不阻断导出；下一轮按最新已接受值 |
| G038 | 网络断开、资源 404、损坏、Worker 崩溃 | 手工输入和导出可用；状态清晰；重试能恢复 |
| G039 | 删除当前照片、清空、取消、快速重新启用 | 无已删除对象更新；无陈旧结果；取消可用；GPS 缓存清除 |
| G040 | 页面刷新、重开、新会话 | 照片、GPS、手工地点、候选不持久保存；原非敏感偏好正常 |
| G041 | 100 张照片完整批量 ZIP | 每张水印来自自身有效地点；分组及元数据检查符合主 PRD |
| G042 | 启用后断网，查询及导出 | 无网络依赖、无第三方回退；导出正常 |
| G043 | 两组不同 GPS/地点/文件名进行网络抓包 | SEC-01/02 全部通过，禁止敏感请求及坐标相关资源路径 |
| G044 | 检查所有浏览器存储、缓存及日志 | SEC-03/06 全部通过；无个人数据持久化或远程日志 |
| G045 | 重新读取每个输出 JPEG 的 EXIF/XMP/IPTC | SEC-04 全部通过；独立解析器或 ExifTool 交叉核验 |
| G046 | 首页/帮助/隐私/数据来源页、键盘与手机操作 | 隐私和数据来源文案正确、可访问、可手工兜底 |
| G047 | 桌面 Chrome/Edge，Safari（可用时） | P0 流程通过；真实设备/浏览器与模拟区分 |
| G048 | 真实 iPhone Safari、Android Chrome | 选图、启用、修改、关闭、断网、批量下载无关键阻塞；缺设备列未测 |
| G049 | 两平台生产构建与线上检查 | GitHub Pages 子路径及 Cloudflare 根路径无资源 404；至少 GitHub Pages 真实部署通过；Cloudflare 未部署只可记根路径构建验证 |
| G050 | 第 6 节全部性能基准；5 轮重复/清空 | 实测达标，失败项可复现；不以模拟数据替代 |
| G051 | CI 从 clean checkout 安装、测试、构建 | 无运行时上游下载依赖；数据 manifest 校验；失败不发布 |
| G052 | 关闭功能或回滚旧版本后运行原 PRD 全套测试 | 原手工地点、照片导入、年龄、EXIF、ZIP、移动端、双平台功能不退化 |

### 9.4 建议自动化命令契约

按现有包管理器实现等效 npm scripts，在 README 写明准确命令；以下名称是要求实现的入口，不代表目前已存在：

```bash
npm ci
npm run geo:prepare -- --dataset cities5000 --source-dir ./geo-input
npm run geo:prepare -- --dataset cities1000 --source-dir ./geo-input
npm run geo:verify
npm run test:geo
npm run test:geo:accuracy
npm run test:geo:e2e
npm run bench:geo
npm test
npm run build
```

数据准备只在指定更新/PoC 时运行；普通 CI 只校验已固定的静态资源并执行测试/构建。精确记录已有项目 build 环境变量，分别构建 GitHub Pages 与 Cloudflare Pages；示例命令不得作为已经通过的证据。真实 iPhone/Android 另提供逐步操作单及截图，人工记录设备、浏览器版本、文件类型和结果。

## 10. 实施阶段、停工点与上线条件

| 阶段 | 实际交付 | 进入下一阶段条件 |
|---|---|---|
| A 数据准备 | 数据源清单、固定快照、解析与精简脚本、两套产物、许可和哈希 | 真实数据可复现；数据校验通过 |
| B 独立 PoC | 算法、边界保护、全扫描对照、参考集、性能及选型报告 | 安全/准确性/覆盖及桌面性能门槛通过；实机未测如实列出 |
| C 现有产品集成 | 懒加载 Worker、状态/编辑/确认、批量、渲染、失败兜底、功能开关 | 核心 E2E 与主 PRD 回归通过 |
| D 测试发布 | GitHub Pages 实际部署、网络审计、真实手机测试、根路径构建 | P0 必须通过，无已知关键缺陷；Cloudflare 实际部署按主 PRD 确认 |
| E 正式启用 | 用户确认、发布记录、可回滚版本 | 所有硬性门槛达标；否则保留手工输入 |

功能开关 `offlineGeoEnabled`（名称可按项目惯例）初期默认关闭；实验页面可以在测试分支开启。正式发布后可开放检测入口，但用户检测开关仍默认关闭；两种开关不要混淆。不得为验证新功能而自动开启生产用户地点显示。

**一票否决：** 任何敏感数据外发、未经确认输出自动地点、错误国家自动建议、应拒绝的危险样本被自动建议、导出含 GPS、手工地点被异步覆盖、原有核心流程回归失败、许可证缺失、使用模拟结果冒充真实数据。关键实机测试未完成不得宣称全面正式验收通过。若专项阻塞，主产品可以按原 PRD 继续推进手工地点版本。

## 11. 最终交付与非技术用户验收

开发交付物：

- 独立 Git 分支及清晰提交 SHA；不强制推送，不上传无关文件或私人照片。
- 固定精简数据库、数据构建脚本、数据 manifest、许可证与来源记录。
- 独立 PoC 或实验页面、正式功能代码（仅达标后集成）、自动化测试与公开/合成 fixtures。
- `docs/GPS_FEASIBILITY.md`：两数据集比较、真实指标、错误案例、选型、成本及未测项。
- `docs/GPS_TEST_CASES.md`：G001–G052 实际结果及证据；失败与未测分开。
- `docs/GPS_DATA_SOURCES.md`：快照、哈希、来源、更新及回滚步骤。
- `docs/PRD.md`、`TASKS.md`、`TEST_CASES.md`、`CHANGELOG.md`、README、帮助/隐私页的增量更新（不得删除主需求）。
- GitHub Actions 日志、测试截图或报告、测试网址；Cloudflare 根路径构建报告，真实部署状态另记。

非技术用户只需验收以下 6 步：

1. 打开 Trae 提供的 GPS 测试网址，导入公开样本照片；默认不显示地点。
2. 点击 Detect nearby places，检查是否得到合理的英文附近城市建议。
3. 点击 Use suggestion，打开 Show location；检查水印位置文字，手工改成自己的地点。
4. 关闭显示并再次打开；确认不会错误覆盖手工值。换无 GPS 照片，检查仍可手工输入。
5. 批量导入若干不同地点样本，检查照片之间互不串地点，导出 JPEG/ZIP，核对视觉效果和文件数量。
6. 在 iPhone Safari 与 Android Chrome 实机重复关键操作；数据加载后关闭网络检查是否还能处理；技术隐私和元数据检测由 Trae 提供实际证据，不要求普通用户手工审查代码。

最终报告首页必须明确：是否通过 PoC、选定数据版本、真实覆盖/准确率、静态数据大小、桌面和手机性能、已知错误案例、隐私结果、剩余阻塞、能否集成/正式启用。没有实际结果时写「尚未测试」，不填估计值冒充测量值。

## 12. 参考来源（2026-11-30 核对）

- 主 PRD：`MemoryStamp_Codex_Development_Spec_v1.1.md`（原项目需求，尤其第 2、6–8、10、12–13 节）。
- 既有实验：`GeoNames_Offline_PoC.html`（小样本、离线 HTML；未验证全量数据）。
- GeoNames 官方导出目录：https://download.geonames.org/export/dump/
- 官方格式及许可证说明：https://download.geonames.org/export/dump/readme.txt
- 官方地名类别：https://www.geonames.org/export/codes.html
- GeoNames 数据说明：https://www.geonames.org/export/
- CC BY 4.0：https://creativecommons.org/licenses/by/4.0/
- Natural Earth 数据及条款：https://www.naturalearthdata.com/downloads/10m-cultural-vectors/ ；https://www.naturalearthdata.com/about/terms-of-use/
- Natural Earth 边界政策：https://www.naturalearthdata.com/about/disputed-boundaries-policy/
- 空间索引候选：https://github.com/mourner/kdbush ；https://github.com/mourner/geokdbush

本文新增的性能预算、准确率/覆盖率门槛、阈值、默认关闭策略、样本规模和分支流程均为产品及工程建议，并非上游承诺或已测试数据。实施时可基于证据提出调整，但涉及隐私、准确性硬门槛或正式启用范围的改变必须记录并经用户确认。
