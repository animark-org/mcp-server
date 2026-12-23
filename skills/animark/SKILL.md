---
name: animark
description: >-
  Draw, update and check diagrams with Animark (diagrams as code, `.animark` / `.amk` files). Use when the user
  wants to visualize or document system architecture, cloud or microservice topology, C4 views, sequence
  diagrams, database ER schemas, state machines, dependency graphs or data lineage; to diagram
  infrastructure-as-code from Terraform, Kubernetes, Docker Compose or SQL DDL; to simulate failure blast
  radius; or to create, edit, validate or render any `.animark` or `.amk` file.
license: MIT
---

# Animark diagrams

Animark turns a text DSL into animated diagrams (40 types). The first line of the DSL is the diagram type.
This skill takes you from real source files to a validated `.animark` file in the repository.

## Tools

The Animark MCP server provides these tools. Clients may prefix the names (for example `mcp__animark__validate_dsl`).

| Tool | Required | Optional |
|---|---|---|
| `list_diagram_types` | none | none |
| `validate_dsl` | `dsl`, optional `style` (style warnings) | none |
| `lint_architecture` | `dsl` | `fanoutThreshold` (1–100, default 6) |
| `render_diagram` | `dsl` | `theme` (`light` \| `dark`), `outputPath` (relative, ends in `.svg`) |
| `sync_to_cloud` | `title`, `dsl` | `projectId`, `orgId` |
| `list_workspaces` | none | none |

`sync_to_cloud` and `list_workspaces` need `ANIMARK_API_KEY`; the other four do not. `dsl` is limited to 100,000 characters.
A client connected straight to the hosted endpoint may also list `sync_from_codebase` (required: `manifest`);
use it only if it is in your tool list.

If the tools are missing, tell the user to run `npx @animark-org/mcp@2.4.1 init` and restart the client.
You may still draft DSL, but say clearly that it has not been validated.

## Privacy rules (apply to every step)

- DSL text is sent to the Animark service, and a `studioUrl` carries the diagram source inside the link.
- Never put secrets, tokens, passwords, connection strings, private keys, personal data or internal-only
  addresses in DSL or `.animark` files. Name the thing by its role: `Orders DB`, not its host or URL.
- Do not read `.env` or credential files to draw a diagram.
- Ask before calling `sync_to_cloud`: it saves content to the user's cloud workspace.

## Step 1 — Collect real context

Read what the user pointed to before drawing: source code, `docker-compose.yml`, `*.tf`, Kubernetes YAML,
SQL DDL, API routes or a design document.

- Every node, table, service and edge must come from something you read. Do not invent components to make
  the picture look complete.
- If a relationship is inferred rather than stated, say so in your reply or leave it out.
- If the sources are missing or ambiguous, ask which system or flow to draw.

## Step 2 — Choose the type and split

| The question is about | Type |
|---|---|
| Cloud or container topology: VPC, zones, services, databases | `architecture` |
| System context, containers and components (C4 model) | `c4` |
| Requests and responses between actors over time | `sequence` |
| Database tables, keys and relations | `er` |
| Lifecycle of an object, state transitions | `state` |
| Package or service dependencies, upgrade impact | `dependency` |
| Outage cascade, single point of failure, chaos drill | `blastradius` |
| A process or algorithm with branches, when nothing above fits | `flowchart` |

For anything else, call `list_diagram_types` and start from the skeleton it returns for that type. Do not
guess the syntax of a less common type. To pick among all 40 types, or to work out a layout problem, read
[references/diagram-selection.md](references/diagram-selection.md).

Keep one diagram to about 5–15 nodes. For a larger system, draw one overview and one file per subsystem, then
connect them with `@link <nodeId> <target>`, where `<nodeId>` is a node declared in the same file:

```animark
flowchart
title Checkout overview
node gateway : API Gateway
node payment : Payment Service { current: true }
node orders : Orders DB

gateway -> payment
payment -> orders

@link payment "./payment.animark"
```

A relative path such as `"./payment.animark"` becomes a clickable drill-down after both files are imported
together with Animark Studio's batch import. Rendering a single file does not follow it. The reference file
lists the other target forms.

## Step 3 — Validate, fix, render

Write the DSL, then always check it with the tools. Do not hand over unchecked DSL.

