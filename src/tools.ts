/** Tool definitions, served locally. Each handler hands the call to BridgeClient. */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { localWarnings } from "./catalog.js";
import { errorResult, type BridgeClient } from "./client.js";

const dsl = z.string().min(1).max(100_000).describe("Full Animark DSL text (the first line is the diagram type, e.g. `flowchart`)");

const guard = (run: () => Promise<CallToolResult>): Promise<CallToolResult> => run().catch(errorResult);

/** Adds client-side advisories (such as @pin in an unsupported type) to a validate_dsl result. */
function withLocalWarnings(result: CallToolResult, dslText: string): CallToolResult {
  const extra = localWarnings(dslText);
  const data = result.structuredContent as Record<string, unknown> | undefined;
  if (extra.length === 0 || result.isError || !data) return result;
  const warnings = [...(Array.isArray(data.warnings) ? data.warnings : []), ...extra];
  const merged = { ...data, warnings };
  return { ...result, structuredContent: merged, content: [{ type: "text", text: JSON.stringify(merged, null, 2) }, ...result.content.filter((c) => c.type !== "text")] };
}

export function registerTools(server: McpServer, client: BridgeClient): void {
  server.registerTool(
    "list_diagram_types",
    {
      title: "List diagram types",
      description:
        "Returns the 40 diagram types Animark supports, with typical use cases and a minimal valid DSL skeleton for each. Use it to pick a type and draft DSL.",
      inputSchema: {},
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    () => guard(() => client.forward("list_diagram_types", {})),
  );

  server.registerTool(
    "validate_dsl",
    {
      title: "Validate DSL",
      description:
        "Checks DSL with the real Animark parser and IR validator on the Animark service. Returns { valid, diagramType, errors[{line,column,code,message}] }. If invalid, fix the reported errors and validate again.",
      inputSchema: { dsl },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    (args) => guard(async () => withLocalWarnings(await client.forward("validate_dsl", args), args.dsl)),
  );

  server.registerTool(
    "lint_architecture",
    {
      title: "Lint architecture anti-patterns",
      description:
        "Statically audits architecture / c4 / deployment / flowchart / component diagrams for architecture anti-patterns: ARCH_DIRECT_DB_BYPASS (entry point talks to the database directly), ARCH_CYCLIC_DEPENDENCY (synchronous dependency cycle), ARCH_SINGLE_POINT_DATABASE (database with high fan-in), ARCH_UNBOUNDED_FANOUT (god service with excessive fan-out), ARCH_ORPHAN_INFRA_NODE (infrastructure node with no connections). Returns { diagnostics[{ruleId,severity,message,nodeIds,line,remediation}], counts, clean }. Diagnostics never block rendering; apply each remediation to the DSL and lint again. Suppress a known exception with `// arch-lint-disable-next-line <ruleId>`. Other diagram types return ARCH_LINT_UNSUPPORTED_DIAGRAM and are skipped.",
      inputSchema: {
        dsl,
        fanoutThreshold: z
          .number()
          .int()
          .min(1)
          .max(100)
          .optional()
          .describe("Optional: synchronous fan-out threshold (default 6; a node is flagged only when its fan-out is strictly greater)"),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    (args) => guard(() => client.forward("lint_architecture", args)),
  );

  server.registerTool(
    "render_diagram",
    {
      title: "Render to SVG",
      description:
        "Validates the DSL and renders it to a complete static SVG on the Animark service (same Paper styling as Studio export: status rings, danger edges, edge-label chips; no particles or flow animation). Optionally writes the SVG to a local file via outputPath (must end in .svg and stay inside the output root). Returns { valid, diagramType, width, height, theme, svg, dsl, studioUrl, savedPath? } plus, when available, a PNG image content block for an inline chat preview. Share studioUrl with the user as a clickable link to view the animated particle flow in Studio.",
      inputSchema: {
        dsl,
        outputPath: z.string().min(1).max(500).optional().describe("Optional: .svg path relative to the output root, e.g. docs/flow.svg"),
        theme: z
          .enum(["paper", "paper-dark", "light", "dark"])
          .optional()
          .describe("Optional: diagram theme. `paper` (default, = `light`) is the warm-paper light theme, `paper-dark` (= `dark`) the warm-black dark one. An explicit `theme dark|light` line in the DSL takes precedence"),
        locale: z
          .enum(["en", "zh-CN"])
          .optional()
          .describe("Optional: language of the text the diagram draws by itself (legends, counts, card labels): `en` (default) or `zh-CN`. Text from the DSL is never translated"),
        colorMode: z
          .enum(["semantic", "literal"])
          .optional()
          .describe("Optional: `semantic` (default) remaps colour names (blue, red, …) onto the Paper palette; `literal` keeps the DSL colours as written"),
      },
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
    },
    (args) => guard(() => client.render(args)),
  );

  server.registerTool(
    "sync_to_cloud",
    {
      title: "Sync to Animark cloud",
      description:
        "Saves the DSL to the Animark cloud (requires ANIMARK_API_KEY). The server validates it first. Without projectId a new project is created; with projectId that project is updated; with orgId it is saved to that team workspace (you must be a member). Call list_workspaces first to see available teams. Returns the cloud projectId and a ready-to-open Studio URL.",
      inputSchema: {
        title: z.string().min(1).max(120).describe("Project title"),
        dsl,
        projectId: z.string().uuid().optional().describe("Optional: update an existing project"),
        orgId: z.string().uuid().optional().describe("Optional: save to this team workspace; omit to save to the personal workspace"),
      },
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true },
    },
    (args) => guard(() => client.syncToCloud(args)),
  );

  server.registerTool(
    "list_workspaces",
    {
      title: "List workspaces",
      description:
        "Returns the personal workspace and joined teams (id / name / slug / role) of the user who owns the current ANIMARK_API_KEY, so sync_to_cloud can choose an orgId.",
      inputSchema: {},
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    () => guard(() => client.listWorkspaces()),
  );
}
