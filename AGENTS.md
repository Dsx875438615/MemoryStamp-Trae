# MemoryStamp — AI 永久协作规则

适用于 Trae、Codex、Claude Code 等。工具是否自动读取本文件不确定，接手指令须明确要求阅读。项目唯一入口 [CONTEXT.md](CONTEXT.md)。

## 1. 接手与权限

- 先读 CONTEXT、HANDOVER、TASKS，首次接手再读 PROJECT_CONTEXT；只按任务读 PRD、CR 和相关代码。运行 `git status -sb`、`git remote -v`、`git log -1 --oneline`；ZIP 不是 Git 工作区，不能假称分支/推送可用。
- 同一工作目录同一时间只允许一个写入工具。保留未提交成果，必要时独立分支或 worktree；不得重初始化、强推、丢弃修改或未经批准购买服务、发布正式站。
- 普通实现和修复可自主执行；改变产品范围、隐私、成本或发布条件须用户批准。权限受限时记录真实阻塞，不绕过权限。

## 2. 产品和技术硬约束

- 纯前端静态构建；照片、EXIF、GPS、文件名、地点、生日不得外发。无后端、云存储、第三方追踪、在线地图/翻译 API 或付费服务。只拉取同源静态资源。
- 保持原图、日期真实性、GPS 导出剥离、批量及双平台兼容；具体要求见 [PRD](docs/PRD.md)。GPS 自动地名先专项验收，未经确认不得生产启用。
- 国际化目标：默认英文、中文辅助测试、共用业务逻辑；UI 与输出语言独立，输出默认英文，GPS 地名英文；新增用户可见文案按 [CR-002](docs/changes/CR-002-I18N.md) 双语维护。不得删除已有语言或擅改手工内容。
- 内部文档中文即可。不要将内部文档、上下文导出、真实用户照片或敏感凭证放入 public/dist 或公开仓库。

## 3. CR / PRD / 任务闭环

- 用户确认的正式变更使用 [CR 模板](docs/changes/TEMPLATE.md)；按 [索引](docs/changes/INDEX.md) 分配唯一 ID。区分决策状态和实施状态。提案不等于批准；批准 PoC 不等于批准发布。
- 实施前登记 CR、更新索引及 TASKS；按 CR 的影响文件表同步权威文档。产品要求变化必须更新 PRD；流程更新本文件，战略更新 PROJECT_CONTEXT，技术更新 ARCHITECTURE。重要决策追加 DECISIONS；计划更新 ROADMAP。无变化只复核，禁止重写所有文档。
- PRD 只有一份有效入口，历史通过 CR、Git、归档追溯；新要求明确替代旧条款。不要把实现差异悄悄改成需求。单纯 Bug 可用任务 ID，不必新建正式 CR。
- 任务每个安全检查点更新 TASKS/HANDOVER，包含真实状态、下一步、证据、基线及同步情况。验收后复核 PRD 等受影响文档；正常提交推送，经许可才合并发布。不得为了显示完成率伪造测试或 SHA。
- 详细规则与验收见 [CR-001](docs/changes/CR-001-AI-Workflow.md)。当前迁移仅部分完成，未通过项见治理验收报告。

## 4. 验收与交付

- `npm ci`、`npm run typecheck`、`npm test`、`npm run test:tz`、`npm run build`、`npm run test:e2e` 按任务实际执行；根路径、子路径、线上及实机结果分别记录。
- 已写代码=IMPLEMENTED，满足可测验收且有证据=VERIFIED，真实部署后=RELEASED；未执行和失败不可标通过。对涉及隐私的网络和导出元数据必须实际验证。
- 最终中文报告：文件变更、测试命令/结果、未测项、PRD 复核结果、下一步、实际提交和推送状态。更新 HANDOVER 时记录父提交/基线，不尝试在提交内写自身最终 SHA。
- 上下文同步优先 GitHub；不可读时上传完整 ZIP 或只读文档导出。导出应使用白名单、manifest、脱敏检查，不自动公开。现有工具命令以 README 为准。
