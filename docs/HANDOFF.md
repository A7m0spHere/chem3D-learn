# HANDOFF.md

## 当前任务

- **任务**：GH-15，2026-10-31，Claude Code；修复 GitHub issue #15「[Security][P2] 显式限制教学 API 的监听地址与跨域访问策略」。
- **同步**：开工前 `git fetch origin`，本地 `main` 与 `origin/main` 一致（`2d3af8e`），工作区干净。
- **前序开发**：2026-10-23 T-045 Sites 同步发布；2026-10-07 three chunk 隔离 / 体积守卫（`6d1a591`）等，细节见 Git 历史与 DECISIONS。

## 改动内容

- **`backend/src/server.js`**（核心改动）：
  - 新增常量 `DEFAULT_HOST = "127.0.0.1"` 与 `LOOPBACK_HOSTS`；监听默认值从「Node 通配所有接口」改为显式回环（issue #15 主诉求）。
  - 新增导出 `resolveListenConfig(env)`：从 `PORT` / `HOST` 解析监听配置，非法 PORT 回退 4000，空 `HOST` 一律回退回环、绝不静默回退通配。
  - 新增导出 `describeListenScope(host)`：把监听地址翻译成一句话访问级别（仅本机 / 所有网络接口 / 指定地址）。
  - 新增导出 `startServer(options)`：创建服务器并按解析结果 `listen(port, host)`；监听失败的友好报错 + `process.exitCode = 1` 行为保持 T-003 语义；启动日志输出真实 host、真实生效端口（取 `server.address()`，显式 `port: 0` 时不回显 0）、访问级别与 CORS 策略。入口块与测试共用此函数，默认绑定行为可被测试断言。
  - `handleRequest` 的 CORS 默认 `*` 保留，但补充注释明确「只对只读 GET/OPTIONS、不含凭据成立，带凭据接口不得复用」。
- **`backend/test/server.integration.test.js`**：新增 11 个用例——`resolveListenConfig` 3 个（默认 / 读环境 / 非法回退）、`describeListenScope` 1 个、默认监听真实绑定 3 个（绑定 `127.0.0.1` 而非 `0.0.0.0`/`::`、回环可服务、启动日志含真实 host:port 与级别）、显式 `HOST=0.0.0.0` 真实绑定 2 个、只读方法边界（PUT/DELETE → 405）1 个、响应不携带 `Access-Control-Allow-Credentials` 1 个。原有预检 OPTIONS 204、POST 405 用例保留。
- **`backend/README.md`**：新增「监听地址与跨域策略」章节——启动日志示例、三个环境变量表（含 `HOST`）、bash + PowerShell 部署示例、CORS 默认 `*` 的适用边界。
- **`AGENTS.md`**：backend 命令注释改为 `default 127.0.0.1:4000 (local-only; set HOST for LAN/public)`；环境变量表新增 `HOST` 行并给 `CORS_ORIGIN` 标注适用边界（D-056）。
- **治理文档**：`PROJECT_STATUS.md`（头部日期、backend 测试基线 33/33、后端现状句）、`TASKS.md`（进行中收口行 + 已完成索引新增 GH-15 行）、`DECISIONS.md`（新增 D-056）。

## 验证

- **通过**：backend `npm test` **33 / 33**（原 22 + 新增 11），Windows 本机 Node 24。
- **通过**：Windows 冒烟——默认启动监听 `http://127.0.0.1:4000`、日志输出「仅本机可访问」；本机 LAN IP 请求连接被拒（预期）；`HOST=0.0.0.0` 后回环 `/health` 200 且日志输出「所有网络接口均可访问」。
- **修复过程**：新增用例首次运行暴露两点——测试误用配置端口 0 请求（应取 `server.address().port`），以及 `startServer` 日志回显配置端口而非真实端口；两者均已修复并由「日志含真实端口」用例锁定。
- **不适用**：frontend build / lint / logic / 视觉回归——本次未改任何前端代码，按 D-052 无需手动 verify；frontend 本地联调行为不变（后端仍是可选组件，前端当前不调用）。

## 下一步

- T-044 四个余项仍待领取：registry 表格化、ChemCanvas wrapper、11 条路由基线、tsconfig 强化。
- video 采集管线修复及素材重采 → rc.2 → T-031 真实反馈重启。
- three 隔离后的受限设备首次加载时间（CH₄，目标 ≤4 秒）尚未复测。
