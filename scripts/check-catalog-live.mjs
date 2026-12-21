#!/usr/bin/env node
// Compares src/catalog.generated.ts with the live list_diagram_types tool of the Animark MCP endpoint.
// Meant for the release workflow (needs the network and a healthy site), not for every CI run.
//   node scripts/check-catalog-live.mjs            exit 0 in sync, 1 differs, 2 endpoint unusable
// ANIMARK_MCP_URL overrides the endpoint (default https://www.animark.org/api/mcp).
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const endpoint = process.env.ANIMARK_MCP_URL ?? "https://www.animark.org/api/mcp";

const fail = (code, message) => {
  console.error(`check-catalog-live: ${message}`);
  process.exit(code);
};

let types;
try {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "list_diagram_types", arguments: {} } }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) fail(2, `${endpoint} answered HTTP ${res.status}`);
  const body = await res.json();
  if (body.error || body.result?.isError) fail(2, `list_diagram_types failed: ${JSON.stringify(body.error ?? body.result.content)}`);
  types = body.result?.structuredContent?.types;
} catch (error) {
  fail(2, `could not read ${endpoint}: ${error.message}`);
}
if (!Array.isArray(types) || types.length === 0) fail(2, "response has no types");
if (types.some((t) => typeof t.id !== "string" || !t.id)) fail(2, "a type has no id");

const sorted = (items) => [...items].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
const ids = (test) => sorted(types.filter(test).map((t) => t.id));
const live = {
  DIAGRAM_TYPES: sorted(types.map((t) => t.id)),
  PIN_CURVED: ids((t) => t.pinMode === "2d" && t.edgeStyle === "curved"),
  PIN_ORTHOGONAL: ids((t) => t.pinMode === "2d" && t.edgeStyle === "orthogonal"),
  CHAOS_GRAPH: ids((t) => t.chaosMode === "graph"),
  CHAOS_SEQUENCE: ids((t) => t.chaosMode === "sequence"),
};

const source = readFileSync(path.join(root, "src", "catalog.generated.ts"), "utf8");
let differs = false;
for (const [name, liveItems] of Object.entries(live)) {
  const match = new RegExp(`export const ${name} = \\[([^\\]]*)\\] as const;`).exec(source);
  if (!match) fail(2, `${name} not found in src/catalog.generated.ts`);
  const local = [...match[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  const missing = liveItems.filter((i) => !local.includes(i));
  const extra = local.filter((i) => !liveItems.includes(i));
  if (missing.length || extra.length) {
    differs = true;
    console.error(`check-catalog-live: ${name} differs. Live only: [${missing.join(", ")}]. Package only: [${extra.join(", ")}]`);
  }
}
if (differs) fail(1, "src/catalog.generated.ts is out of date with the live site. Run npm run sync-catalog against a current animark-web, commit it, and release again.");
console.error(`check-catalog-live: catalog matches the live site (${types.length} types)`);
