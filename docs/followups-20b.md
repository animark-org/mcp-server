# Follow-ups after batch 20b (2.4.0)

Not done in this repository; each belongs to another repository or to a person with access.

1. **`animark` facade repository**: after `@animark-org/mcp@2.4.0` is published, change the MCP version it pins or mentions to 2.4.0.
2. **animark-web, MCP documentation page**: document the new optional `style` parameter of `validate_dsl` (boolean; returns style warnings such as literal colors, too many accent colors, font sizes that are too small). Until the service advertises `style` in `tools/list`, bridge 2.4.0 drops it and adds `STYLE_UNSUPPORTED_BY_SERVER` to `warnings`, so the service change should ship before or with the docs.
3. **npmjs.com and GitHub settings** (needs an owner, not done here): configure the Trusted Publisher and the `release` environment as described in `docs/RELEASE.md` before pushing `v2.4.0`.
