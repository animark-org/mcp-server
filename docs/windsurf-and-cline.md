# Windsurf and Cline

Requires Node.js 20 or newer. (2.0.0 not on npm yet? See "Run from source" in the [README](../README.md).)

`init` does not configure these two clients. Both use the same server entry:

```json
{
  "mcpServers": {
    "animark": {
      "command": "npx",
      "args": ["-y", "@animark-org/mcp@2.0.0"]
    }
  }
}
```

For the cloud tools, add `"env": { "ANIMARK_API_KEY": "amk_live_..." }` to your **user-level** file only. Never commit it.

## Windsurf

1. Open `~/.codeium/windsurf/mcp_config.json` (on Windows, `%USERPROFILE%\.codeium\windsurf\mcp_config.json`).
2. Add the entry above, keeping any other servers.
3. Refresh the MCP server list in Cascade, or restart Windsurf.
4. Optional: append the `GUIDELINES` text from [`src/rules.ts`](../src/rules.ts) to your project's `.windsurfrules`.

## Cline

1. In VS Code, open the Cline panel, then **MCP Servers**, then the option to configure MCP servers. This opens `cline_mcp_settings.json`.
2. Add the entry above.
3. Confirm that `animark` shows 6 tools.
4. Optional: add the `GUIDELINES` text to `.clinerules`.

Keep automatic approval off for `sync_to_cloud` if a person should confirm each upload.
