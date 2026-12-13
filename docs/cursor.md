# Cursor

Requires Node.js 20 or newer. (2.0.0 not on npm yet? See "Run from source" in the [README](../README.md).)

## 1. Add the server

In your project directory:

```bash
npx @animark-org/mcp@2.0.0 init --client cursor
```

This writes `./.cursor/mcp.json`. Add `--global` for `~/.cursor/mcp.json`. To do it by hand, or to pass a key for the cloud tools:

```json
{
  "mcpServers": {
    "animark": {
      "command": "npx",
      "args": ["-y", "@animark-org/mcp@2.0.0"],
      "env": { "ANIMARK_API_KEY": "${env:ANIMARK_API_KEY}" }
    }
  }
}
```

Leave out `env` if you do not use the cloud tools. Never commit a literal key.

## 2. Check it

Open Cursor's MCP settings. `animark` should be enabled with 6 tools. Restart Cursor if it is missing.

## 3. Add the diagram rules (optional)

Create `.cursor/rules/animark.mdc` with this header, followed by the text of the `GUIDELINES` constant in [`src/rules.ts`](../src/rules.ts):

```
---
description: AniMark diagramming rules, for requests to draw architecture, call chains, data lineage or dependencies
alwaysApply: false
---
```
