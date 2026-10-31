# Chem3D Learn Backend

最小只读后端，用于在前端稳定后承接 Chem3D Learn 的结构化学教学数据。当前产品仍以前端实现为准，后端只作为后续配套层，不是主产品入口。

## Scope

当前或计划中的后端只做：

- 健康检查
- 结构 / 模块摘要列表
- 单个结构 / 模块详情
- 与当前前端数据结构保持一致的数据映射

当前后端不做：

- 登录 / 用户系统
- 数据库或持久化用户状态
- 教师后台
- 大型题库
- 付费
- SMILES 动态解析
- RDKit runtime API
- Gemini API
- AI chat

## Frontend Relationship

- 前端页面和手写数据是当前产品基准。
- 后端接口应跟随前端页面和数据需求设计。
- 不要为了后端方便而改变前端教学数据语义。
- 如果后续需要数据库、权限、用户进度或题库，需要先单独规划。

## Commands

```bash
npm start
npm run dev
npm test
```

## 监听地址与跨域策略

默认只监听本机回环地址 `127.0.0.1:4000`——本地练习和课堂演示不会把服务暴露到局域网或公网。启动日志会输出真实监听地址、访问级别与 CORS 策略：

```text
Chem3D Learn backend listening on http://127.0.0.1:4000
监听范围：仅本机可访问（需要 LAN / 公网访问时请显式设置 HOST）
跨域策略：CORS_ORIGIN=*（只读 GET/OPTIONS API，不含凭据；未来带凭据的接口不得复用该默认值）
```

环境变量：

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `PORT` | `4000` | HTTP 监听端口（非法值回退默认） |
| `HOST` | `127.0.0.1` | 监听地址；公开部署必须显式设置，例如 `HOST=0.0.0.0` |
| `CORS_ORIGIN` | `*` | API 响应的 `Access-Control-Allow-Origin` |

部署示例：

```bash
# 本地联调（默认，仅本机可访问）
npm start

# 课堂局域网演示：显式放开到所有网卡
HOST=0.0.0.0 npm start
```

```powershell
# Windows PowerShell 等价写法
$env:HOST = '0.0.0.0'
npm start
```

CORS 边界：默认 `*` 只对当前这份「只读 GET/OPTIONS、不含凭据（无 cookie、无登录态）」的教学 API 成立。未来一旦出现带凭据的接口，必须改为按来源配置，不得复用该默认值；测试已锁定响应不携带 `Access-Control-Allow-Credentials`。

## Error Handling

- 畸形请求地址（如 `/%`、`/%zz` 会让 `decodeURIComponent` 抛错，`//`、`///` 会让 `new URL` 抛错）统一返回 `400 MALFORMED_REQUEST_URL`，不会终止进程。
- 非 `GET`/`OPTIONS` 方法返回 `405 METHOD_NOT_ALLOWED`。
- 监听失败（如端口被占用）会打印明确信息并以非零退出码结束，而不是抛未捕获异常。

## API

### `GET /health`

返回服务状态。

### `GET /api/molecules`

返回结构摘要列表。

### `GET /api/molecules/:id`

返回单个结构详情。核心结构 ID 包括：

- `ch4`
- `nh3`
- `h2o`
- `co2`
- `bf3`
- `nacl`

### `GET /api/structures`

`/api/molecules` 的别名。

### `GET /api/structures/:id`

`/api/molecules/:id` 的别名。
