# 变更请求索引

决策状态：PROPOSED / APPROVED / REJECTED / DEFERRED / SUPERSEDED。实施进度只维护在 [TASKS](../TASKS.md)。历史原件中的执行指令须服从现行 AGENTS 及此处批准边界。

| ID | 文件 | 类型 | 决策状态 | 授权边界 | 任务 |
|---|---|---|---|---|---|
| CR-001 | [AI-Workflow](CR-001-AI-Workflow.md) | PROCESS/QUALITY | APPROVED | 本轮文档治理；已合并至真实工作区 | WF-001 |
| CR-002 | [I18N](CR-002-I18N.md) | PRODUCT/TECH/QUALITY | APPROVED | 用户批准 2026-12-01；i18next+react-i18next；默认英文；?lang/URL/localStorage/手动切换 | I18N-PLAN→RELEASED |
| CR-003 | [GPS-Offline](CR-003-GPS-Offline.md) | PRODUCT/TECH/QUALITY | APPROVED | 用户确认方案；已完成 PoC、集成、回归与部署 | GPS-PLAN |
| CR-004 | [UX-Optimization](CR-004-UX-Optimization.md) | PRODUCT/QUALITY | APPROVED | 用户 2026-12-01 批准 v1.0 全范围（UX-R01–R06 / UX-001–032）；原型只作视觉与交互参考，不替换生产代码；保留既有 EXIF/HEIC/GPS/年龄/原尺寸/100 张/分组 ZIP/隐私能力 | UX-OPT |
| CR-005 | [Template-Design](CR-005-Template-Design.md) | PRODUCT/TECH/QUALITY | APPROVED | 用户 2026-12-03 批准；八模板替换三模板、旧偏好迁移、仅颜色自定义（精选色 / 任意不透明 HEX / 恢复默认）；不得新增字号/字体/边框/对齐/位置；保留全部既有能力；原型不替换生产代码 | TEMPLATE-005 |
| CR-006 | [A4-Visual](CR-006-A4-Visual.md) | PRODUCT/TECH/QUALITY | APPROVED | A4 八模板排版、配色对比度及缩略图；独立分支评审 | TEMPLATE-A4 |
| CR-007 | [Editor](CR-007-Editor.md) | PRODUCT/TECH/QUALITY | APPROVED | 编辑器输入、主动定位和导出文案 | EDITOR-007 |

| CR-008 | [Site Quality](CR-008-Site-Quality.md) | PRODUCT/TECH/QUALITY | APPROVED | A5 全站修复及测试站，未授权合并 main | SITE-A5 |

新 CR 从 CR-009 起查重分配；如实际仓库已有并行 CR，先核对并重新映射，不覆盖。原 PRD 的已批准基线不人为伪造历史 CR 编号。详细模板：[TEMPLATE](TEMPLATE.md)。
