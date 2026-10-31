import http from "node:http";
import { URL, pathToFileURL } from "node:url";

import { findMoleculeById, getMoleculeSummaries, listSupportedIds } from "./molecules.js";

const DEFAULT_PORT = 4000;
// 默认只监听回环地址（issue #15）：本地练习 / 课堂演示不该在未经配置的情况下
// 暴露到 LAN 或公网。需要公开部署时必须显式传 `host` 选项或设置 `HOST` 环境变量。
const DEFAULT_HOST = "127.0.0.1";
// 语义上等价于“仅本机”的监听地址；`localhost` 依赖 DNS 解析，同样按回环对待。
const LOOPBACK_HOSTS = new Set(["127.0.0.1", "::1", "localhost"]);

/**
 * @param {unknown} payload
 * @param {number} statusCode
 * @param {http.ServerResponse} response
 */
function sendJson(response, statusCode, payload) {
  const body = JSON.stringify(payload);

  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Connection": "close"
  });
  response.end(body);
}

/**
 * @param {http.ServerResponse} response
 * @param {string} corsOrigin
 */
function setCorsHeaders(response, corsOrigin) {
  response.setHeader("Access-Control-Allow-Origin", corsOrigin);
  response.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type");
  response.setHeader("Vary", "Origin");
}

/**
 * 把原始 `request.url` 解析成用于路由的 pathname。
 *
 * `request.url` 完全由客户端控制，Node 的 HTTP 解析器不会替我们校验它：
 * - `/%`、`/%zz` 会让 `decodeURIComponent` 抛 `URIError`
 * - `//`、`///` 会让 `new URL` 抛 `TypeError`
 *
 * 这两类异常都必须在这里收敛成一个可返回的结果。否则它们会冒泡成未捕获异常，
 * 直接终止整个 Node 进程 —— 任何人一条请求就能打掉课堂后端。
 *
 * @param {string} requestUrl
 * @returns {{ pathname: string; malformed?: false } | { pathname?: undefined; malformed: true }}
 */
export function parseRequestPathname(requestUrl) {
  try {
    const url = new URL(requestUrl, "http://localhost");
    // 解码后去掉结尾斜杠，让 `/health/` 与 `/health` 命中同一路由。
    const pathname = decodeURIComponent(url.pathname).replace(/\/+$/, "") || "/";
    return { pathname };
  } catch {
    return { malformed: true };
  }
}

/**
 * @param {{ method?: string; pathname: string }} request
 * @returns {{ statusCode: number; payload?: unknown; empty?: boolean }}
 */
export function resolveApiRequest({ method = "GET", pathname }) {
  if (method === "OPTIONS") {
    return { statusCode: 204, empty: true };
  }

  if (method !== "GET") {
    return {
      statusCode: 405,
      payload: {
        error: {
          code: "METHOD_NOT_ALLOWED",
          message: "当前 API 只支持 GET 请求。"
        }
      }
    };
  }

  if (pathname === "/health") {
    return {
      statusCode: 200,
      payload: {
        ok: true,
        service: "chem3d-learn-backend",
        scope: "mvp-readonly-api"
      }
    };
  }

  if (pathname === "/api/molecules" || pathname === "/api/structures") {
    return {
      statusCode: 200,
      payload: {
        data: getMoleculeSummaries()
      }
    };
  }

  const moleculeMatch = pathname.match(/^\/api\/(?:molecules|structures)\/([a-z0-9-]+)$/i);
  if (moleculeMatch) {
    const molecule = findMoleculeById(moleculeMatch[1]);

    if (!molecule) {
      return {
        statusCode: 404,
        payload: {
          error: {
            code: "MOLECULE_NOT_FOUND",
            message: "未找到对应的结构教学数据。",
            supportedIds: listSupportedIds()
          }
        }
      };
    }

    return {
      statusCode: 200,
      payload: {
        data: molecule
      }
    };
  }

  return {
    statusCode: 404,
    payload: {
      error: {
        code: "ROUTE_NOT_FOUND",
        message: "未找到 API 路由。"
      }
    }
  };
}

/**
 * @param {http.IncomingMessage} request
 * @param {http.ServerResponse} response
 * @param {{ corsOrigin?: string }} [options]
 */
