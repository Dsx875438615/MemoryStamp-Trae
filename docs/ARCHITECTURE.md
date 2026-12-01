# 实际架构（基线快照）

基线 `d8751d8`。依据 package.json、vite.config.ts、src/、现有技术报告整理；非新实现。

- React 18.3.1 + TypeScript 5.6.3 + Vite 6.0.3 + Tailwind 3；多页静态入口 `index.html`、`how-it-works/index.html`、`privacy/index.html`。VITE_BASE_PATH 配置根路径/仓库子路径；GitHub Actions Node 20。详见 [部署](DEPLOYMENT.md)。
- `src/app/App.tsx` 管理导入、照片状态、预览、任务与偏好；`src/app/components/` 为首页、编辑和导出；`src/pages/` 为帮助/隐私。
- `features/import` → `features/exif`（exifr 7.1.3）和 `features/heic`（原生优先、heic-decode/libheif WASM 回退、HEIF Exif item）→ `features/decode` / `features/render`（方向纠正、Canvas 布局）→ `features/export`（JPEG、piexifjs 1.0.6 最小 EXIF）→ `features/batch` / `workers`（有限队列、fflate 0.8.2 ZIP）。`features/date`、`babyAge`、`stamp` 处理日期与文本。
- `features/settings/preferences.ts` 所在模块保存 `memorystamp.preferences.v1`；实际包括生日、昵称、注记、样式和界面语言。原图、照片列表、EXIF、GPS 不在该偏好对象中；隐私页文案已按此核对修正。
- 导出时单张直接生成 JPEG 下载链接，多张才经 `features/batch` / `workers` 生成 25 张分组 ZIP；`features/exif/exifWrite.ts` 为 piexifjs 1.0.6 注册 Exif `0x9011` ASCII 标签以原样写入 `OffsetTimeOriginal`，不转换本地墙上时间。
- `tests/` Vitest，`tests/e2e/product.mjs` Playwright Chromium；历史日志与截图见 [FEASIBILITY](FEASIBILITY.md) 和 [测试](TEST_CASES.md)。JS 堆数据不代表全部像素/解码内存。
- `features/geo` 与 `features/geo/geo.worker.ts` 已实现：同源加载版本化 GeoNames/Natural Earth 资源、SHA-256 校验、KDBush/geokdbush 国家分区索引、单 Worker 查询；`src/features/geo/photoLocation.ts` 管理每张照片的地点状态。
- `src/i18n/` 使用 i18next + react-i18next，手动检测 `?lang` → localStorage → 英文默认；`en.json` / `zh.json` 为唯一 UI 文案资源，输出格式仍为英文。`features/import/sortPhotos.ts` 为照片列表排序的纯函数；`scripts/context-export.mjs` 为离线白名单上下文导出工具。
- 无后端、数据库、在线地图调用；CR-002 双语 UI 已实现，I18N-011 输出语言开关仍为待定。候选路线见对应 CR。
- 依赖及许可见 [DEPENDENCIES](DEPENDENCIES.md)；libheif LGPL 合规上线前需复核，不能仅凭独立懒加载断言完全合规。
