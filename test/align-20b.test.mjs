// validate_dsl style probing and error hints keyed by the server's error codes. No network access.
import { test } from "node:test";
import assert from "node:assert/strict";
import { BridgeClient, DEFAULT_API_URL, errorResult } from "../dist/client.js";

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

/** A fake server: tools/list advertises validate_dsl with or without `style`; tools/call echoes the arguments. */
function server({ list = "style", listStatus = 200 } = {}) {
  const calls = [];
  const fetchImpl = async (_url, init) => {
    const req = JSON.parse(init.body);
    calls.push(req);
    if (req.method === "tools/list") {
      if (list === "throw") throw new Error("offline");
      const properties = list === "style" ? { dsl: {}, style: {} } : { dsl: {} };
      return json({ jsonrpc: "2.0", id: req.id, result: { tools: [{ name: "validate_dsl", inputSchema: { properties } }] } }, listStatus);
    }
    const data = { valid: true, warnings: [], received: req.params.arguments };
    return json({ jsonrpc: "2.0", id: req.id, result: { content: [{ type: "text", text: "x" }], structuredContent: data } });
  };
  return { calls, client: new BridgeClient({ apiUrl: DEFAULT_API_URL, outputDir: "/tmp" }, fetchImpl) };
}

const callsOf = (calls) => calls.filter((c) => c.method === "tools/call");

test("validate: style is forwarded when the server supports it", async () => {
  const { client, calls } = server();
  const r = await client.validate({ dsl: "flowchart", style: true });
  assert.deepEqual(r.structuredContent.received, { dsl: "flowchart", style: true });
  assert.deepEqual(r.structuredContent.warnings, []);
  assert.deepEqual(calls.map((c) => c.method), ["tools/list", "tools/call"]);
});

test("validate: style is dropped and a warning added when the server does not support it", async () => {
  const { client } = server({ list: "nostyle" });
  const r = await client.validate({ dsl: "flowchart", style: true });
  assert.deepEqual(r.structuredContent.received, { dsl: "flowchart" });
  assert.equal(r.structuredContent.warnings[0].code, "STYLE_UNSUPPORTED_BY_SERVER");
});

test("validate: a failed probe (error, HTTP error) counts as not supported and does not break the call", async () => {
  for (const opts of [{ list: "throw" }, { list: "style", listStatus: 500 }]) {
    const { client } = server(opts);
    const r = await client.validate({ dsl: "flowchart", style: true });
    assert.deepEqual(r.structuredContent.received, { dsl: "flowchart" });
    assert.equal(r.structuredContent.warnings[0].code, "STYLE_UNSUPPORTED_BY_SERVER");
  }
});

test("validate: the server is probed only once, and not at all without style", async () => {
  const { client, calls } = server();
  await client.validate({ dsl: "a", style: true });
  await client.validate({ dsl: "b", style: false });
  await client.validate({ dsl: "c", style: true });
  assert.equal(calls.filter((c) => c.method === "tools/list").length, 1);
  const plain = server();
  await plain.client.validate({ dsl: "a" });
  assert.deepEqual(plain.calls.map((c) => c.method), ["tools/call"]);
  const failed = server({ list: "throw" });
  await failed.client.validate({ dsl: "a", style: true });
  await failed.client.validate({ dsl: "a", style: true });
  assert.equal(failed.calls.filter((c) => c.method === "tools/list").length, 1);
  assert.equal(callsOf(failed.calls).length, 2);
});

test("validate: style:false on an old server adds no warning", async () => {
  const { client } = server({ list: "nostyle" });
  const r = await client.validate({ dsl: "flowchart", style: false });
  assert.deepEqual(r.structuredContent.warnings, []);
  assert.deepEqual(r.structuredContent.received, { dsl: "flowchart" });
});

const fail = (status, body, headers) =>
  new BridgeClient({ apiUrl: DEFAULT_API_URL, outputDir: "/tmp" }, async () => json(body, status, headers)).forward("x", {}).catch((e) => e);

// code, HTTP status (animark-web src/server/mcp/quota.ts), pattern the hint must match
const CODES = [
  ["anonymous_ip_limit", 429, /set ANIMARK_API_KEY.*settings\/tokens.*Retry-After: 7s/s],
  ["invalid_api_key", 401, /do not retry.*API Token.*settings\/tokens/s],
  ["plan_quota_exhausted", 429, /upgrade at https:\/\/www\.animark\.org\/pricing.*Retry-After: 7s/s],
  ["abuse_limit", 429, /slow down.*Retry-After: 7s/s],
  ["quota_unavailable", 503, /temporarily unavailable.*Retry-After: 7s/s],
  ["account_suspended", 403, /suspended.*do not retry/s],
];

for (const [code, status, pattern] of CODES) {
  test(`error code ${code} (HTTP ${status}) gets its own hint and keeps the server message`, async () => {
    const e = await fail(status, { code, message: `server says ${code}` }, { "retry-after": "7" });
    assert.equal(e.code, code);
    assert.ok(e.message.startsWith(`server says ${code}`), e.message);
    assert.match(e.message, pattern);
  });
}

test("a body code wins over the HTTP status; without a code the status decides", async () => {
  const byCode = await fail(429, { code: "abuse_limit", message: "m" });
  assert.match(byCode.message, /slow down/);
  assert.doesNotMatch(byCode.message, /rate limited/);
  const byStatus = await fail(429, {}, { "retry-after": "12" });
  assert.equal(byStatus.code, "HTTP_429");
  assert.match(byStatus.message, /rate limited.*Retry-After: 12s/s);
  assert.match((await fail(503, {})).message, /temporarily unavailable/);
});

test("Retry-After is ignored when absent or not a positive number", async () => {
  for (const value of [undefined, "0", "soon", "-3"]) {
    const e = await fail(429, { code: "plan_quota_exhausted", message: "m" }, value === undefined ? {} : { "retry-after": value });
    assert.doesNotMatch(e.message, /Retry-After/);
  }
});

test("tokens in the server message are redacted in the tool result", async () => {
  const e = await fail(401, { code: "invalid_api_key", message: "bad key amk_SECRET123abc and Bearer abc.def.ghi" });
  const text = JSON.stringify(errorResult(e));
  assert.ok(!text.includes("SECRET123abc") && !text.includes("abc.def.ghi"), text);
  assert.match(text, /amk_\*\*\*/);
  assert.equal(errorResult(e).structuredContent.error.code, "invalid_api_key");
});