1. Call `validate_dsl` with `style: true`. It returns `{ valid, diagramType, errors[], warnings? }`; each entry has `message`,
   and usually `code` and `line`.
2. Fix every error at the reported line and validate again.
3. Read `warnings` even when `valid` is `true`:
   - `LAYOUT_FALLBACK`: the layout engine degraded to a fallback arrangement. Simplify the graph (split it,
     remove redundant or cyclic edges, shorten labels) and validate again.
   - `STYLE_UNSUPPORTED_BY_SERVER`: you passed `style: true` but the service is too old to check styles. Ignore it.
   - `STYLE_NOT_CHECKED`: the bridge could not ask the service about `style` this time. Validate again.
   - `PIN_SYNTAX`, `LINK_SYNTAX`: an `@pin` or `@link` line was ignored. Correct it.
   - Findings about the system itself, such as `CHORD_CIRCULAR_DEPENDENCY_DETECTED`: report them to the user.
     Do not delete real relationships to silence them.
4. For `architecture`, `c4`, `deployment`, `flowchart` and `component`, also call `lint_architecture`. It reports
   `ARCH_DIRECT_DB_BYPASS`, `ARCH_CYCLIC_DEPENDENCY`, `ARCH_SINGLE_POINT_DATABASE`, `ARCH_UNBOUNDED_FANOUT`
   and `ARCH_ORPHAN_INFRA_NODE`. Fix mistakes in the diagram; report real design risks instead of hiding them.
5. Call `render_diagram`, show the PNG preview if one is returned, and give the user the `studioUrl`.

**Stop after 3 fix attempts.** If it still fails, show the DSL and the remaining diagnostics and ask the user.

### When validation reports errors

`validate_dsl` errors carry the line number and the correct form. Fix them one by one as the message says, and
validate again until there are **zero errors and zero warnings**. The exceptions are the warnings above that you
cannot remove by editing: findings about the system itself, and `STYLE_UNSUPPORTED_BY_SERVER`.

Habits from Mermaid:

| Accepted as aliases | Reported (rewrite the line) |
|---|---|
| Flowchart: `-->\|yes\|`, `-- yes -->`, `-.->`, `==>`, `<-`, `a -> b -> c`, `a -> b & c` | `#` comments (use `//`) |
| Sequence: `->>`, `-->>`, `-)`, `+` / `-` suffixes, `participant c as Carol` | Shapes such as `a{Cached?}`: declare `node a : Cached? { shape: diamond }` |
| Trailing `//` and `%%` comments | `---`, `classDef` / `style`, `click`, `note right of` |

`-->` is a dashed line in Animark, not Mermaid's solid one. `autonumber` is ignored with a warning. This is not
the full list: see "Common mistakes" in the syntax reference,
<https://www.animark.org/docs/reference/syntax#common-mistakes>.

### Flow and particles

`particles: true` makes a link flow while the diagram plays.

| Diagram types | `particles: true` | Flows without it |
|---|---|---|
| `sequence` | Do not write it (`unsupported-particles`) | Yes: messages play one by one in order; the flow pauses while Chaos Sim is on |
| `tracing` | Not needed | Yes |
| `kanban`, `wbs`, `tree`, `fishbone`, `gantt`, `capabilitymap`, `gitgraph`, `timeline`, `quadrant` | No visible effect; do not write it | No |
| All other types | Works on links; keep it on the main path | No |

### Syntax reminders

- Highlight with `current: true` (the node the story is about) and `critical: true` (bottleneck or failure).
  Not every type accepts them: `architecture` rejects both. Never write `isActive` or `isCrit`.
- `@pin` exists only in 16 types (curved: `c4`, `contextmap`, `eventstorming`, `dependency`, `tree`; orthogonal: `flowchart`,
  `architecture`, `class`, `er`, `blastradius`, `state`, `deployment`, `block`, `ibd`, `package`, `org`). Never write it
  for other types. Chaos Sim covers 17 types (16 graph types plus `sequence`); details in the reference file.
- Property blocks are unquoted: `{ status: degraded, particles: true }`.
- Severed or circuit-broken links use `-x` in `blastradius`:

