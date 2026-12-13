// init against temporary folders: nothing outside them is touched.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, readdir, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { runInit } from "../dist/init.js";
import { VERSION } from "../dist/version.js";

async function setup() {
  const cwd = await mkdtemp(path.join(os.tmpdir(), "animark-project-"));
  const home = await mkdtemp(path.join(os.tmpdir(), "animark-home-"));
  const lines = [];
  const deps = { cwd, home, now: () => new Date("2026-01-01T00:00:00Z"), out: (s) => lines.push(s), err: (s) => lines.push(s) };
  return { cwd, home, lines, run: (...argv) => runInit(argv, deps) };
}

const readJson = async (file) => JSON.parse(await readFile(file, "utf8"));
const ENTRY = { command: "npx", args: ["-y", `@animark-org/mcp@${VERSION}`] };

test("writes both project files with a pinned version", async () => {
  const { cwd, home, run } = await setup();
  assert.equal(await run(), 0);
  assert.deepEqual(await readJson(path.join(cwd, ".mcp.json")), { mcpServers: { animark: ENTRY } });
  assert.deepEqual(await readJson(path.join(cwd, ".cursor", "mcp.json")), { mcpServers: { animark: ENTRY } });
  assert.deepEqual(await readdir(home), []);
});

test("merges: other servers, top-level keys and env are kept, and a backup is made", async () => {
  const { cwd, run } = await setup();
  const file = path.join(cwd, ".mcp.json");
  const before = JSON.stringify({
    other: 1,
    mcpServers: { db: { command: "db" }, animark: { command: "node", args: ["old.mjs"], env: { ANIMARK_API_TOKEN: "t" } } },
  });
  await writeFile(file, before);
  assert.equal(await run("--client", "claude-code"), 0);
  assert.deepEqual(await readJson(file), {
    other: 1,
    mcpServers: { db: { command: "db" }, animark: { ...ENTRY, env: { ANIMARK_API_TOKEN: "t" } } },
  });
  const backups = (await readdir(cwd)).filter((f) => f.endsWith(".bak"));
  assert.equal(backups.length, 1);
  assert.equal(await readFile(path.join(cwd, backups[0]), "utf8"), before);
});

test("running twice changes nothing the second time", async () => {
  const { cwd, lines, run } = await setup();
  await run("--client", "cursor");
  lines.length = 0;
  assert.equal(await run("--client", "cursor"), 0);
  assert.match(lines.join("\n"), /^unchanged:/);
  assert.deepEqual(await readdir(path.join(cwd, ".cursor")), ["mcp.json"]);
});

test("--dry-run writes nothing and hides env values", async () => {
  const { cwd, lines, run } = await setup();
  await writeFile(path.join(cwd, ".mcp.json"), JSON.stringify({ mcpServers: { animark: { env: { ANIMARK_API_KEY: "amk_secret" } } } }));
  assert.equal(await run("--dry-run"), 0);
  assert.ok(!lines.join("\n").includes("amk_secret"));
  assert.deepEqual(await readdir(cwd), [".mcp.json"]);
});

test("--global writes the user files only", async () => {
  const { cwd, home, run } = await setup();
  assert.equal(await run("--global"), 0);
  assert.ok((await readJson(path.join(home, ".claude.json"))).mcpServers.animark);
  assert.ok((await readJson(path.join(home, ".cursor", "mcp.json"))).mcpServers.animark);
  assert.deepEqual(await readdir(cwd), []);
});

test("--uninstall removes only the animark entry", async () => {
  const { cwd, run } = await setup();
  const file = path.join(cwd, ".mcp.json");
  await writeFile(file, JSON.stringify({ mcpServers: { db: { command: "db" }, animark: ENTRY } }));
  assert.equal(await run("--uninstall", "--client", "claude-code"), 0);
  assert.deepEqual(await readJson(file), { mcpServers: { db: { command: "db" } } });
});

test("invalid JSON stops the whole run before any write", async () => {
  const { cwd, run } = await setup();
  await mkdir(path.join(cwd, ".cursor"));
  await writeFile(path.join(cwd, ".cursor", "mcp.json"), "{ nope");
  assert.equal(await run(), 1);
  assert.deepEqual(await readdir(cwd), [".cursor"]);
  assert.equal(await readFile(path.join(cwd, ".cursor", "mcp.json"), "utf8"), "{ nope");
});

test("a symbolic link in the project is refused", async () => {
  const { cwd, home, run } = await setup();
  await writeFile(path.join(home, "victim.json"), "{}");
  await symlink(path.join(home, "victim.json"), path.join(cwd, ".mcp.json"));
  assert.equal(await run("--client", "claude-code"), 1);
  assert.equal(await readFile(path.join(home, "victim.json"), "utf8"), "{}");
});

test("1.x flags are accepted or explained", async () => {
  const { lines, run } = await setup();
  assert.equal(await run("--client", "all", "--mode", "npx", "--with-rules"), 0);
  assert.match(lines.join("\n"), /no rule files were written/);
  assert.equal(await run("--client", "windsurf"), 2);
  assert.equal(await run("--mode", "local"), 2);
});
