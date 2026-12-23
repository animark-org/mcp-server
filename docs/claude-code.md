# Claude Code

Requires Node.js 20 or newer.

## 1. Add the server

In your project directory:

```bash
npx @animark-org/mcp@2.4.1 init --client claude-code
```

This writes `./.mcp.json`. Add `--global` to make it available in every project, or use Claude Code's own command:

```bash
claude mcp add --scope user animark -- npx -y @animark-org/mcp@2.4.1
```

For the cloud tools, keep the key in each developer's environment and reference it in `.mcp.json`:

```json
{
  "mcpServers": {
    "animark": {
      "command": "npx",
      "args": ["-y", "@animark-org/mcp@2.4.1"],
      "env": { "ANIMARK_API_KEY": "${ANIMARK_API_KEY:-}" }
    }
  }
}
```

## 2. Check it

Run `claude mcp list`, or type `/mcp` inside a session. `animark` should be connected with 6 tools.

## 3. Try it

> Read the order service in this repository and draw its call chain as an Animark sequence diagram. Validate it with style: true and fix every error and warning. Save it to docs/diagrams/sequence/order-flow.animark, render it to docs/diagrams/sequence/order-flow.svg, add it to docs/diagrams/README.md, and give me the Studio link.

The [`animark` skill](../skills/animark/SKILL.md) describes the README entry. Sequence messages play in order by themselves: do not add `particles` (the flow pauses while Chaos Sim is on).

When `validate_dsl` reports errors, each one carries the line number and the correct form: fix them as the messages say until none are left. For Mermaid habits, see [Common mistakes](https://www.animark.org/docs/reference/syntax#common-mistakes).

To make the assistant follow Animark's diagram selection rules every time, copy the text of the `GUIDELINES` constant in [`src/rules.ts`](../src/rules.ts) into your `CLAUDE.md`.

## Troubleshooting

- `npx` not found on Windows: use `"command": "cmd", "args": ["/c", "npx", "-y", "@animark-org/mcp@2.4.1"]`.
- `MISSING_API_TOKEN`: only `sync_to_cloud` and `list_workspaces` need a key.
- `NETWORK_ERROR`: check that `www.animark.org` is reachable, and see [network controls](enterprise-security.md#network-controls).
