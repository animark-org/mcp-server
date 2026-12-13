/**
 * AniMark MCP bridge: speaks MCP over stdio to your AI client and forwards tool calls over HTTPS.
 * stdout carries the protocol only; diagnostics go to stderr.
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { BridgeClient, loadConfig } from "./client.js";
import { runInit } from "./init.js";
import { GUIDELINES, INSTRUCTIONS } from "./rules.js";
import { registerTools } from "./tools.js";
import { VERSION } from "./version.js";

export function createServer(client: BridgeClient): McpServer {
  const server = new McpServer({ name: "animark", version: VERSION }, { instructions: INSTRUCTIONS });
  registerTools(server, client);
  server.registerPrompt(
    "diagramming_guidelines",
    { title: "AniMark diagramming guidelines", description: "Which diagram type to pick, DSL constraints and the validate-then-render workflow" },
    () => ({ messages: [{ role: "user", content: { type: "text", text: GUIDELINES } }] }),
  );
  return server;
}

const HELP = `animark-mcp ${VERSION} - AniMark MCP bridge (stdio <-> HTTPS)

Run without arguments from an MCP client. Options: --version, --help
"animark-mcp init" writes the client configuration (see "init --help").

Environment:
  ANIMARK_API_URL          endpoint (default https://www.animark.org/api/mcp), https only
  ANIMARK_API_KEY          optional API token, sent as "Authorization: Bearer ..."
  ANIMARK_MCP_OUTPUT_DIR   root for render_diagram outputPath (default: working directory)

Client setup guides: https://github.com/animark-org/mcp-server/tree/main/docs
`;

export async function main(args: string[] = []): Promise<void> {
  if (args[0] === "init") {
    process.exitCode = await runInit(args.slice(1));
    return;
  }
  if (args.includes("--version")) {
    process.stdout.write(VERSION + "\n");
    return;
  }
  if (args.includes("--help") || args.includes("-h")) {
    process.stdout.write(HELP);
    return;
  }
  if (args.length > 0) {
    // Fail loudly instead of silently starting a server.
    process.stderr.write(`[animark-mcp] unknown argument "${args[0]}". Run "animark-mcp --help".\n`);
    process.exitCode = 2;
    return;
  }
  const config = loadConfig(process.env, process.cwd());
  await createServer(new BridgeClient(config)).connect(new StdioServerTransport());
  process.stderr.write(`[animark-mcp] ready (stdio), endpoint ${config.apiUrl}\n`);
}
