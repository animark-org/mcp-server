/**
 * Everything the running server sends out or writes to disk is in this file.
 * (The separate `init` command edits client configuration files: see init.ts.)
 * - Network: fetch() to the configured HTTPS endpoint only. Redirects are refused.
 * - File system: writes one .svg, only when render_diagram is called with outputPath.
 * - Environment: reads only the variables named in loadConfig().
 */
import { lstat, mkdir, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { CallToolResultSchema, type CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { VERSION } from "./version.js";

export const DEFAULT_API_URL = "https://www.animark.org/api/mcp";
const TIMEOUT_MS = 60_000;

export interface BridgeConfig {
  apiUrl: string;
  apiKey?: string;
  outputDir: string;
}

export function loadConfig(env: Record<string, string | undefined>, cwd: string): BridgeConfig {
  const read = (name: string) => env[name]?.trim() || undefined;
  // ANIMARK_API_BASE_URL and ANIMARK_API_TOKEN are the 1.x names and still work.
  const base = read("ANIMARK_API_BASE_URL");
  const raw = read("ANIMARK_API_URL") ?? (base ? `${base.replace(/\/+$/, "")}/api/mcp` : DEFAULT_API_URL);
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("ANIMARK_API_URL is not a valid URL");
  }
  if (url.protocol !== "https:") throw new Error("ANIMARK_API_URL must use https");
  if (url.username || url.password || url.search || url.hash) {
    throw new Error("ANIMARK_API_URL must not contain credentials, a query string or a fragment");
  }
  return {
    apiUrl: url.toString().replace(/\/+$/, ""),
    apiKey: read("ANIMARK_API_KEY") ?? read("ANIMARK_API_TOKEN"),
    outputDir: read("ANIMARK_MCP_OUTPUT_DIR") ?? cwd,
  };
}

export class BridgeError extends Error {
  constructor(
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export function toolResult(data: Record<string, unknown>, isError = false): CallToolResult {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }], structuredContent: data, ...(isError ? { isError } : {}) };
}

/** Removes API tokens from text that is shown to the client. */
export function redact(text: string): string {
  return text.replace(/\bamk_[A-Za-z0-9_-]+/g, "amk_***").replace(/\b(Bearer)\s+[A-Za-z0-9._~+/=-]+/gi, "$1 ***");
}

/** Replaces structuredContent and its text block, keeping other content blocks (the PNG preview). */
function withData(result: CallToolResult, data: Record<string, unknown>): CallToolResult {
  return { ...result, structuredContent: data, content: [{ type: "text", text: JSON.stringify(data, null, 2) }, ...result.content.filter((c) => c.type !== "text")] };
}

const SYNTAX_HINT = "SYNTAX_* entries name a line: change that line as the server's message says, then run validate_dsl again until no errors or warnings are left.";

/** Adds `hint` when the service reports unsupported syntax (codes SYNTAX_*), in errors or in warnings. */
function addSyntaxHint(result: CallToolResult): CallToolResult {
  const data = result.structuredContent as Record<string, unknown> | undefined;
  if (!data) return result;
  const found = [data.errors, data.warnings].some(
    (list) => Array.isArray(list) && list.some((i) => String((i as { code?: unknown } | null)?.code).startsWith("SYNTAX_")),
  );
  return found ? withData(result, { ...data, hint: SYNTAX_HINT }) : result;
}

/** Appends warnings to a validate_dsl result (not to errors or non-object results). */
export function addWarnings(result: CallToolResult, extra: { code: string; message: string }[]): CallToolResult {
  const data = result.structuredContent as Record<string, unknown> | undefined;
  if (extra.length === 0 || result.isError || !data) return result;
  return withData(result, { ...data, warnings: [...(Array.isArray(data.warnings) ? data.warnings : []), ...extra] });
}

