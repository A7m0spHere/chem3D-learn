import assert from "node:assert/strict";
import { once } from "node:events";
import { after, before, describe, it } from "node:test";

import { createServer, describeListenScope, resolveListenConfig, startServer } from "../src/server.js";

// 单元测试（api.test.js）只断言纯函数 resolveApiRequest，绕过了真实 HTTP 层：
// 服务器启动、request.url 解析、状态码/头部写出全部零覆盖。两个 P0 缺陷
// （npm start 不监听、畸形 URL 崩溃）正是藏在这一层。这里用 createServer()
// 起真实服务器 + fetch，补齐从 socket 到响应的端到端路径。

describe("Chem3D Learn readonly API (real HTTP)", () => {
  /** @type {import("node:http").Server} */
  let server;
  /** @type {string} */
  let baseUrl;

  before(async () => {
    server = createServer({ corsOrigin: "http://127.0.0.1:5173" });
    // port 0 让内核分配空闲端口，避免与本机其他服务冲突，也验证了 listen 真的生效。
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    assert.ok(address && typeof address === "object", "server should be listening on a TCP port");
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it("actually listens and serves /health over HTTP", async () => {
    const response = await fetch(`${baseUrl}/health`);

    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "application/json; charset=utf-8");

    const body = await response.json();
    assert.equal(body.ok, true);
    assert.equal(body.scope, "mvp-readonly-api");
  });

  it("lists structures through the real server", async () => {
    const response = await fetch(`${baseUrl}/api/molecules`);

    assert.equal(response.status, 200);
    const body = await response.json();
    assert.deepEqual(
      body.data.map((item) => item.id),
      ["ch4", "nh3", "h2o", "co2", "bf3", "nacl"],
    );
  });

  it("returns molecule details through the real server", async () => {
    const response = await fetch(`${baseUrl}/api/structures/nacl`);

    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.data.id, "nacl");
    assert.equal(body.data.category, "crystal");
  });

  it("returns 400 for a malformed percent-encoding without crashing (P0)", async () => {
    // `/%` 会让 decodeURIComponent 抛 URIError；修复前这会终止整个进程。
    const response = await fetch(`${baseUrl}/%`);

    assert.equal(response.status, 400);
    const body = await response.json();
    assert.equal(body.error.code, "MALFORMED_REQUEST_URL");
  });

  it("returns 400 for an invalid percent sequence without crashing (P0)", async () => {
    const response = await fetch(`${baseUrl}/%zz`);

    assert.equal(response.status, 400);
    const body = await response.json();
    assert.equal(body.error.code, "MALFORMED_REQUEST_URL");
  });

  it("returns 400 for a network-path request target without crashing (P0)", async () => {
    // `//` 会让 new URL(url, base) 抛 TypeError；同样属于会打崩进程的畸形输入。
    const response = await fetch(`${baseUrl}//`);

    assert.equal(response.status, 400);
    const body = await response.json();
    assert.equal(body.error.code, "MALFORMED_REQUEST_URL");
  });

  it("stays alive and keeps serving after malformed requests", async () => {
    // 连打三个畸形请求后，正常请求仍应成功 —— 证明进程没有被打崩。
    await fetch(`${baseUrl}/%`).catch(() => {});
    await fetch(`${baseUrl}//`).catch(() => {});
    await fetch(`${baseUrl}/%zz`).catch(() => {});

    const response = await fetch(`${baseUrl}/health`);
    assert.equal(response.status, 200);
  });

  it("sends the configured CORS headers on API responses", async () => {
    const response = await fetch(`${baseUrl}/api/molecules`);

    assert.equal(response.headers.get("access-control-allow-origin"), "http://127.0.0.1:5173");
    assert.equal(response.headers.get("access-control-allow-methods"), "GET, OPTIONS");
    assert.equal(response.headers.get("vary"), "Origin");
  });

  it("answers CORS preflight (OPTIONS) with 204 and no body", async () => {
    const response = await fetch(`${baseUrl}/api/molecules`, { method: "OPTIONS" });

    assert.equal(response.status, 204);
    assert.equal(response.headers.get("access-control-allow-origin"), "http://127.0.0.1:5173");
    const body = await response.text();
    assert.equal(body, "");
  });

  it("rejects non-GET methods with 405 through the real server", async () => {
    const response = await fetch(`${baseUrl}/api/molecules`, { method: "POST" });

    assert.equal(response.status, 405);
    const body = await response.json();
    assert.equal(body.error.code, "METHOD_NOT_ALLOWED");
  });

  it("rejects PUT and DELETE as well (read-only boundary)", async () => {
    for (const method of ["PUT", "DELETE"]) {
      const response = await fetch(`${baseUrl}/health`, { method });

      assert.equal(response.status, 405, `${method} should be rejected`);
      const body = await response.json();
      assert.equal(body.error.code, "METHOD_NOT_ALLOWED");
    }
  });

  it("never advertises credentialed CORS access", async () => {
    // CORS 默认 `*` 只对“不含凭据的只读 API”成立（issue #15）：
    // 一旦这里出现 allow-credentials，通配来源 + 凭据就是真实漏洞组合。
    for (const request of [
      await fetch(`${baseUrl}/api/molecules`),
      await fetch(`${baseUrl}/api/molecules`, { method: "OPTIONS" })
    ]) {
      assert.equal(request.headers.get("access-control-allow-credentials"), null);
    }
  });
});

