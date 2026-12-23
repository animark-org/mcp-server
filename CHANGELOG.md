# Changelog

## 2.4.1 - 2026-12-23

### Changed
- Skill: diagrams are saved as `docs/diagrams/<type>/<name>.animark` and `.svg`, with an entry in `docs/diagrams/README.md`.
- Skill: sequence diagrams play their messages by themselves and take no `particles`; a table lists where `particles` and automatic flow work; how to fix validation errors, including Mermaid habits.
- Results that contain `SYNTAX_*` errors or warnings (from `validate_dsl`, `render_diagram` or `sync_to_cloud`) now carry a short `hint`.

### Fixed
- A 401 or any other failed check while probing for `validate_dsl` `style` was cached as "not supported" until the client restarted. Only a definite answer from the service is cached now. When the check fails but the call itself succeeds, the warning is `STYLE_NOT_CHECKED`.

## 2.4.0 - 2026-12-21

Works with any Animark service. `validate_dsl` `style` needs a service that supports it; on older ones the bridge drops it and says so in `warnings`.

### Added
- `validate_dsl` accepts an optional `style` (boolean): return style warnings such as literal colors, too many accent colors or font sizes that are too small. The first call with `style` asks the service once (`tools/list`) whether `validate_dsl` supports it and caches the answer in the process. If it does not (or the check fails), `style` is removed before forwarding and the result's `warnings` gets `STYLE_UNSUPPORTED_BY_SERVER`.
- `npm run check-catalog-live`: compares `src/catalog.generated.ts` with `list_diagram_types` on the live service (exit 0 in sync, 1 differs, 2 service unreachable). Runs only in the release workflow.
- `.github/workflows/release.yml`: publishing on a `v*` tag through npm trusted publishing (OIDC, provenance, no `NPM_TOKEN`), approved in the `release` environment. Steps are in `docs/RELEASE.md`.

### Changed
- Error hints are chosen by the `code` in the response body first (`anonymous_ip_limit`, `invalid_api_key`, `plan_quota_exhausted`, `abuse_limit`, `quota_unavailable`, `account_suspended`, plus the plan-limit codes), then by HTTP status. The service's message is kept as is, a `Retry-After` header is written into the hint as seconds, and tokens stay redacted.
- Where to create an API token is now "avatar menu → API Token" (中文：头像菜单 → API 令牌) or https://www.animark.org/settings/tokens, in the error message, README, docs and the skill.
- License changed from ISC to MIT.
- The product name is written "Animark" everywhere (environment variables `ANIMARK_*` are unchanged).
- Third-party GitHub Actions in `ci.yml` are pinned to commit SHAs and updated to `checkout` / `setup-node` v7, which removes the Node 20 deprecation notice.

### Fixed
- A 503 from the quota service no longer shows the generic "HTTP 503" with no advice; it says to retry, with the wait from `Retry-After`.

## 2.3.0 - 2026-12-18

Requires an animark-web server from batch 8e or later (the Animark service, or a runner built from it): older services ignore `colorMode` and `locale` and reject the `paper` / `paper-dark` theme names. `light` / `dark` keep working everywhere.

### Added
- `render_diagram` accepts `theme: paper | paper-dark | light | dark`, `colorMode: semantic | literal` and `locale: en | zh-CN` (default `en`), forwarded to the service

### Changed
- `sync-catalog` now reads animark-web's `src/diagrams/diagrams-manifest.json` (built from the real plugin declarations) instead of scanning source files. The generated lists are alphabetical.

## 2.2.2 - 2026-12-16

### Added
- `npm run sync-catalog` / `npm run check-catalog`: generate `src/catalog.generated.ts` (40 types, `@pin`, Chaos Sim) from the animark-web plugin declarations. Read-only; set `ANIMARK_WEB_DIR` if the repository is not at `../animark-web`.

## 2.2.1 - 2026-12-16

### Added
- `validate_dsl` adds a `PIN_UNSUPPORTED_TYPE` warning when `@pin` is used in one of the 24 types that ignore it.
- Error messages for HTTP 402 / 403 / 429 and plan-limit codes now tell the agent to upgrade or not retry.
- Tests for the 40-type catalog, `@pin` (16 / 24), Chaos Sim (17 / 23), error mapping, token redaction and clean stdout.

### Changed
- Timeouts report "no response within 60s"; API tokens (`amk_...`, `Bearer ...`) are redacted from error output.
- npm package no longer ships `src/`; `homepage` is https://www.animark.org.

## 2.2.0

### Changed
- Documented the low-saturation editorial palette: token form, semantic red / green / orange roles, no hex.
- `@pin` guidance now lists all 16 supported types with their default curved or orthogonal routing, and the 24 unsupported ones.
- Documented Chaos Sim for 17 types (16 graph, 1 sequence) in the guidelines prompt, skill and selection reference.

## 2.1.0

### Added
- Agent Skill in `skills/animark` (workflow and diagram selection reference), included in the npm package.
- README instructions for installing the skill with the Skills CLI, in Claude Code and in Cursor.

### Fixed
- The `diagramming_guidelines` prompt no longer presents `current: true` / `critical: true` as valid for every type: `architecture` rejects both.
- Removed the outdated notes saying the package is not on npm.

## 2.0.0

Rebuilt as a pure open-source protocol bridge. First release built from this repository.

### Breaking
- The server now forwards tool calls over HTTPS. Parsing, validation, linting and rendering happen on the Animark service, so every diagram tool needs network access and sends the diagram text.
- `init` covers Claude Code and Cursor only, writes project files by default (`--global` for user files) and pins the version. `--mode local` is gone, and `--with-rules` writes nothing.
- `ANIMARK_STUDIO_URL` is no longer read. The optional `sharp` dependency is gone.

### Added
- `ANIMARK_API_URL` and `ANIMARK_API_KEY` (the 1.x names still work).
- Server instructions and the `diagramming_guidelines` prompt.
- `npm-shrinkwrap.json`.

### Security
- HTTPS only, redirects refused.
- `outputPath` rejects symbolic links that lead outside the output root.
- `init` refuses symbolic links in project configuration and never prints environment values.

## 1.x

Versions up to 1.1.0 ran as a locally bundled server and were not built from this repository. The security commitments here do not describe them.
