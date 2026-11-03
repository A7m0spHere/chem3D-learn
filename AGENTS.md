# AGENTS.md

## 项目与边界

Chem3D Learn 是面向中国高中学生和教师课堂展示的前端优先结构化学 3D 学习站；以现有前端为产品形态基准，突出可交互的大幅 3D 模型、简洁中文和课堂可读性。核心教学结构包括 CH4、NH3、H2O、CO2、BF3 和简化 NaCl。它不是大型化学数据库、题库、SaaS 或 AI 聊天产品；不公开不可进入的规划占位。视觉上延续现有浅色、清晰的教育风格，具体见 [设计系统](docs/DESIGN_SYSTEM.md) 和 [UI 规范](docs/UI_SPEC.md)。

- 前端使用 Vite、React、TypeScript、Tailwind CSS、shadcn/ui、React Three Fiber 和 Drei；后端使用零运行时依赖的 `node:http`，保持简单、只读并服务前端需求。禁止引入 Next.js、Vue、Angular、Unity WebGL 或 Firebase；未经明确要求不引入大型后端框架、数据库、登录、账户、教师后台、付费、动态 SMILES、RDKit runtime、Gemini API 或 AI chat。
- `frontend/`、`backend/`、`video/` 分别维护依赖；前端使用 React 18，视频使用 React 19，不混装或互相升级，不混用 lockfile。仓库 Windows 开发基线为 Node.js >=20；前端与视频尚未通过 `engines` 强制声明该下限。
- 手写结构记录以 `frontend/src/data/manual/` 为真源，其他教学数据位于 `frontend/src/data/`；前端目前不调用后端，后端仍有独立数据副本，接线前先设计同步方案，见 [数据同步契约](docs/BACKEND_DATA_SYNC.md)。`learningModules.ts` 是模块目录及路由语义的真源；`ModuleDetailPage.tsx` 的 viewer、toolbar、panel 分发须保持一致。3D viewer 按需加载，首页不得提前加载重型 3D chunk。
- 修改手写 JSON 时检查加载、目录与路由映射及 `MoleculeRecord` 类型。保护 `ch4`、`nh3`、`h2o`、`co2`、`bf3`、`nacl` 手写记录；不确定的化学事实标记 `TODO-CHEM-VERIFY`，不得编造。核验依据、结论和实现的对应关系见 [化学核验](docs/CHEMISTRY_VERIFICATION.md) 和 [数据规范](docs/MOLECULE_DATA_SCHEMA.md)。
- 后端默认监听 `127.0.0.1:4000`；LAN/公网需显式设置 `HOST`。默认 `CORS_ORIGIN=*` 仅适用于只读、无凭据的 API；细节见 [backend/README.md](backend/README.md) 和 D-056。

## 文档与交接

开发前阅读 [当前状态](docs/PROJECT_STATUS.md)、[任务清单](docs/TASKS.md)、[最近交接](docs/HANDOFF.md)；按任务需要查阅 [产品定位](docs/PROJECT_BRIEF.md)、[设计系统](docs/DESIGN_SYSTEM.md)、[UI 规范](docs/UI_SPEC.md)、[数据规范](docs/MOLECULE_DATA_SCHEMA.md) 和 [质量检查](docs/QA_CHECKLIST.md)。

- `PROJECT_STATUS.md` 是产品现状、风险与最近验证快照；`TASKS.md` 是任务状态、优先级与验收标准的权威位置；[ROADMAP.md](docs/ROADMAP.md) 记录较长期方向及历史规划，不维护实时任务状态。
- [DECISIONS.md](docs/DECISIONS.md) 追加重要决策及理由，先看索引中的取代关系，再看相关原文；历史记录不自动构成现行约束。`HANDOFF.md` 每次任务后重写，记录最近改动、验证及接续信息，不作为长期事实或历史证据的唯一位置。
- [PLANS.md](PLANS.md) 是单个多步任务的临时计划，完成后恢复模板；不代替任务清单。任务完成时按实际变化更新状态和任务清单，有重要新决策才追加记录，并重写交接。
- `CLAUDE.md` 首行通过 `@AGENTS.md` 导入共享规则，仅补充 Claude Code 专属内容。Gemini 仅作 UI 草拟参考；有实际草稿时保存在 [gemini-ui-draft.md](docs/gemini-ui-draft.md)，现有前端和本项目架构优先。