export function errorResult(e: unknown): CallToolResult {
  const code = e instanceof BridgeError ? e.code : "INTERNAL";
  return toolResult({ error: { code, message: redact(e instanceof Error ? e.message : String(e)) } }, true);
}

export class BridgeClient {
  private nextId = 1;

  constructor(
    private config: BridgeConfig,
    private fetchImpl: typeof fetch = globalThis.fetch,
  ) {}

  /** Forwards an MCP tools/call as one JSON-RPC request to the hosted endpoint. */
  async forward(name: string, args: Record<string, unknown>): Promise<CallToolResult> {
    const id = this.nextId++;
    const res = await this.request("POST", "", { jsonrpc: "2.0", id, method: "tools/call", params: { name, arguments: args } });
    const text = await res.text();
    if (!res.ok) throw httpError(res.status, parseJson(text), res.headers.get("retry-after"));
    const message = res.headers.get("content-type")?.includes("text/event-stream") ? fromEventStream(text, id) : parseJson(text);
    const rpc = message as { result?: unknown; error?: { code?: number; message?: string } } | null;
    if (rpc?.error) throw new BridgeError(`RPC_${rpc.error.code ?? "ERROR"}`, rpc.error.message ?? "remote error");
    const parsed = CallToolResultSchema.safeParse(rpc?.result);
    if (!rpc?.result || !parsed.success) throw new BridgeError("BAD_RESPONSE", "The endpoint did not return an MCP tool result");
    return addSyntaxHint(parsed.data);
  }

  private styleSupport: Promise<boolean | undefined> | undefined;

  /**
   * Asks the server (tools/list) whether validate_dsl accepts `style`. Only a definite answer is cached for the
   * process. `undefined` means the check failed (for example 401, 429 or no network), so the next call asks again.
   */
  supportsStyle(): Promise<boolean | undefined> {
    this.styleSupport ??= this.probeStyle().then((answer) => {
      if (answer === undefined) this.styleSupport = undefined;
      return answer;
    });
    return this.styleSupport;
  }

  private async probeStyle(): Promise<boolean | undefined> {
    try {
      const id = this.nextId++;
      const res = await this.request("POST", "", { jsonrpc: "2.0", id, method: "tools/list", params: {} });
      if (!res.ok) return undefined;
      const text = await res.text();
      const message = (res.headers.get("content-type")?.includes("text/event-stream") ? fromEventStream(text, id) : parseJson(text)) as {
        result?: { tools?: { name?: unknown; inputSchema?: { properties?: Record<string, unknown> } }[] };
      } | null;
      const properties = message?.result?.tools?.find((t) => t?.name === "validate_dsl")?.inputSchema?.properties;
      return properties ? "style" in properties : undefined;
    } catch {
      return undefined;
    }
  }

  /** validate_dsl: `style` is forwarded only to servers that advertise it; otherwise it is dropped and a warning is added. A failed forward (such as 401) throws. */
  async validate(args: { dsl: string; style?: boolean }): Promise<CallToolResult> {
    if (args.style === undefined) return this.forward("validate_dsl", args);
    const supported = await this.supportsStyle();
    if (supported) return this.forward("validate_dsl", args);
    const { style: _style, ...rest } = args;
    const result = await this.forward("validate_dsl", rest);
    if (!args.style) return result;
    return addWarnings(result, [
      supported === false
        ? { code: "STYLE_UNSUPPORTED_BY_SERVER", message: "This Animark server does not support the `style` option of validate_dsl, so no style warnings were checked." }
        : { code: "STYLE_NOT_CHECKED", message: "Could not ask the Animark server whether it supports the `style` option, so no style warnings were checked. Call validate_dsl again." },
    ]);
  }

