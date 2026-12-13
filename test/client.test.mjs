// Unit tests with an injected fetch: no network access.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, readdir, symlink } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { BridgeClient, DEFAULT_API_URL, loadConfig, resolveOutputPath } from "../dist/client.js";

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function clientWith(handler, extra = {}) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    return handler(url, init, calls.length);
  };
  return { calls, client: new BridgeClient({ apiUrl: DEFAULT_API_URL, outputDir: os.tmpdir(), ...extra }, fetchImpl) };
}

const rpc = (data) => (_url, init) => {
  const { id } = JSON.parse(init.body);
  return json({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text: "x" }], structuredContent: data } });
};

test("config: defaults, legacy names, https only", () => {
  assert.equal(loadConfig({}, "/w").apiUrl, DEFAULT_API_URL);
  const legacy = loadConfig({ ANIMARK_API_BASE_URL: "https://a.example.test/", ANIMARK_API_TOKEN: "t" }, "/w");
  assert.equal(legacy.apiUrl, "https://a.example.test/api/mcp");
  assert.equal(legacy.apiKey, "t");
  assert.equal(loadConfig({ ANIMARK_API_KEY: "" }, "/w").apiKey, undefined);
  assert.throws(() => loadConfig({ ANIMARK_API_URL: "http://a.example.test" }, "/w"), /https/);
  assert.throws(() => loadConfig({ ANIMARK_API_URL: "https://u:p@a.example.test" }, "/w"), /credentials/);
});

test("forward sends JSON-RPC to the endpoint and refuses redirects", async () => {
  const { client, calls } = clientWith(rpc({ valid: true }), { apiKey: "k" });
  const result = await client.forward("validate_dsl", { dsl: "flowchart" });
  assert.deepEqual(result.structuredContent, { valid: true });
  assert.equal(calls[0].url, DEFAULT_API_URL);
  assert.equal(calls[0].init.redirect, "error");
  assert.equal(calls[0].init.headers.Authorization, "Bearer k");
  assert.deepEqual(JSON.parse(calls[0].init.body).params, { name: "validate_dsl", arguments: { dsl: "flowchart" } });
});

test("forward accepts an event stream response", async () => {
  const { client } = clientWith((_u, init) => {
    const { id } = JSON.parse(init.body);
    const body = `event: message\ndata: ${JSON.stringify({ jsonrpc: "2.0", id, result: { content: [] } })}\n\n`;
    return new Response(body, { headers: { "content-type": "text/event-stream" } });
  });
  assert.deepEqual((await client.forward("list_diagram_types", {})).content, []);
});

test("missing endpoint gives a readable error", async () => {
  const { client } = clientWith(() => new Response("<html>", { status: 404 }));
  await assert.rejects(client.forward("validate_dsl", {}), /HTTP 404.*not available/);
});

test("cloud tools need a key and send nothing without one", async () => {
  const { client, calls } = clientWith(() => json({}));
  await assert.rejects(client.listWorkspaces(), /ANIMARK_API_KEY/);
  assert.equal(calls.length, 0);
});

test("sync uses /sync and reports invalid DSL", async () => {
  const { client, calls } = clientWith(() => json({ code: "INVALID_DSL", message: "bad", errors: [{ line: 2 }] }, 422), { apiKey: "k" });
  const result = await client.syncToCloud({ title: "t", dsl: "flowchart" });
  assert.equal(calls[0].url, DEFAULT_API_URL + "/sync");
  assert.deepEqual(result.structuredContent, { synced: false, valid: false, errors: [{ line: 2 }] });
});

test("render writes the SVG locally and does not send outputPath", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "animark-"));
  const { client, calls } = clientWith(rpc({ valid: true, svg: "<svg></svg>" }), { outputDir: dir });
  const result = await client.render({ dsl: "flowchart", outputPath: "docs/a.svg" });
  assert.equal(await readFile(path.join(dir, "docs/a.svg"), "utf8"), "<svg></svg>");
  assert.equal(result.structuredContent.savedPath, path.join(dir, "docs/a.svg"));
  assert.ok(!calls[0].init.body.includes("outputPath"));
});

test("outputPath cannot escape the root", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "animark-"));
  const outside = await mkdtemp(path.join(os.tmpdir(), "animark-outside-"));
  await mkdir(path.join(dir, "ok"));
  await symlink(outside, path.join(dir, "linked"));
  await symlink(path.join(outside, "victim.svg"), path.join(dir, "ok", "file.svg"));
  for (const bad of ["../a.svg", "a.txt", path.join(outside, "a.svg"), "linked/a.svg", "linked/new/a.svg", "ok/file.svg"]) {
    await assert.rejects(resolveOutputPath(bad, dir), { code: "INVALID_OUTPUT_PATH" }, bad);
  }
  assert.deepEqual(await readdir(outside), []);
});