## 开发与验证

- 限定任务范围，不做无关重构或无故引入大型依赖。前端使用 strict TypeScript、typed props、`@/` 导入与现有命名惯例；3D 组件放 `frontend/src/components/three/`，几何纯计算优先放 `*Geometry.ts`。保留 class 形式的 `ViewerErrorBoundary`。样式使用 Tailwind 和设计 token，不在 `className` 硬编码色值；以 lint 为风格依据，不擅改 ESLint 或添加格式化工具。
- 前端代码改动在 `frontend/` 运行 `npm run build`、`npm run lint` 和适用测试：`npm run test:logic`、`npm run test:production`、`npm run test:visual`、`npm run test:pages` 或 `npm run test:sites`。前端没有 `npm test`；`npm run check` 包含完整视觉测试。后端改动在 `backend/` 运行 `npm test`；视频任务在 `video/` 按需运行 `npm run lint` / `npm run render`。纯文档任务不构建，除非用户明确要求；检查文档引用与改动即可。
- 不随意更新截图基线：Linux CI 的 `verify` 是现行回归入口，确需变更时使用 `rebuild` 并逐张人工审核；Darwin 基线保留待独立处理。在 Windows 本机运行 Playwright 必须加 `--ignore-snapshots`，系统 Chrome 通道可通过进程变量 `PLAYWRIGHT_CHANNEL=chrome` 设置；不要在 Windows 更新任何平台快照。完整流程见 [QA 检查表](docs/QA_CHECKLIST.md) 和 D-053。
- 测试后检查 `git status --short`，不要提交意外快照、lockfile、缓存或测试产物。维护者学习 React、TypeScript 和 3D 开发；非琐碎改动的回复应简述改了什么、为什么及有助维护的关键概念，并说明验证和遗留事项。

## Windows 与交付

- 项目使用原生 Windows，不默认切换 WSL。面向维护者的命令使用 PowerShell 并注明目录；路径加引号，文件操作优先 `-LiteralPath`，一次操作不跨 shell。使用进程级环境变量；不擅自更改全局 npm 配置、PowerShell 执行策略或永久环境变量。`npm.ps1` 受阻时使用 `npm.cmd` 并说明。
- 前端和视频分别安装依赖；如 npm 默认缓存遇到权限问题，单次命令使用 `npm install --cache 'D:\chem3D-learn\.tmp-npm-cache'`，不要提交该临时缓存。保持既有换行，不做全仓格式化或换行归一化；不要擅自升级系统工具。`.claude/settings.local.json` 属于本机权限配置，不作为交付文件。
- 每次开发前 `git fetch origin`，确认当前分支、上游和工作区；上游领先且可快进时 `git pull --ff-only`。分歧、冲突或未提交改动妨碍安全同步时停止报告，不自动 stash、reset 或覆盖。
- 验证后审阅 diff，仅暂存本任务文件并提交；push 前再次 fetch，上游有更新时仅在干净工作区安全 rebase，冲突即停。按 D-052 直接 push `main`，不新开普通 PR；禁止 force push。重要前端渲染、布局或标签改动 push 后手动运行 `gh workflow run visual-regression.yml --ref main -f mode=verify` 并确认结果；需重建基线时仍使用评审 PR。
- `deploy-pages.yml` 在匹配前端或工作流路径的 main push 及手动触发时运行质量门禁、Pages 产物测试和部署；视觉回归另由 PR 或手动触发。静态托管须处理 SPA history fallback；具体以工作流为准。
