# Batch 20b: MCP bridge alignment (2.4.0)

Not pushed, not tagged, not published. Releasing is described in `docs/RELEASE.md`.

## Changes

- **`validate_dsl` `style`**: new optional boolean (style warnings: literal colors, too many accent colors, font sizes that are too small). The first call with `style` sends one `tools/list` to the service and reads whether `validate_dsl` has `style` in its `inputSchema`; the answer is cached for the process (a failed check means "not supported" and never affects the original call). If unsupported, `style` is removed before forwarding and `warnings` gets `STYLE_UNSUPPORTED_BY_SERVER`. `sync_from_codebase` is not forwarded.
- **Error hints**: chosen by the body `code` first, then by HTTP status. Codes and statuses checked against animark-web `src/server/mcp/quota.ts`: `anonymous_ip_limit` 429, `invalid_api_key` 401, `plan_quota_exhausted` 429, `abuse_limit` 429, `quota_unavailable` 503, `account_suspended` 403. A `Retry-After` header is written into the hint in seconds. The service's message is kept as is; tokens stay redacted.
- **Token location**: avatar menu → API Token (中文：头像菜单 → API 令牌), or https://www.animark.org/settings/tokens, in `client.ts`, both READMEs, `docs/` and the skill.
- **`npm run check-catalog-live`**: compares `catalog.generated.ts` with the live `list_diagram_types` (0 in sync, 1 differs, 2 unreachable). Only `release.yml` runs it.
- **Release**: new `.github/workflows/release.yml` (verify job, then publish job in the `release` environment, OIDC, provenance, no `NPM_TOKEN`, no `registry-url`, npm >= 11.5.1 check, no token variables). Same shape as the embed repository, except that the build runs before the tests because the tests use `dist/`. `docs/RELEASE.md` has the npm and GitHub setup, the tag commands and the post-publish checklist.
- **Actions pinned**: `ci.yml` and `release.yml` use `actions/checkout` and `actions/setup-node` v7 at the same commit SHAs as the embed repository (tag in a trailing comment). This removes the Node 20 deprecation notice seen in CI.
- **License MIT** (`LICENSE` with the trademark note kept, `package.json`, the skill, READMEs, shrinkwrap). **Brand** written "Animark" everywhere except the trademark clause in `LICENSE`; `ANIMARK_*` variables unchanged. **Version 2.4.0** in `package.json`, `src/version.ts`, `npm-shrinkwrap.json`, README and docs; CHANGELOG written.
- `docs/followups-20b.md`: what other repositories still need.

## Verification

typecheck, build, tests (including new `test/align-20b.test.mjs`: style supported / unsupported / probe failure / probed once; every error code, Retry-After, message kept, token redaction), `npm pack --dry-run`, `check-catalog-live` against the live service, and `actionlint` on both workflows all pass. See the batch report for the output.

## Before releasing

Trusted Publisher on npmjs.com and the `release` environment must exist first (`docs/RELEASE.md`). Neither was touched here.
