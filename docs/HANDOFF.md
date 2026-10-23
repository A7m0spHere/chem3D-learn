# HANDOFF.md

## 当前任务

- **任务**：T-045，2026-10-23，Codex；按维护者要求将既有 Sites 站点对齐上游并重新发布。
- **上游**：开工及上传前均执行 `git fetch origin`；本地 `main` 与 `origin/main` 一致，工作区干净，发布源码为 `7d2e3647d2f54ee03053c05ea00b366dd58810af`。本次没有修改前端业务代码。
- **前序开发**：2026-10-07 three chunk 隔离 / 体积守卫（`6d1a591`）、notesZh 模型边界（`5139ff8`）、文档收口（`6d5e69b`）；细节见 Git 历史、PROJECT_STATUS 与 DECISIONS D-054 / D-055。

## 发布结果

- **网址**：<https://chem3d-learn.a7m0sphere.chatgpt.site>
- **project_id**：`appgprj_6a6918ccf9548191af0648679cc5d8c9`，沿用 `frontend/.openai/hosting.json`。
- **源码**：Sites 独立源码仓库 `main` 从 `f31a6e32c9ac0dfff439aacdb2e9fb7ce2ea7f05` 正常快进至上述上游提交，上传后核对远端 SHA 一致。
- **version_id**：`appgprj_6a6918ccf9548191af0648679cc5d8c9~appgver_6b1b769952c481918f75e040c3799943`。
- **deployment_id**：`appgdep_6adb79c39e008191a1fdb701ba371a4c`，平台最终返回 `succeeded`。
- **访问权限**：维持原有 `custom` 且仅所有者；正式公开体验入口仍为 GitHub Pages（D-025）。没有新增架构或产品决策。

## 发布方式与目录边界

- 既有 Sites 源码保存整个仓库，托管配置却位于 `frontend/.openai/hosting.json`。新版 `site-workflow.mjs` 在空目录打开源码时要求根目录存在 `.openai/hosting.json`，因此报 `fatal: path '.openai/hosting.json' does not exist`。
- 本次保留整个仓库的目录和 Git 历史，用临时凭据正常推送现有上游提交到 Sites 源码仓库；凭据仅经隐藏 stdin 进入进程内存，未写文件或 Git 配置。未修改仓库布局来迁就辅助脚本。
- 在 `frontend/` 执行 `npm run test:sites`，生成 `dist/client` + `dist/server/index.js`；使用插件 `package-site.mjs` 从该目录生成部署包，再调用私有保存并发布操作。
- 部署包 SHA-256：`FD5510D0C0F50AECFFD3947CCC809CADC576813A2387A49CC720E9FA1E82E7B0`；包含 Worker、静态资源及 `.openai/hosting.json`，平台成功保存并部署。
- 本次临时下载目录、认证脚本和部署包在成功发布后清理。本机原有 `frontend/dist` 保留为已验证构建产物。

## 验证

- **通过**：`npm run test:sites`，包含 TypeScript / Vite build、体积守卫和 SPA fallback **3/3**。
- **通过**：`npm run lint`；`npm run test:logic` **163/163**。
- **通过**：本地构建预览首页 HTTP 200；浏览器首页及 `/module/pyramidal-nh3` 显示正常，截图确认 NH₃ 3D 模型渲染。
- **通过**：Sites 平台部署状态 `succeeded` 并返回正式网址。
- **未执行**：登录后的线上浏览器验收、完整视觉回归。此次没有新增前端改动或更新任何截图基线。
- **不适用**：backend / video 检查，本次未改动二者。收尾只更新治理文档，不再次构建。

## 下一步

- T-044 四个余项仍待领取：registry 表格化、ChemCanvas wrapper、11 条路由基线、tsconfig 强化。
- video 采集管线修复及素材重采 → rc.2 → T-031 真实反馈重启。
- three 隔离后的受限设备首次加载时间（CH₄，目标 ≤4 秒）尚未复测；本次部署不构成性能验收。