export function handleRequest(request, response, options = {}) {
  // 默认 `*` 只对“只读 GET/OPTIONS、不含凭据”的教学 API 成立：没有 cookie / 登录态
  // 可被跨站读取，放开来源不泄露数据（issue #15）。未来一旦出现带凭据的接口，
  // 必须改为按来源配置，不得复用这个默认值。
  const corsOrigin = options.corsOrigin ?? process.env.CORS_ORIGIN ?? "*";
  setCorsHeaders(response, corsOrigin);

  const parsed = parseRequestPathname(request.url ?? "/");

  if (parsed.malformed) {
    sendJson(response, 400, {
      error: {
        code: "MALFORMED_REQUEST_URL",
        message: "请求地址格式无效。"
      }
    });
    return;
  }

  const result = resolveApiRequest({ method: request.method, pathname: parsed.pathname });

  if (result.empty) {
    response.writeHead(result.statusCode);
    response.end();
    return;
  }

  sendJson(response, result.statusCode, result.payload);
}

/**
 * @param {{ corsOrigin?: string }} [options]
 */
export function createServer(options = {}) {
  return http.createServer((request, response) => handleRequest(request, response, options));
}

/**
 * @typedef {{ PORT?: string; HOST?: string; CORS_ORIGIN?: string }} ListenEnv
 */

/**
 * 从环境变量解析监听端口与地址。
 *
 * `PORT` 非法（缺失 / 非数字 / ≤0）时回退默认端口；`HOST` 为空时**不**回退到
 * 通配地址，而是绑定回环地址——这是刻意的安全默认值：暴露到网络必须是显式选择。
 *
 * @param {ListenEnv} [env]
 * @returns {{ port: number; host: string }}
 */
export function resolveListenConfig(env = process.env) {
  const parsedPort = Number.parseInt(env.PORT ?? "", 10);
  return {
    port: Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : DEFAULT_PORT,
    host: env.HOST?.trim() || DEFAULT_HOST
  };
}

/**
 * 用一句话描述监听地址的访问级别，供启动日志输出真实暴露面。
 *
 * @param {string} host
 */
export function describeListenScope(host) {
  if (LOOPBACK_HOSTS.has(host)) {
    return "仅本机可访问（需要 LAN / 公网访问时请显式设置 HOST）";
  }
  if (host === "" || host === "0.0.0.0" || host === "::") {
    return "所有网络接口均可访问（显式 HOST 配置）";
  }
  return `仅监听地址 ${host} 可访问（显式 HOST 配置）`;
}

/**
 * 解析启动配置、创建服务器并开始监听。入口块与测试共用同一份逻辑，
 * 保证“默认绑定哪个地址”可以被 HTTP 层测试真实断言，而不是只靠人工检查。
 *
 * @param {{
 *   port?: number;
 *   host?: string;
 *   corsOrigin?: string;
 *   env?: ListenEnv;
 *   log?: (...args: unknown[]) => void;
 * }} [options]
 * @returns {{ server: http.Server; port: number; host: string; corsOrigin: string; scope: string }}
 */
export function startServer(options = {}) {
  const env = options.env ?? process.env;
  const envConfig = resolveListenConfig(env);
  const port = options.port ?? envConfig.port;
  const host = options.host ?? envConfig.host;
  const corsOrigin = options.corsOrigin ?? env.CORS_ORIGIN ?? "*";
  const scope = describeListenScope(host);
  const log = options.log ?? console.log;
  const server = createServer({ corsOrigin });

  // 监听失败（如端口被占用）应给出明确信息并以非零码退出，而不是抛未捕获异常。
  server.on("error", (error) => {
    console.error(`Chem3D Learn backend failed to start on ${host}:${port}:`, error.message);
    process.exitCode = 1;
  });

  server.listen(port, host, () => {
    // 日志必须输出真实生效的端口：显式传 `port: 0`（内核分配空闲端口）时，
    // 回显配置值 0 会误导使用者；以 `server.address()` 为准。
    const bound = server.address();
    const boundPort = bound && typeof bound === "object" ? bound.port : port;
    log(`Chem3D Learn backend listening on http://${host}:${boundPort}`);
    log(`监听范围：${scope}`);
    log(
      `跨域策略：CORS_ORIGIN=${corsOrigin}（只读 GET/OPTIONS API，不含凭据；未来带凭据的接口不得复用该默认值）`
    );
  });

  return { server, port, host, corsOrigin, scope };
}

// 只在被直接执行时监听端口；被 import（测试）时不启动服务。
// 不要写成 `file://${process.argv[1]}`：Windows 的 argv[1] 是 `D:\...\server.js`，
// 拼出的 `file://D:\...` 与 `import.meta.url` 的 `file:///D:/...` 永不相等，
// 于是 `npm start` 不会监听任何端口。路径含空格或中文时同样失配（需要 URL 编码）。
// `pathToFileURL` 负责盘符、分隔符和百分号编码，是唯一可靠的比较方式。
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startServer();
}
