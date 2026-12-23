# Choosing a diagram type

All 40 types, grouped by engineering question. The ID is the first line of the DSL. Call `list_diagram_types`
for a minimal valid skeleton of the type you pick, and start from it.

## System and cloud architecture

| ID | Use for | Typical input |
|---|---|---|
| `architecture` | Cloud topology with nested groups (VPC, zone, cluster) and service icons | Terraform, Kubernetes YAML, Docker Compose |
| `c4` | C4 context, container and component views | Service inventory, design documents |
| `deployment` | Environments, nodes, zones and network layout | Deployment manifests, runbooks |
| `component` | Components, interfaces and their dependencies (hexagonal architecture) | Module source, interface definitions |
| `block` | Grid-style overview of subsystems | Design documents |
| `ibd` | SysML internal block diagram: parts, ports, item flows | Systems engineering specifications |
| `parametric` | SysML constraints, equations and parameter bindings | Engineering formulas, performance budgets |
| `package` | Package or namespace hierarchy and dependencies | Source tree, import statements |

## Calls and data flow

| ID | Use for | Typical input |
|---|---|---|
| `sequence` | Messages between actors in time order, protocol handshakes. Messages play in order by themselves (do not write `particles`); the flow pauses while Chaos Sim is on | API handlers, client code |
| `tracing` | Span waterfall for latency and timeout root cause | OTel or Jaeger traces |
| `lineage` | Batch and streaming data lineage, downstream impact | ETL jobs, Kafka or Flink config, dbt models |
| `pipeline` | CI/CD or data pipeline stages | Workflow files, build scripts |
| `sankey` | Quantified flow: traffic, cost, conversion | Metrics exports, billing data |
| `consensus` | Raft or Paxos election, quorum, 2PC, Saga and workflow orchestration | Cluster code, workflow definitions |

## Data models, state and logic

| ID | Use for | Typical input |
|---|---|---|
| `er` | Tables, columns, primary and foreign keys | SQL DDL, migrations, ORM schema |
| `class` | Classes, members, inheritance and association | Object-oriented source |
| `state` | State machines and lifecycles | Status enums, transition code |
| `flowchart` | General process or algorithm with branches | Functions, business rules |
| `decision` | Decision trees and rule routing | Rule definitions, routing code |

## Failure drills and dependency analysis

| ID | Use for | Typical input |
|---|---|---|
| `blastradius` | Outage cascade, single point of failure, circuit breakers, STRIDE paths | Post-mortems, topology, resilience config |
| `dependency` | Service or library dependency graph, upgrade impact | Package manifests, service config |
| `chord` | Coupling strength and circular dependencies between modules | Import or call statistics |
| `fishbone` | Cause-and-effect analysis of one problem | Incident notes, retrospectives |

## Domain design and strategy

| ID | Use for | Typical input |
|---|---|---|
| `contextmap` | DDD bounded contexts and integration patterns | Module boundaries, team ownership |
| `eventstorming` | Actors, commands, aggregates, events and policies along a timeline | Workshop notes, domain events in code |
| `capabilitymap` | Business capabilities by domain, maturity and status | Application portfolio |
| `wardley` | Value chain against evolution, build-or-buy decisions | Strategy notes |
| `quadrant` | 2x2 prioritization: value against effort, risk against impact | Backlog, decision records |
| `requirement` | SysML requirements, verification and traceability | Requirement documents |
| `usecase` | Actors and the functions they use | Product specifications |

## Collaboration and planning

| ID | Use for | Typical input |
|---|---|---|
| `gantt` | Schedule with durations, dependencies and milestones | Project plan |
| `timeline` | Roadmap, architecture evolution, release or incident history | Changelog, roadmap |
| `gitgraph` | Branching, merging, tags and hotfixes | `git log --graph` output |
| `kanban` | Columns and cards for work in progress | Issue lists |
| `swimlane` | Process across teams or roles with handoffs | Operating procedures |
| `journey` | User journey and touchpoints | Research notes, funnels |
| `wbs` | Work breakdown of a project scope | Scope documents |
| `org` | Reporting lines and team structure | Team descriptions |
| `tree` | Generic hierarchy: directories, taxonomies | File listings |
| `mindmap` | Ideas or concepts branching from one topic | Notes |

## Close calls

- `architecture` or `c4`: infrastructure and icons, or logical containers and their responsibilities.
- `architecture` or `deployment`: cloud services, or which artifact runs on which node.
- `sequence` or `tracing`: intended interaction, or measured timings.
- `dependency` or `chord`: direction of dependencies, or how strongly modules couple both ways.
- `pipeline` or `lineage`: stages that run in order, or where data comes from and goes.
- `flowchart`: only when no more specific type fits.

## Drill-down with `@link`

