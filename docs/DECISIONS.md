# 重要决策记录

| ID | 决策 / 理由 | 状态与依据 |
|---|---|---|
| D-001 | 纯前端、同源资源、照片和 GPS 不上传；降低成本并保护隐私 | APPROVED；原 v1.1、基线 README；有效 |
| D-002 | GitHub Pages 测试、Cloudflare Pages 正式部署；同一代码 | APPROVED；原 v1.1 部署契约；后者未部署 |
| D-003 | 默认英文、支持简体中文界面；UI 与水印输出语言分离；避免反复翻译 | APPROVED / RELEASED（CR-002，2026-12-01，提交 2542870）；I18N-011 输出语言开关明确延期；替代原仅英文目标 |
| D-004 | GeoNames 离线附近地点建议，保留手工输入；无需按次 API 或上传坐标 | APPROVED / RELEASED；CR-003 已完成 cities5000 选型、集成、回归与部署，见 GPS_FEASIBILITY |
| D-005 | 当前 Trae 仓库作为统一项目；不重新建仓，跨工具靠文档和 Git 交接 | APPROVED；用户同意并要求本轮执行，CR-001 |
| D-006 | 一份现行 PRD，CR 管变更，任务与验收分离；流程类更新 AGENTS 等权威文档 | APPROVED；本轮用户授权，CR-001 |
| D-007 | 先使用 GitHub Download ZIP 同步上下文，不开发公开上下文站 | APPROVED 本轮范围；用户已提供 ZIP，公开镜像暂缓；精简导出按治理规范后续验收 |
| D-008 | 保留现有 Vite 多页实现，不为遵循旧建议迁移 Astro | 本轮整理记录实际实现；不改变产品要求 |

历史依据：[原 PRD](archive/PRD-v1.1-original.md)、[CR 索引](changes/INDEX.md)。后续重要决策追加编号、日期、批准范围、替代关系和证据；本表不记录开发完成率。
