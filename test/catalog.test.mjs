// Consistency of the bundled rules with the animark-web IPlugin declarations, and client-side safety nets.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CHAOS_GRAPH, CHAOS_SEQUENCE, DIAGRAM_TYPES, PIN_CURVED, PIN_ORTHOGONAL, PIN_TYPES, localWarnings } from "../dist/catalog.js";
import { BridgeClient, DEFAULT_API_URL, errorResult, redact } from "../dist/client.js";
import { GUIDELINES } from "../dist/rules.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("40 unique diagram types, all present in the guidelines table", () => {
  assert.equal(DIAGRAM_TYPES.length, 40);
  assert.equal(new Set(DIAGRAM_TYPES).size, 40);
  const rows = [...GUIDELINES.matchAll(/^\| `([a-z0-9]+)` \|/gm)].map((m) => m[1]);
  assert.deepEqual([...rows].sort(), [...DIAGRAM_TYPES].sort());
  for (const stale of ["orgchart", "isActive-only"]) assert.ok(!DIAGRAM_TYPES.includes(stale));
});

test("@pin: 16 types (5 curved + 11 orthogonal), 24 unsupported, all documented", () => {
  assert.equal(PIN_CURVED.length, 5);
  assert.equal(PIN_ORTHOGONAL.length, 11);
  assert.equal(PIN_TYPES.length, 16);
  assert.ok(PIN_TYPES.every((t) => DIAGRAM_TYPES.includes(t)));
  const unsupported = DIAGRAM_TYPES.filter((t) => !PIN_TYPES.includes(t));
  assert.equal(unsupported.length, 24);
  const ref = read("../skills/animark/references/diagram-selection.md");
  for (const t of unsupported) assert.ok(ref.includes(`\`${t}\``), `reference lists ${t}`);
  for (const t of PIN_TYPES) assert.ok(GUIDELINES.includes(`\`${t}\``));
});

test("Chaos Sim: 16 graph + 1 sequence, 23 without", () => {
  assert.equal(CHAOS_GRAPH.length, 16);
  assert.deepEqual([...CHAOS_SEQUENCE], ["sequence"]);
  const all = [...CHAOS_GRAPH, ...CHAOS_SEQUENCE];
  assert.equal(new Set(all).size, 17);
  assert.ok(all.every((t) => DIAGRAM_TYPES.includes(t)));
  assert.equal(DIAGRAM_TYPES.length - all.length, 23);
  for (const t of all) assert.ok(GUIDELINES.includes(`\`${t}\``));
});

test("@pin lint warns for the 24 unsupported types and stays quiet for the 16", () => {
  for (const t of DIAGRAM_TYPES) {
    const w = localWarnings(`// c\n${t}\nnode a : A\n@pin a (10, 20)\n`);
    assert.equal(w.length, PIN_TYPES.includes(t) ? 0 : 1, t);
  }
  assert.match(localWarnings("sequence\n@pin a (1, 2)")[0].message, /ignored in "sequence"/);
  // New valid syntax must not trigger anything.
  assert.deepEqual(localWarnings("flowchart\na -> b { routing: orthogonal, critical: true }\nbreaker -x b"), []);
  assert.deepEqual(localWarnings("sequence\nA -> B: hi"), []);
});

test("API tokens are redacted from error output", () => {
  assert.equal(redact("bad amk_abc123-XY and Bearer abc.def"), "bad amk_*** and Bearer ***");
  const r = errorResult(new Error("echo Bearer secret.tok amk_zzz"));
  assert.equal(r.isError, true);
  assert.ok(!JSON.stringify(r).includes("secret.tok") && !JSON.stringify(r).includes("amk_zzz"));
});

const json = (body, status) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const clientFor = (status, body) => new BridgeClient({ apiUrl: DEFAULT_API_URL, outputDir: "/tmp" }, async () => json(body, status));

test("HTTP 401/402/403/429 and plan codes map to actionable messages", async () => {
  await assert.rejects(clientFor(401, {}).forward("x", {}), /ANIMARK_API_KEY/);
  await assert.rejects(clientFor(402, { message: "Out of credits" }).forward("x", {}), /Out of credits.*animark\.org\/pricing/);
  await assert.rejects(clientFor(403, { code: "FORBIDDEN" }).forward("x", {}), /plan or workspace/);
  await assert.rejects(clientFor(429, {}).forward("x", {}), /rate limited/);
  const c = new BridgeClient({ apiUrl: DEFAULT_API_URL, apiKey: "k", outputDir: "/tmp" }, async () =>
    json({ code: "FREE_PROJECT_LIMIT_REACHED", message: "Free plan allows 3 projects" }, 409));
  await assert.rejects(c.syncToCloud({ title: "t", dsl: "flowchart" }), /3 projects.*upgrade/);
});

test("network timeout and failure become structured errors, not crashes", async () => {
  const boom = (name) => new BridgeClient({ apiUrl: DEFAULT_API_URL, outputDir: "/tmp" }, async () => { throw Object.assign(new Error("x"), { name }); });
  await assert.rejects(boom("TimeoutError").forward("x", {}), /no response within/);
  const r = errorResult(await boom("TypeError").forward("x", {}).catch((e) => e));
  assert.equal(r.isError, true);
  assert.equal(r.structuredContent.error.code, "NETWORK_ERROR");
});

test("default endpoint is production and no localhost remains in shipped sources", () => {
  assert.equal(DEFAULT_API_URL, "https://www.animark.org/api/mcp");
  for (const f of ["../src/client.ts", "../src/index.ts", "../src/rules.ts", "../README.md"]) assert.ok(!/localhost|127\.0\.0\.1/.test(read(f)), f);
});

test("stdout stays empty when the server starts and when it is misused", () => {
  const bin = fileURLToPath(new URL("../bin/animark-mcp.js", import.meta.url));
  const bad = spawnSync(process.execPath, [bin, "--bogus"], { encoding: "utf8" });
  assert.equal(bad.stdout, "");
  assert.equal(bad.status, 2);
  const noInput = spawnSync(process.execPath, [bin], { encoding: "utf8", input: "", env: { PATH: process.env.PATH } });
  assert.equal(noInput.stdout, "");
});

test("package metadata and skill links", () => {
  const pkg = JSON.parse(read("../package.json"));
  assert.equal(pkg.name, "@animark-org/mcp");
  assert.equal(pkg.version, read("../src/version.ts").match(/"([^"]+)"/)[1]);
  assert.ok(pkg.files.includes("dist/") && pkg.files.includes("skills/") && !pkg.files.includes("src/"));
  assert.equal(pkg.homepage, "https://www.animark.org");
  assert.match(pkg.repository.url, /animark-org\/mcp-server/);
  assert.match(pkg.engines.node, />=20/);
  assert.match(read("../bin/animark-mcp.js"), /^#!\/usr\/bin\/env node/);
  const skill = read("../skills/animark/SKILL.md");
  assert.match(skill, /^---\nname: animark\ndescription:/);
  assert.ok(skill.includes("references/diagram-selection.md"));
  assert.ok(read("../skills/animark/references/diagram-selection.md").length > 0);
});

test("catalog.generated.ts matches animark-web when that repo is next to this one", { skip: !existsSync(new URL("../../animark-web/src/diagrams/registry.ts", import.meta.url)) && "animark-web not found" }, () => {
  const r = spawnSync(process.execPath, [fileURLToPath(new URL("../scripts/sync-catalog.mjs", import.meta.url)), "--check"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
});