  /** render_diagram: outputPath is handled here and never sent to the server. */
  async render(args: { dsl: string; theme?: string; colorMode?: string; locale?: string; outputPath?: string }): Promise<CallToolResult> {
    const { outputPath, ...remoteArgs } = args;
    // Reject a bad path before anything is sent.
    const target = outputPath === undefined ? undefined : await resolveOutputPath(outputPath, this.config.outputDir);
    const result = await this.forward("render_diagram", remoteArgs);
    const data = result.structuredContent as Record<string, unknown> | undefined;
    if (!target || result.isError || data?.valid === false) return result;
    const svg = data?.svg;
    if (typeof svg !== "string" || !svg.startsWith("<svg")) throw new BridgeError("BAD_RESPONSE", "No SVG in the render result; nothing was written");
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, svg, "utf8");
    return withData(result, { ...data, savedPath: target });
  }

  async syncToCloud(input: { title: string; dsl: string; projectId?: string; orgId?: string }): Promise<CallToolResult> {
    try {
      const data = await this.rest("POST", "/sync", input);
      return toolResult({ synced: true, ...data });
    } catch (e) {
      // The server validates the DSL before saving.
      if (e instanceof BridgeError && e.code === "INVALID_DSL") return addSyntaxHint(toolResult({ synced: false, valid: false, errors: e.details ?? [] }));
      throw e;
    }
  }

  async listWorkspaces(): Promise<CallToolResult> {
    return toolResult(await this.rest("GET", "/workspaces"));
  }

  private async rest(method: "GET" | "POST", pathname: string, body?: unknown): Promise<Record<string, unknown>> {
    if (!this.config.apiKey) {
      throw new BridgeError("MISSING_API_TOKEN", "Set ANIMARK_API_KEY (create a token via the avatar menu → API Token, or at https://www.animark.org/settings/tokens).");
    }
    const res = await this.request(method, pathname, body);
    const data = parseJson(await res.text()) as Record<string, unknown> | null;
    if (!res.ok) throw httpError(res.status, data, res.headers.get("retry-after"));
    if (!data || typeof data !== "object") throw new BridgeError("BAD_RESPONSE", "The endpoint did not return JSON");
    return data;
  }

  private async request(method: "GET" | "POST", pathname: string, body?: unknown): Promise<Response> {
    const headers: Record<string, string> = {
      Accept: "application/json, text/event-stream",
      "User-Agent": `animark-mcp/${VERSION}`,
    };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (this.config.apiKey) headers.Authorization = `Bearer ${this.config.apiKey}`;
    try {
      return await this.fetchImpl(this.config.apiUrl + pathname, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        redirect: "error",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (e) {
      const timedOut = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
      const why = timedOut ? `no response within ${TIMEOUT_MS / 1000}s` : e instanceof Error ? e.message : String(e);
      throw new BridgeError("NETWORK_ERROR", `Cannot reach ${this.config.apiUrl}: ${why}`);
    }
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function fromEventStream(text: string, id: number): unknown {
  for (const event of text.split(/\r?\n\r?\n/)) {
    const data = event
      .split(/\r?\n/)
      .filter((l) => l.startsWith("data:"))
      .map((l) => l.slice(5).trim())
      .join("\n");
    const message = parseJson(data) as { id?: unknown } | null;
    if (message?.id === id) return message;
  }
  return null;
}

const PRICING = "https://www.animark.org/pricing";
const TOKENS = "https://www.animark.org/settings/tokens";

/** Hints keyed by the `code` in the response body (animark-web src/server/mcp/quota.ts). */
function hintForCode(code: string, retryAfter: number | undefined): string | undefined {
  const wait = retryAfter ? ` Retry-After: ${retryAfter}s.` : "";
  switch (code) {
    case "anonymous_ip_limit":
      return ` (anonymous requests are limited per IP: set ANIMARK_API_KEY to use your own quota; create a token via the avatar menu → API Token, or at ${TOKENS}; wait before retrying.${wait})`;
    case "invalid_api_key":
      return ` (the API key is invalid, revoked or expired: do not retry; ask the user to create a new token via the avatar menu → API Token, or at ${TOKENS}, and update ANIMARK_API_KEY)`;
    case "plan_quota_exhausted":
      return ` (plan request limit reached: wait, then retry once; to raise the limit upgrade at ${PRICING}.${wait})`;
    case "abuse_limit":
      return ` (this key is sending unusually many requests: slow down and wait before retrying.${wait})`;
    case "quota_unavailable":
      return ` (the quota service is temporarily unavailable: retry shortly.${wait})`;
    case "account_suspended":
      return " (the account is suspended: tell the user; do not retry)";
    case "FREE_PROJECT_LIMIT_REACHED":
    case "TEAM_SUBSCRIPTION_REQUIRED":
      return ` (plan limit: tell the user to upgrade at ${PRICING}; do not retry)`;
    default:
      return undefined;
  }
}

function hintForStatus(status: number, retryAfter: number | undefined): string {
  const wait = retryAfter ? ` Retry-After: ${retryAfter}s.` : "";
  if (status === 401) return ` (check that ANIMARK_API_KEY is valid, not revoked and not expired; tokens: ${TOKENS})`;
  if (status === 402) return ` (credits or plan limit reached: tell the user to upgrade or add credits at ${PRICING}; do not retry)`;
  if (status === 403) return " (not allowed on the current plan or workspace: explain this to the user; do not retry)";
  if (status === 429) return ` (rate limited: wait a little, then retry once.${wait})`;
  if (status === 503) return ` (service temporarily unavailable: retry shortly.${wait})`;
  if (status === 404 || status === 405) return " (this endpoint is not available on the server)";
  return "";
}

function httpError(status: number, body: unknown, retryAfterHeader?: string | null): BridgeError {
  const data = (body ?? {}) as { code?: unknown; message?: unknown; errors?: unknown; error?: { message?: unknown } };
  const code = typeof data.code === "string" ? data.code : `HTTP_${status}`;
  const message =
    typeof data.message === "string" ? data.message : typeof data.error?.message === "string" ? data.error.message : `HTTP ${status}`;
  const seconds = Number.parseInt(retryAfterHeader ?? "", 10);
  const retryAfter = Number.isFinite(seconds) && seconds > 0 ? seconds : undefined;
  const hint = (typeof data.code === "string" ? hintForCode(code, retryAfter) : undefined) ?? hintForStatus(status, retryAfter);
  return new BridgeError(code, message + hint, data.errors);
}

/** Restricts outputPath to a .svg file inside rootDir, including after symlinks are resolved. Creates nothing. */
export async function resolveOutputPath(outputPath: string, rootDir: string): Promise<string> {
  const deny = (why: string) => new BridgeError("INVALID_OUTPUT_PATH", why);
  if (outputPath.trim() === "" || outputPath.includes("\0")) throw deny("outputPath is empty or invalid");
  if (path.extname(outputPath).toLowerCase() !== ".svg") throw deny("outputPath must end in .svg");
  if (outputPath.split(/[\\/]+/).includes("..")) throw deny("outputPath must not contain '..'");
  const inside = (root: string, p: string) => {
    const rel = path.relative(root, p);
    return rel !== ".." && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
  };
  const root = path.resolve(rootDir);
  const target = path.resolve(root, outputPath);
  if (!inside(root, target)) throw deny(`outputPath must stay inside the output root (${root})`);

  const entry = await lstat(target).catch(() => null);
  if (entry?.isSymbolicLink()) throw deny("outputPath must not be a symbolic link");
  // Resolve the closest directory that already exists, so a linked directory cannot lead outside the root.
  let existing = path.dirname(target);
  while (!(await lstat(existing).catch(() => null))) existing = path.dirname(existing);
  const realRoot = await realpath(root);
  if (inside(root, existing) && !inside(realRoot, await realpath(existing))) {
    throw deny("outputPath must not escape the output root through a symbolic link");
  }
  return target;
}
