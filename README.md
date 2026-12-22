# Animark MCP Server

**English** · [简体中文](README.zh-CN.md)

`@animark-org/mcp` is an open-source, unobfuscated stdio ↔ HTTPS bridge. It connects Claude Code, Cursor, Windsurf, Cline and other MCP clients to [Animark](https://www.animark.org), so your assistant can draw, validate, lint, render and save diagrams (40 types).

This repository is the whole client. Parsing, layout and rendering run on the Animark service and are not part of this repository.

A diagram of the kind your assistant can draw through this bridge (fictional example, [source](assets/readme/hero.animark)):

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/animark-org/mcp-server/main/assets/readme/hero-dark.png">
  <img alt="OAuth 2.0 login sequence diagram" src="https://raw.githubusercontent.com/animark-org/mcp-server/main/assets/readme/hero-light.png" width="640">
</picture>

## Quick start

Requires Node.js 20 or newer. In your project directory:

```bash
npx @animark-org/mcp@latest init
```

This adds an `animark` entry to `./.mcp.json` (Claude Code) and `./.cursor/mcp.json` (Cursor), keeping what is already there and backing up each file it changes.

| Option | Effect |
|---|---|
| `--client claude-code\|cursor\|all` | Which to configure (default: `all`) |
| `--global` | Write `~/.claude.json` and `~/.cursor/mcp.json` instead |
| `--dry-run` | Show what would change |
| `--uninstall` | Remove the entry |

Or configure by hand:

```json
{
  "mcpServers": {
    "animark": {
      "command": "npx",
      "args": ["-y", "@animark-org/mcp@latest"]
    }
  }
}
```

Step-by-step guides: [Claude Code](docs/claude-code.md) · [Cursor](docs/cursor.md) · [Windsurf and Cline](docs/windsurf-and-cline.md)

## Tools

| Tool | Purpose | API key |
|---|---|---|
| `list_diagram_types` | All diagram types with a minimal example each | No |
| `validate_dsl` | Parse DSL; errors by line; optional `style` warnings | No |
| `lint_architecture` | Architecture anti-pattern checks | No |
| `render_diagram` | Static SVG, PNG preview when available, and a Studio link; optional `theme` (`paper` / `paper-dark` / `light` / `dark`) and `colorMode` (`semantic` / `literal`) | No |
| `sync_to_cloud` | Save a diagram to your workspace | Yes |
| `list_workspaces` | List workspaces you can write to | Yes |

The server also offers the prompt `diagramming_guidelines`: which diagram type to pick, DSL constraints and the validate-then-render workflow ([source](src/rules.ts)).

## Agent Skill (`skills/animark`)

The repository includes an [Agent Skill](skills/animark/SKILL.md) that teaches a coding agent the whole workflow: read the real sources, pick one of the 40 diagram types, validate and fix until clean, and save an `.animark` file. It uses the tools above, so configure the MCP server first ([Quick start](#quick-start)).

**Skills CLI**

```bash
npx skills add animark-org/mcp-server
```

**Claude Code** (copy from a clone of this repository)

```bash
# one project (run from the project root)
mkdir -p .claude/skills && cp -R /path/to/mcp-server/skills/animark .claude/skills/

# or every project
mkdir -p ~/.claude/skills && cp -R /path/to/mcp-server/skills/animark ~/.claude/skills/
```

**Cursor**

```bash
mkdir -p .cursor/skills && cp -R /path/to/mcp-server/skills/animark .cursor/skills/
```

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `ANIMARK_API_URL` | `https://www.animark.org/api/mcp` | Endpoint, for self-hosting or a gateway (HTTPS only) |
| `ANIMARK_API_KEY` | none | API token (avatar menu → **API Token**, or https://www.animark.org/settings/tokens). It grants write access to your account: never commit it |
| `ANIMARK_MCP_OUTPUT_DIR` | working directory | Root for `outputPath` |

The 1.x names `ANIMARK_API_BASE_URL` and `ANIMARK_API_TOKEN` still work.

## Rate limits

The hosted endpoint limits requests per minute. Without `ANIMARK_API_KEY` the limit is per IP address and shared with everyone behind that address; with a token it is counted per account and depends on your plan. Current numbers: [quota table](https://www.animark.org/docs/integrations/mcp-server#hosted-endpoint-quota-requests-per-minute).

## Security commitments

- **One destination.** The server sends requests only to `https://www.animark.org`, unless you set `ANIMARK_API_URL`. Redirects are refused.
- **Your source is not read.** The bridge never opens or lists your project's source files.
- **No environment collection.** Only the variables above are read. The API key is the only one sent, as the `Authorization` header.
- **No telemetry, no child processes, no obfuscation.**
- **Limited writes:** the `.svg` you request with `outputPath`, and the client configuration files when you run `init`.
- **Pinnable:** `@animark-org/mcp@<version>` (`init` writes the exact version it runs as), with transitive dependencies locked by `npm-shrinkwrap.json`.

**What does leave your machine:** the arguments of each tool call, including the diagram text. An assistant that has read your code may put service, table or host names into that text. Read [docs/enterprise-security.md](docs/enterprise-security.md) before using it on confidential systems.

## Run from source

```bash
git clone https://github.com/animark-org/mcp-server.git
cd mcp-server
npm ci && npm run build && npm test
```

Then configure your client with `"command": "node", "args": ["/absolute/path/to/mcp-server/bin/animark-mcp.js"]`.

## Upgrading from 1.x

2.0.0 replaces the locally bundled server with this bridge. `init` now covers Claude Code and Cursor only, writes project files by default and no longer installs rule files. See [CHANGELOG.md](CHANGELOG.md).

## Code map

| File | Contents |
|---|---|
| [src/index.ts](src/index.ts) | stdio server and command line |
| [src/client.ts](src/client.ts) | Network, file and environment access of the server |
| [src/init.ts](src/init.ts) | The `init` command |
| [src/tools.ts](src/tools.ts) | Tool definitions |
| [src/rules.ts](src/rules.ts) | Instructions and prompt text |
| [skills/animark/](skills/animark/SKILL.md) | Agent Skill: workflow and diagram selection guide |

[Wire protocol](docs/protocol.md)

## Feedback and security

- Bridge and client setup: [issues here](https://github.com/animark-org/mcp-server/issues/new/choose)
- General diagram layout and rendering problems: [animark-org/animark](https://github.com/animark-org/animark/issues/new/choose)
- Vulnerabilities: privately, see [SECURITY.md](SECURITY.md)

## License

[MIT](LICENSE). The license covers this bridge, not the hosted Animark service. The names and logos are covered by [TRADEMARKS.md](TRADEMARKS.md).
