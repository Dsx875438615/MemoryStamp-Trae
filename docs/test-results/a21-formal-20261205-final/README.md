# A2.1 当前工作区正式渲染证据

- 基线：SEC-02 commit `29d3cc2` + 本地未提交的 A2.1 候选补丁合并结果。
- 环境：Windows、Node v24.14.1、系统 Chrome 158.0.8127.88。
- 命令：`$env:E2E_BROWSER_CHANNEL='chrome'; node tests/template/visual-render.mjs --out=docs/test-results/a21-formal-20261205-final`。
- 结果：267/267 真实浏览器 Canvas 检查通过。结果详情在 `visual-render-results.json`。
- JPEG：64 张（8 模板 × 2 语言 × 2 方向 × 常规/长文本）；由当前仓库 `renderStampedPhoto()` 生产渲染模块直接输出，测试画面为合成图，不包含用户照片。`comparison-en-zh-templates.jpg` 为八种模板的英文/中文横版样本对照；`index.html` 为全部正式样本画廊。
- Signature 地点开关：`signature-location-off.jpg` 与 `signature-location-on.jpg` 使用生产渲染函数编码 JPEG；专项检查关闭时预期文字区域墨色像素为 0、开启时为 2353，地点区域字形高度 43px；日期区域字形高度 54px。此专项验证渲染器输出，不代替产品完整 EXIF 导出验收，相关产品/地理 E2E 另有记录。
- VIS-05：`retro-en-landscape-normal-after.jpg` 显示输入 `June 18, 2026` 被 Retro 点阵呈现为 `18 2026`，月份未显示；本轮仅记录，未修复。
- 画廊与 JPEG 尚待人工视觉确认。此目录不代表已部署或 CR-005 VERIFIED。
