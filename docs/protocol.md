# Wire protocol

What the bridge sends, for auditors and gateway operators. `BASE` is `ANIMARK_API_URL`, default `https://www.animark.org/api/mcp`.

`initialize`, `tools/list` and `prompts/*` are answered locally and cause no network traffic.

## Diagram tools: `POST BASE`

`list_diagram_types`, `validate_dsl`, `lint_architecture` and `render_diagram` are sent as one stateless JSON-RPC 2.0 request (MCP Streamable HTTP, no session, no prior `initialize`):

```http
POST /api/mcp
Content-Type: application/json
Accept: application/json, text/event-stream
Authorization: Bearer <key>        (only when a key is set)

{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"validate_dsl","arguments":{"dsl":"..."}}}
```

The response is a JSON-RPC message (`application/json` or `text/event-stream`) whose `result` is an MCP tool result.

## Cloud tools

| Tool | Request | Success | Errors |
|---|---|---|---|
| `sync_to_cloud` | `POST BASE/sync` with `{title, dsl, projectId?, orgId?}` | `{projectId, url, workspace, diagramType, created, updatedAt}` | `{code, message, errors?}`; `INVALID_DSL` carries `errors` |
| `list_workspaces` | `GET BASE/workspaces` | `{personal, organizations[]}` | `{code, message}` |

Both require `Authorization: Bearer <key>`.
