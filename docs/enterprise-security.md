# Enterprise security notes

For reviewers deciding whether `@animark-org/mcp` may run on developer machines. Every claim about the client can be checked in [`src/`](../src): [`client.ts`](../src/client.ts) holds the server's network, file and environment access, and [`init.ts`](../src/init.ts) holds the setup command.

## Data flow

```
AI client ──stdio──> animark-mcp (your machine) ──HTTPS──> www.animark.org
```

The AI client decides what to put in a tool call. The bridge forwards it.

| Sent to the service | When |
|---|---|
| Diagram text (DSL), theme, lint threshold | `validate_dsl`, `lint_architecture`, `render_diagram` |
| Title, DSL, project and team ids | `sync_to_cloud` |
| `Authorization: Bearer <API key>` | Every request, when a key is set |
| `User-Agent: animark-mcp/<version>` and ordinary HTTPS metadata such as your IP address | Every request |

`outputPath` is **not** sent.

**Diagram text can be sensitive.** An assistant that reads your code may draw internal service names, database tables or network topology. If that must not leave your network, do not use this hosted service for those systems. These notes describe the client; for how the service stores or retains data, ask ops@animark.org.

## Commitments

- Outbound requests go only to `https://www.animark.org`, or to the `ANIMARK_API_URL` you set. Plain HTTP is rejected and redirects are refused.
- Your project's source directories are never read or listed.
- Local environment variables are never collected or uploaded. The bridge reads `ANIMARK_API_URL`, `ANIMARK_API_BASE_URL`, `ANIMARK_API_KEY`, `ANIMARK_API_TOKEN` and `ANIMARK_MCP_OUTPUT_DIR`. The one value that is sent is the API key you set, as the authorization header.
- No telemetry, no analytics, no auto-update, no child processes, no obfuscated or minified code.

## File system access

| When | Access |
|---|---|
| `render_diagram` with `outputPath` | Writes that `.svg` inside the output root. `..` and symbolic links leading outside are rejected; the metadata of directories on the path is inspected for this check |
| `init` | Reads and writes `.mcp.json` and `.cursor/mcp.json` in the current directory, or `~/.claude.json` and `~/.cursor/mcp.json` with `--global`, and writes a backup beside each changed file. Symbolic links are refused for project files |

`init` makes no network request. Backups can contain whatever the original held, including API keys: keep them out of version control.

## Pinning and supply chain

- Pin the version: `npx @animark-org/mcp@2.4.1`. Do not use a bare package name or `@latest` in managed configurations. `init` writes the pinned version.
- The published package carries `npm-shrinkwrap.json`, so transitive dependencies resolve to the locked versions.
- Direct dependencies: `@modelcontextprotocol/sdk` (protocol) and `zod` (tool schemas). The SDK installs further packages, including HTTP server libraries that this bridge does not import.
- To vendor it instead, mirror the package in your registry or build from a tagged commit with `npm ci`.

Versions up to 1.1.0 are a different program and are not covered by this document.

## Network controls

- Allow outbound HTTPS to `www.animark.org:443` only. (`npx` itself also needs your package registry.)
- Behind an HTTP proxy, Node.js 24 or newer honours `HTTPS_PROXY` when `NODE_USE_ENV_PROXY=1` is set.
- `ANIMARK_API_URL` changes where diagram text and the API key are sent. Treat it as a security-relevant setting, and review project-level MCP configuration files that set it.

## API keys

A key grants write access to the owning account's workspaces. Supply it through the environment or your secret manager, never in a committed file, and revoke it under avatar menu → **API Token** (https://www.animark.org/settings/tokens) if exposed.
