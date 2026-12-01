# MemoryStamp — 项目上下文入口

- 唯一主仓库：[MemoryStamp-Trae](https://github.com/Dsx875438615/MemoryStamp-Trae)
- 在线测试：[GitHub Pages](https://dsx875438615.github.io/MemoryStamp-Trae/)
- 默认开发测试分支：main；当前实际工作分支见交接文件和 `git status -sb`，不假设 main 是所有最新工作。
- 本入口最初基于 2026-11-30 的 main ZIP 建立；2026-12-01 已在实际 Git 工作区合并文档治理包，并保留较新的 GPS 成果。实时同步状态见 [HANDOVER](docs/HANDOVER.md)。

## 阅读顺序

| 文档 | 何时阅读 |
|---|---|
| [AGENTS.md](AGENTS.md) | 所有开发工具先读：永久规则 |
| [PROJECT_CONTEXT](docs/PROJECT_CONTEXT.md) | 新会话、产品定位、战略讨论 |
| [HANDOVER](docs/HANDOVER.md) | 当前任务、阻塞、恢复步骤 |
| [TASKS](docs/TASKS.md) | 当前任务、实施状态与证据 |
| [PRD](docs/PRD.md) | 当前有效产品规则；按主题读章节 |
| [CR 索引](docs/changes/INDEX.md) | 批准范围、增量变更；按任务读 CR |
| [DECISIONS](docs/DECISIONS.md) | 决策原因、历史替代关系 |
| [ARCHITECTURE](docs/ARCHITECTURE.md) | 技术方案与实际模块 |
| [ROADMAP](docs/ROADMAP.md) | 产品计划、候选方向 |
| [DEPLOYMENT](docs/DEPLOYMENT.md) | 构建、部署、回滚 |
| [TEST_CASES](docs/TEST_CASES.md) | 原有验收和专项索引 |
| [FEASIBILITY](docs/FEASIBILITY.md) | 原有实测结论（历史快照） |
| [治理验收](docs/WORKFLOW_VALIDATION.md) | 本轮迁移与未验证事项 |
| [README](README.md) | 本地运行说明 |
| [CHANGELOG](CHANGELOG.md) | 已发布版本历史 |

## 给 ChatGPT / 新工具

先读取本入口并核对快照日期、分支、commit，再按主题读取权威文档。只讨论时不自动登记需求；用户确认后生成 CR。新工具写入前检查本地未提交内容。GitHub 不可读时上传 GitHub Download ZIP 或当前工具导出的文档快照；前者不含本地未推送修改。不要将任何内部文档放入 public 或 dist。
