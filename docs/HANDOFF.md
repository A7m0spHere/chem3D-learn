# HANDOFF.md

## 最近任务

2026-11-03：治理文档只读审计后精简 `AGENTS.md`，保留化学、架构、安全、平台与交付边界；补充决策索引和 D-057，明确状态、任务、路线、交接和临时计划的职责，并修正过期引用。未修改产品代码、化学结论、构建配置或截图资源。

## 验证

纯文档任务，按项目规则不运行前端构建；仓库未提供独立文档校验命令，已检查 35 份已跟踪 Markdown 的 55 个本地 Markdown / HTML 目标（无缺失），`git diff --check` 通过。未验证外链和标题锚点。此前 GH-15 的后端验证及设计记录见 [决策记录](DECISIONS.md) D-056 和 Git 历史；历史部署见 [项目状态](PROJECT_STATUS.md) 与 [任务索引](TASKS.md)。

## 接续

当前待办和验收以 [TASKS.md](TASKS.md) 为准；现状与风险见 [PROJECT_STATUS.md](PROJECT_STATUS.md)。`docs/ui-refactor/`、`docs/archive/`、`docs/gemini-ui-draft.md` 和本机 `ui-review-20260830/` 暂保留；历史资产处置、决策大规模拆分和 Claude 专属审批规则的调整需另行审查。
