# MemoryStamp 离线地理数据来源与更新说明

- 数据版本：`2026-11-30-cities5000-v1`、`2026-11-30-cities1000-v1`
- 规则版本：`2026-11-30.v1`
- 快照标签：2026-11-30
- 当前启用数据集：`cities5000`（`public/geo/manifest.json` 的 `activeDataset`）
- 浏览器资源根：`public/geo/`

## 1. 上游快照

以下 SHA-256、字节数与下载时间均来自 `public/geo/manifest.json` 的 `sourceSnapshots`。

| 文件 | 来源 | 字节 | SHA-256 | 下载时间（UTC） |
|---|---|---:|---|---|
| `cities5000.zip` | https://download.geonames.org/export/dump/cities5000.zip | 5,732,988 | `14ff6de7293f62baf0290e14dc33a840226ba24b2502a4e54a0e91cb7b33113c` | 2026-11-30T14:53:19Z |
| `cities1000.zip` | https://download.geonames.org/export/dump/cities1000.zip | 11,108,274 | `cca5718aca0a8aae9f864f44f9230b7821a91d37c7e3e82189b54d6c94531a67` | 2026-11-30T14:53:19Z |
| `countryInfo.txt` | https://download.geonames.org/export/dump/countryInfo.txt | 32,112 | `79f8f59ea01cbb40438bf1856dd6c2ff201f03f8fc72d0530b2646aaf603ef04` | 2026-11-30T14:53:19Z |
| `admin1CodesASCII.txt` | https://download.geonames.org/export/dump/admin1CodesASCII.txt | 151,571 | `2e4867f5397acb056ea26377601b57af37cb4c81399770225018e9e439e91ad3` | 2026-11-30T14:53:19Z |
| `alternateNamesV2.zip` | https://download.geonames.org/export/dump/alternateNamesV2.zip | 205,212,164 | `9dc8b37bbf83de6b1fafef52590ae1f04c22475d6cbff1838ee6207ec16d20dd` | 2026-12-01T01:21:47Z |
| `featureCodes_en.txt` | https://download.geonames.org/export/dump/featureCodes_en.txt | 58,642 | `d44f129c1cffdeabf759c99fe7ea5b84f615c7f3e7366fb76ccf990f408f6af7` | 2026-12-01T01:21:47Z |
| `geonames-readme.txt` | https://download.geonames.org/export/dump/readme.txt | 8,843 | `b1957379b6c1242c700c98ac9a8aa0a09f56c3c0a50ee72175527005f48ef2c5` | 2026-12-01T01:21:47Z |
| `ne_10m_admin_0_countries.zip` | https://naturalearth.s3.amazonaws.com/10m_cultural/ne_10m_admin_0_countries.zip | 4,930,492 | `ce1ac7036499a0edd641fbc093cd209a98f96a49d2eca8480aaacad35138a7f6` | 2026-12-01T01:21:47Z |
| `ne_10m_admin_0_boundary_lines_land.zip` | https://naturalearth.s3.amazonaws.com/10m_cultural/ne_10m_admin_0_boundary_lines_land.zip | 1,036,202 | `16ead035f539c8b6c23650c5845d86ad3556553e7456bdf9b4730210f26aacbe` | 2026-12-01T01:21:47Z |
| `ne_10m_admin_0_disputed_areas.zip` | https://naturalearth.s3.amazonaws.com/10m_cultural/ne_10m_admin_0_disputed_areas.zip | 215,221 | `a250c1cf8ab68898399928a1fa1d5c242eb4de6335cb51a7f7a7f12a9f3c8438` | 2026-12-01T01:21:47Z |

两个城市库在同一批次下载；`alternateNamesV2` 与 Natural Earth 因下载耗时跨到 2026-12-01，已在此明确记录。原始快照保存在开发数据目录，不进入浏览器产物。

## 2. 产物与校验

```text
public/geo/manifest.json
public/geo/2026-11-30-cities5000-v1/places.bin
public/geo/2026-11-30-cities5000-v1/countries.json
public/geo/2026-11-30-cities5000-v1/boundaries.bin
public/geo/2026-11-30-cities5000-v1/NOTICE.txt
public/geo/2026-11-30-cities5000-v1/data-report.json
public/geo/2026-11-30-cities1000-v1/...
```

`manifest.json` 记录每个文件的路径、原始/gzip 字节与 SHA-256；运行时逐文件校验长度与 SHA-256，任一不一致即 fail closed，不混用半套数据。构建校验：

```bash
npm run geo:verify
```

## 3. 许可与免责声明

- GeoNames：CC BY 4.0，https://creativecommons.org/licenses/by/4.0/ 。数据按“现状”提供，不保证准确性、时效或完整性；本项目做了居民点类别过滤、国家/行政区映射与英文别名选择，不表示 GeoNames 背书。
- Natural Earth：公共领域，https://www.naturalearthdata.com/about/terms-of-use/ 。边界与争议区是保守制图参考，不是法律边界证据；边界政策见 https://www.naturalearthdata.com/about/disputed-boundaries-policy/ 。
- 浏览器产物内的完整声明：`public/geo/<datasetVersion>/NOTICE.txt`；站点页脚提供 “Data sources & credits” 链接。
- KDBush 与 geokdbush：ISC License，版权 Vladimir Agafonkin。

## 4. 更新流程

```bash
# 1. 下载固定快照并记录 URL/时间/ETag/字节/SHA-256
npm run geo:download

# 2. 预处理 cities5000 与 cities1000（生成新 datasetVersion 目录）
npm run geo:prepare -- --dataset cities5000 --source-dir <source-dir>
npm run geo:prepare -- --dataset cities1000 --source-dir <source-dir>

# 3. 校验 manifest、记录数、映射、坐标范围与哈希
npm run geo:verify

# 4. 重新冻结参考样本并执行准确率/性能评估
npm run geo:fixtures
npm run test:geo:accuracy
npm run bench:geo
```

更新要求：

1. 新快照使用新的 `datasetVersion`，不得原地覆盖旧目录。
2. `activeDataset` 的切换必须单独提交，附差异说明、准确率/体积对比与回滚步骤。
3. 普通 `npm ci`、测试、构建和用户运行不访问上游；CI 只校验已固定产物。
4. 数据更新后必须重跑 `npm test`、`npm run test:geo`、`npm run test:geo:e2e` 与产品 E2E。

## 5. 回滚

1. 将 `public/geo/manifest.json` 的 `activeDataset` 改回上一版本或 `null`。
2. 若为 `null`，地点检测保持不可用，手工地点、日期、年龄、导入和导出不受影响。
3. 回滚提交需保留旧数据目录，禁止强制推送。
4. 回滚后运行原产品 E2E，确认核心流程未退化。

## 6. 运行时行为

- 未点击 “Detect nearby places” 时，地理资源请求为 0。
- 首次启用后只从固定同源路径加载 `manifest.json`、`places.bin`、`countries.json`、`boundaries.bin`。
- URL 不含坐标、地点或文件名；不接入在线地图 API、分析脚本或第三方 CDN。
- 断网后已加载数据仍可查询和导出；刷新会话不保留照片、GPS 或候选。
