/**
 * `animark-mcp init`: adds the Animark server to a Claude Code or Cursor configuration file.
 * Runs only when you ask for it, makes no network request, and touches only the files listed in
 * configPath() plus a backup next to each file it changes.
 */
import { constants } from "node:fs";
import { copyFile, lstat, mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { isDeepStrictEqual, parseArgs } from "node:util";
import { VERSION } from "./version.js";

export const INIT_HELP = `Usage: npx @animark-org/mcp init [options]

  --client <claude-code|cursor|all>  which configuration to write (default: all)
  --global                           user-level files instead of the current project
  --dry-run                          show what would change, write nothing
  --uninstall                        remove the animark entry
  -h, --help

Project files: ./.mcp.json, ./.cursor/mcp.json
User files:    ~/.claude.json, ~/.cursor/mcp.json
`;

const CLIENTS = ["claude-code", "cursor"] as const;
type ClientId = (typeof CLIENTS)[number];

export interface InitDeps {
  cwd: string;
  home: string;
  now: () => Date;
  out: (line: string) => void;
  err: (line: string) => void;
}

const defaultDeps = (): InitDeps => ({
  cwd: process.cwd(),
  home: os.homedir(),
  now: () => new Date(),
  out: (line) => process.stdout.write(line + "\n"),
  err: (line) => process.stderr.write(line + "\n"),
});

function configPath(client: ClientId, global: boolean, deps: InitDeps): string {
  const root = global ? deps.home : deps.cwd;
  if (client === "cursor") return path.join(root, ".cursor", "mcp.json");
  return path.join(root, global ? ".claude.json" : ".mcp.json");
}

type JsonObject = Record<string, unknown>;
const isObject = (v: unknown): v is JsonObject => typeof v === "object" && v !== null && !Array.isArray(v);

interface Change {
  file: string;
  existed: boolean;
  /** undefined: nothing to do */
  text?: string;
  entry?: JsonObject;
}

/** Works out the new content of one file without writing anything. */
async function plan(file: string, global: boolean, uninstall: boolean): Promise<Change> {
  // A project is untrusted input: do not let a linked file or folder redirect the write.
  if (!global) {
    for (const p of [path.dirname(file), file]) {
      if ((await lstat(p).catch(() => null))?.isSymbolicLink()) throw new Error(`${p} is a symbolic link; edit it by hand`);
    }
  }

  let raw: string | null = null;
  try {
    raw = await readFile(file, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
  }

  let root: unknown = {};
  if (raw?.trim()) {
    try {
      root = JSON.parse(raw);
    } catch {
      throw new Error(`${file} is not valid JSON; it was left untouched`);
    }
  }
  if (!isObject(root) || (root.mcpServers !== undefined && !isObject(root.mcpServers))) {
    throw new Error(`${file} does not have the expected shape; it was left untouched`);
  }

  const servers: JsonObject = { ...(root.mcpServers as JsonObject | undefined) };
  const change: Change = { file, existed: raw !== null };
  if (uninstall) {
    if (!("animark" in servers)) return change;
    delete servers.animark;
  } else {
    const previous = isObject(servers.animark) ? servers.animark : {};
    // Keep the user's env and other settings; drop fields that belong to a remote-server entry.
    const { url: _url, type: _type, ...kept } = previous;
    const entry = { ...kept, command: "npx", args: ["-y", `@animark-org/mcp@${VERSION}`] };
    if (isDeepStrictEqual(previous, entry)) return change;
    servers.animark = entry;
    change.entry = entry;
  }
  change.text = JSON.stringify({ ...root, mcpServers: servers }, null, 2) + "\n";
  return change;
}

/** For printing: env values may be secrets. */
function redact(entry: JsonObject): JsonObject {
  if (!isObject(entry.env)) return entry;
  return { ...entry, env: Object.fromEntries(Object.keys(entry.env).map((k) => [k, "***"])) };
}

export async function runInit(argv: string[], deps: InitDeps = defaultDeps()): Promise<number> {
  let values;
  try {
    ({ values } = parseArgs({
      args: argv,
      allowPositionals: false,
      options: {
        client: { type: "string" },
        global: { type: "boolean" },
        "dry-run": { type: "boolean" },
        uninstall: { type: "boolean" },
        help: { type: "boolean", short: "h" },
        // Accepted so that commands written for 1.x keep working.
        project: { type: "boolean" },
        mode: { type: "string" },
        "with-rules": { type: "boolean" },
      },
    }));
  } catch (e) {
    deps.err(`${e instanceof Error ? e.message : String(e)}\n\n${INIT_HELP}`);
    return 2;
  }
  if (values.help) {
    deps.out(INIT_HELP);
    return 0;
  }

  const wanted = values.client ?? "all";
  const clients = wanted === "all" ? [...CLIENTS] : CLIENTS.filter((c) => c === wanted);
  if (clients.length === 0) {
    deps.err(`Unsupported client "${wanted}". init writes claude-code and cursor; for other clients see the docs folder.`);
    return 2;
  }
  if (values.mode !== undefined && values.mode !== "npx") {
    deps.err(`Unsupported --mode "${values.mode}". To run from source, see README.md.`);
    return 2;
  }
  if (values.global && values.project) {
    deps.err("Use either --global or --project.");
    return 2;
  }
  if (values["with-rules"]) deps.err("Note: --with-rules is no longer supported and no rule files were written. See the docs folder.");

  const global = Boolean(values.global);
  const uninstall = Boolean(values.uninstall);
  try {
    // Plan every file before writing any, so a bad file cannot leave a half-finished setup.
    const changes: Change[] = [];
    for (const client of clients) changes.push(await plan(configPath(client, global, deps), global, uninstall));

    for (const change of changes) {
      if (change.text === undefined) {
        deps.out(`unchanged: ${change.file}`);
        continue;
      }
      if (values["dry-run"]) {
        deps.out(`would ${uninstall ? "remove animark from" : "write"}: ${change.file}`);
        if (change.entry) deps.out(JSON.stringify({ mcpServers: { animark: redact(change.entry) } }, null, 2));
        continue;
      }
      await mkdir(path.dirname(change.file), { recursive: true });
      if (change.existed) {
        const backup = `${change.file}.${deps.now().toISOString().replace(/[-:.]/g, "")}.bak`;
        await copyFile(change.file, backup, constants.COPYFILE_EXCL);
        deps.out(`backup: ${backup} (may contain secrets; do not commit it)`);
      }
      await writeFile(change.file, change.text, "utf8");
      deps.out(`${uninstall ? "removed from" : "written"}: ${change.file}`);
    }
  } catch (e) {
    deps.err(e instanceof Error ? e.message : String(e));
    return 1;
  }
  return 0;
}