describe("listen configuration (issue #15)", () => {
  it("defaults to loopback on port 4000 when the environment is empty", () => {
    assert.deepEqual(resolveListenConfig({}), { port: 4000, host: "127.0.0.1" });
  });

  it("reads PORT and HOST from the environment", () => {
    assert.deepEqual(resolveListenConfig({ PORT: "5000", HOST: "0.0.0.0" }), {
      port: 5000,
      host: "0.0.0.0"
    });
  });

  it("falls back on an invalid PORT but never to a wildcard host", () => {
    assert.deepEqual(resolveListenConfig({ PORT: "not-a-number", HOST: "   " }), {
      port: 4000,
      host: "127.0.0.1"
    });
  });

  it("describes loopback as local-only and wildcard as network-wide", () => {
    assert.match(describeListenScope("127.0.0.1"), /仅本机可访问/);
    assert.match(describeListenScope("localhost"), /仅本机可访问/);
    assert.match(describeListenScope("0.0.0.0"), /所有网络接口均可访问/);
    assert.match(describeListenScope("::"), /所有网络接口均可访问/);
    assert.match(describeListenScope("192.168.1.10"), /192\.168\.1\.10/);
  });
});

describe("default listen host (issue #15)", () => {
  /** @type {ReturnType<typeof startServer>} */
  let started;
  /** @type {string[]} */
  let logs;
  /** @type {string} */
  let baseUrl;

  before(async () => {
    logs = [];
    started = startServer({ port: 0, log: (...parts) => logs.push(parts.join(" ")) });
    await once(started.server, "listening");
    const address = /** @type {import("node:net").AddressInfo} */ (started.server.address());
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  after(async () => {
    await new Promise((resolve) => started.server.close(resolve));
  });

  it("binds the loopback interface by default, never 0.0.0.0 or ::", () => {
    const address = /** @type {import("node:net").AddressInfo} */ (started.server.address());

    assert.equal(address.address, "127.0.0.1");
    assert.equal(started.host, "127.0.0.1");
  });

  it("serves read-only traffic on the default binding", async () => {
    const response = await fetch(`${baseUrl}/health`);

    assert.equal(response.status, 200);
  });

  it("startup log names the real host, port, access level and CORS policy", () => {
    const address = /** @type {import("node:net").AddressInfo} */ (started.server.address());
    const text = logs.join("\n");

    // 日志里必须是真实生效的端口，而不是配置值（测试里配置值是 0）。
    assert.match(text, new RegExp(`127\\.0\\.0\\.1:${address.port}`));
    assert.doesNotMatch(text, /127\.0\.0\.1:0\b/);
    assert.match(text, /仅本机可访问/);
    assert.match(text, /CORS_ORIGIN=\*/);
    assert.match(text, /不得复用该默认值/);
  });
});

describe("explicit public listen (issue #15)", () => {
  /** @type {ReturnType<typeof startServer>} */
  let started;
  /** @type {string} */
  let baseUrl;

  before(async () => {
    started = startServer({ port: 0, host: "0.0.0.0", log: () => {} });
    await once(started.server, "listening");
    // `started.port` 是配置值（0）；请求必须走真实分配的端口。
    const address = /** @type {import("node:net").AddressInfo} */ (started.server.address());
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  after(async () => {
    await new Promise((resolve) => started.server.close(resolve));
  });

  it("binds all interfaces only when HOST is explicitly set", () => {
    const address = /** @type {import("node:net").AddressInfo} */ (started.server.address());

    assert.equal(address.address, "0.0.0.0");
    assert.match(started.scope, /所有网络接口均可访问/);
  });

  it("still serves the read-only API and reports the wider scope", async () => {
    // 绑定 0.0.0.0 后回环地址同样可达：公开部署路径与本地路径行为一致。
    const response = await fetch(`${baseUrl}/health`);

    assert.equal(response.status, 200);
  });
});