```animark
blastradius
title Database outage
zone r0 [Epicenter] { severity: critical }
zone r1 [Impact] { severity: high }
zone r2 [Isolated] { severity: isolated }
fault db_down(fault)[Database down] in r0 { status: fatal }
service api(service)[Order API] in r1 { status: degraded, critical: true }
barrier breaker(barrier)[Circuit breaker] in r2 { status: tripped }
service users(service)[User service] in r2 { status: healthy }

db_down -> api: [timeouts] { cascade: true, particles: true }
api -> breaker: [error burst] { cascade: true }
breaker -x users: [isolated]
```

- `architecture` has its own statements (`group`, `service`, `junction`) and sided edges:

```animark
architecture
title Web tier

group vpc(cloud)[Production VPC]
service lb(aws-alb)[Load balancer] in vpc
service api(server)[API service] in vpc
service db(database)[Database] in vpc

lb:B --> T:api [HTTPS] { particles: true }
api:B --> T:db [SQL]
```

### Tool errors

| Code | Meaning | What to do |
|---|---|---|
| `MISSING_API_TOKEN` | No API key for a cloud tool | Ask the user to create a token (avatar menu → API Token, or https://www.animark.org/settings/tokens) and set `ANIMARK_API_KEY` in the MCP config |
| `UNAUTHENTICATED` | Key invalid, revoked or expired | Ask for a new token; never ask them to paste it into chat |
| `SSO_REQUIRED` | Organization enforces SSO; the token was revoked | Sign in with SSO and create a new token |
| `INVALID_OUTPUT_PATH` | Bad `outputPath` | Use a relative `.svg` path without `..` |
| `invalid_api_key` | Key invalid, revoked or expired | Ask the user for a new token; never ask them to paste it into chat |
| `anonymous_ip_limit`, `plan_quota_exhausted`, `abuse_limit`, `HTTP_429` | Rate limit | Wait the `Retry-After` seconds, then retry once; do not count it as a fix attempt |
| `quota_unavailable` | Quota service down | Wait the `Retry-After` seconds, then retry |
| `account_suspended` | Account suspended | Tell the user; do not retry |
| `NETWORK_ERROR` | Service unreachable | Report it; do not claim the diagram was validated |
| `FREE_PROJECT_LIMIT_REACHED`, `TEAM_SUBSCRIPTION_REQUIRED`, `FORBIDDEN` | Plan or permission limit | Explain it to the user; do not retry |

A rejected `sync_to_cloud` for invalid DSL returns `{ synced: false, valid: false, errors }`.

## Step 4 — Save and integrate

1. Save the validated DSL as `docs/diagrams/<type>/<name>.animark` (for example
   `docs/diagrams/sequence/call-chain.animark`), or where the repository already keeps diagrams. Look before
   overwriting an existing file, and keep its `@pin`, `@link` and comment lines.
2. Call `render_diagram` with `outputPath` set to the same path ending in `.svg`
   (`docs/diagrams/sequence/call-chain.svg`). If your tool cannot write it, save the returned SVG there yourself.
3. In `docs/diagrams/README.md`, under a heading with the type's display name such as `Sequence` (create it if
   missing), add or update this diagram's entry. Keep every other entry. The entry has:
   - a title;
   - the image, `![<title>](<type>/<name>.svg)`;
   - the Studio link (`studioUrl`);
   - a link to the source, `<type>/<name>.animark`;
   - the full source inside a collapsible `<details>` block, as an `animark` code block, copied exactly from the
     saved file rather than regenerated.
4. Tell the user which files were written, what they were drawn from, anything left out or inferred, and the
   Studio link.

The SVG is a snapshot; render it again when the source changes. Offer the next step that fits; do not apply it
unasked.

**Web pages and docs sites.** Use [`@animark-org/embed`](https://www.npmjs.com/package/@animark-org/embed),
which shows the diagram in a sandboxed iframe. Pass the file content as `dsl`, or a public share slug as `share`.

**Pull request checks.** Add [`animark-org/github-action`](https://github.com/animark-org/github-action) as
`.github/workflows/animark-check.yml`; it posts a visual diff and fails on lint errors:

```yaml
name: Animark check
on: pull_request
permissions:
  contents: read
  pull-requests: write
jobs:
  diagrams:
    runs-on: ubuntu-latest
    steps:
      - uses: animark-org/github-action@v1
        with:
          files: '**/*.animark,**/*.amk'
          fail_on: error
```
