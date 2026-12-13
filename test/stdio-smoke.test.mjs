// Starts the real binary and speaks JSON-RPC over stdio. initialize and the list calls need no network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const bin = fileURLToPath(new URL("../bin/animark-mcp.js", import.meta.url));
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

test("initialize, tools/list and prompts/list", { timeout: 20_000 }, async () => {
  const child = spawn(process.execPath, [bin], { env: { PATH: process.env.PATH, ANIMARK_API_URL: "https://unused.invalid/api/mcp" } });
  const pending = new Map();
  createInterface({ input: child.stdout }).on("line", (line) => {
    const message = JSON.parse(line); // anything but JSON-RPC on stdout fails the test
    pending.get(message.id)?.(message);
  });
  const send = (message) => child.stdin.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + "\n");
  const request = (id, method, params = {}) =>
    new Promise((resolve) => {
      pending.set(id, resolve);
      send({ id, method, params });
    });

  try {
    const init = await request(1, "initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "smoke", version: "0" } });
    assert.deepEqual(init.result.serverInfo, { name: "animark", version: pkg.version });
    send({ method: "notifications/initialized" });
    const tools = await request(2, "tools/list");
    assert.deepEqual(
      tools.result.tools.map((t) => t.name),
      ["list_diagram_types", "validate_dsl", "lint_architecture", "render_diagram", "sync_to_cloud", "list_workspaces"],
    );
    const prompts = await request(3, "prompts/list");
    assert.equal(prompts.result.prompts[0].name, "diagramming_guidelines");
  } finally {
    child.kill();
  }
});