One directive per line: `@link <nodeId> <target>`. The node id must be declared in the diagram; quote it if it
contains spaces. If a node has several `@link` lines, the last one wins.

| Target | Resolves to |
|---|---|
| `"Payment Container"` | A project with that title in the same workspace |
| `project:<projectId>` | A project by ID |
| `share:<shareSlug>` | A publicly shared diagram |
| `template:<slug>` | A built-in template |

```animark
flowchart
node payment : Payment Service
node ledger : Ledger
payment -> ledger
@link payment "Payment Container"
```

- A quoted target is matched as a **project title**. A quoted relative path (`"./payment.animark"`) is turned
  into `project:<id>` only when both files are imported together with Animark Studio's batch import.
- Public pages can follow only `share:` and `template:` targets.
- A line that cannot be parsed is ignored and reported as `LINK_SYNTAX`.

## Fixed positions with `@pin`

`@pin <nodeId> (<x>, <y>)` fixes the centre of a node in layout coordinates.

```animark
flowchart
node a : Ingest
node b : Store
a -> b
@pin a (120, 80)
```

- Supported by 16 types, grouped by default edge routing:
  - Curved (stays a smooth cubic Bezier after a pin or a Studio drag, unless an edge sets `routing: orthogonal`): `c4`, `contextmap`, `eventstorming`, `dependency`, `tree`.
  - Orthogonal: `flowchart`, `architecture`, `class`, `er`, `blastradius`, `state`, `deployment`, `block`, `ibd`, `package`, `org`.
  - Not supported (24 types, do not emit `@pin`): `sequence`, `swimlane`, `timeline`, `gantt`, `gitgraph`, `kanban`, `journey`, `pipeline`, `decision`, `quadrant`, `wardley`, `sankey`, `chord`, `mindmap`, `wbs`, `fishbone`, `requirement`, `usecase`, `parametric`, `component`, `lineage`, `tracing`, `consensus`, `capabilitymap`.
- Values are limited to -20000..20000. The last line for a node wins. A bad line is reported as `PIN_SYNTAX`.
- Do not invent coordinates to tidy a new diagram; let the layout place nodes. Keep existing `@pin` lines when
  editing a file, and remove the line of a node you delete.

## Chaos Sim

Studio's Chaos Sim lets a viewer click to inject failures. It works in 17 types; write the DSL so the
propagation is meaningful, and do not promise it for any other type.

- **Graph mode (16):** `architecture`, `c4`, `flowchart`, `blastradius`, `deployment`, `component`, `dependency`,
  `block`, `ibd`, `tracing`, `lineage`, `pipeline`, `consensus`, `eventstorming`, `state`, `swimlane`.
  - Synchronous solid edges pass a down or degraded state to downstream nodes.
  - Asynchronous dashed queue edges damp it to `DEGRADED` (buffering absorbs the spike).
  - A node labelled `circuit-breaker` / `熔断` becomes `isolated` and stops the fault reaching the downstream nodes it protects.
- **Sequence mode (1):** `sequence`. Clicking a synchronous call arrow cycles normal, timeout, error. An error blocks
  later messages that depend on the return value and activates `alt` / `else` fallback branches; a timeout only
  raises the latency of the chain. The diagram's automatic message flow (no `particles` needed, or wanted) pauses
  while Chaos Sim is on.
- **None (23):** every other type is static structure, schedule or quantitative, with no Chaos Sim.

## Colors

The default theme is low-saturation and editorial: containers are neutral light grey, edges thin. Leave colors
unset unless the color carries meaning.

- Override with palette tokens in property blocks, for example `{ fill: red100, stroke: red500 }`. Do not write hex.
- Token form is `<hue><step>`: hues `cream`, `blue`, `green`, `orange`, `red`; steps `100` to `900` in hundreds.
  Anything else (such as `cream50`) is invalid and renders black.

| Meaning | Tokens |
|---|---|
| Failure, outage (danger) | `red100` fill, `red500` stroke, `red700` text |
| Healthy (success) | `green500` stroke, `green700` text |
| Degraded (warning) | `orange500` |
| Neutral, information | `cream` or `blue500` |

Text color is chosen automatically for contrast; do not set it to compensate for a fill.

## Layout problems

| Symptom | What to try |
|---|---|
| `LAYOUT_FALLBACK` warning | Split the diagram, drop redundant or cyclic edges, shorten labels, validate again |
| Crowded or hard to read | Keep to about 5–15 nodes; move detail into linked diagrams |
| Nodes overlap after editing | Remove stale `@pin` lines |
| `EMPTY_DIAGRAM` or `NO_NODES` | Only a header was parsed; add elements in that type's syntax |
| `UNKNOWN_DIAGRAM_TYPE` | Fix the first line; it must be one of the IDs above |

Some older servers reject `@link` or `@pin` lines. If that happens, check that the client runs
`@animark-org/mcp` 2.x.
