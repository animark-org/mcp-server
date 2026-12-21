/** Text given to the AI client: short instructions on initialize, the full guidelines as an MCP prompt. */

export const INSTRUCTIONS = `Animark draws animated diagrams from a text DSL (40 types). The first line of the DSL is the diagram type.
Pick the most specific type rather than defaulting to flowchart; list_diagram_types gives a skeleton for each.
Workflow: validate_dsl until valid, then render_diagram, then share the DSL and studioUrl with the user.
Diagram text is sent to the Animark service for processing: do not put secrets, credentials or personal data in it.`;

export const GUIDELINES = `## Animark Diagramming Guidelines

Use the **animark** MCP server whenever the user asks to draw, visualise, explain or review architecture,
call chains, data flow, failure impact, dependencies or any process. Animark renders 40 diagram types as
animated, themeable diagrams. **Do not default to a basic \`flowchart\`** — pick the most specific type below.

### 1. Scenario routing (first line of the DSL is the diagram type)

| DSL header | Use when the code / question is about |
|---|---|
| \`tracing\` | microservice call latency / RPC timeout / long-tail root cause (OTel / Jaeger spans) |
| \`blastradius\` | single point of failure, outage cascade, chaos drill, circuit-breaker isolation, STRIDE paths |
| \`lineage\` | ETL / Kafka / Flink / lakehouse data flow, table-level lineage, downstream impact |
| \`architecture\` | cloud-native topology: regions, multi-AZ, VPC, services and databases with icons |
| \`c4\` | C4 model: system context / container / component views |
| \`chord\` | module coupling, circular dependency detection between packages or bounded contexts |
| \`wardley\` | strategic evolution of components along the value chain (genesis → commodity) |
| \`consensus\` | Raft / Paxos leader election, quorum, 2PC / Saga / Temporal workflow mesh |
| \`sequence\` | request / response interaction between actors in time order |
| \`flowchart\` | generic process or algorithm branching (use only when nothing more specific fits) |
| \`state\` | state machines and lifecycle transitions |
| \`pipeline\` | CI/CD or build stages and gates |
| \`journey\` | user journey with satisfaction scoring |
| \`decision\` | decision tree / rule evaluation |
| \`swimlane\` | cross-team or cross-role process with handoffs |
| \`kanban\` | work-in-progress board with columns and cards |
| \`dependency\` | package / service dependency graph, impact of upgrading a library |
| \`class\` | OO class structure, inheritance, composition |
| \`er\` | database schema, tables and foreign keys |
| \`deployment\` | nodes, containers and artifacts deployed on infrastructure |
| \`component\` | components, interfaces and ports of one system |
| \`usecase\` | actors and use cases, system boundary |
| \`package\` | package / namespace / module nesting |
| \`mindmap\` | brainstorm or concept hierarchy radiating from one root |
| \`wbs\` | work breakdown structure for project scope |
| \`org\` | organization chart / reporting lines |
| \`tree\` | file / directory or generic hierarchical tree |
| \`fishbone\` | fishbone root-cause analysis by cause category |
| \`gantt\` | schedule with tasks, durations and dependencies |
| \`requirement\` | SysML-style requirements and trace links |
| \`block\` | block diagram of subsystems and connections |
| \`ibd\` | SysML internal block diagram with ports and flows |
| \`parametric\` | SysML parametric constraints and equations |
| \`contextmap\` | DDD context map: bounded contexts and relationship patterns |
| \`eventstorming\` | event storming: events, commands, aggregates, policies |
| \`capabilitymap\` | business capability map by domain and maturity |
| \`gitgraph\` | branching / merge / release history |
| \`timeline\` | chronological milestones, incident or release history |
| \`sankey\` | quantified flow between stages (traffic, cost, conversion) |
| \`quadrant\` | 2x2 prioritisation (value vs effort, risk vs impact, ADR trade-offs) |

Call \`list_diagram_types\` when unsure; it returns a minimal valid skeleton for every type.

### 2. DSL v3.2 hard constraints

- Highlight the node the story is about with \`current: true\`, and the bottleneck / failing / critical-path element with \`critical: true\`.
  Not every type accepts them: \`architecture\` rejects both. **Never** emit the deprecated \`isActive\` or \`isCrit\`.
- Circuit-breaker / severed links use the \`-x\` operator (e.g. \`breaker -x member_center: [short-circuit] { severed: true }\`).
- \`@pin <nodeId> (<x>, <y>)\` fixes a node position, only in these 16 types. Curved routing (stays smooth cubic Bezier after a pin or Studio drag unless an edge sets \`routing: orthogonal\`): \`c4\`, \`contextmap\`, \`eventstorming\`, \`dependency\`, \`tree\`. Orthogonal routing: \`flowchart\`, \`architecture\`, \`class\`, \`er\`, \`blastradius\`, \`state\`, \`deployment\`, \`block\`, \`ibd\`, \`package\`, \`org\`. Never emit \`@pin\` for any other type.
- Chaos Sim (click to inject failures in Studio) works in 17 types. Graph mode (16): \`architecture\`, \`c4\`, \`flowchart\`, \`blastradius\`, \`deployment\`, \`component\`, \`dependency\`, \`block\`, \`ibd\`, \`tracing\`, \`lineage\`, \`pipeline\`, \`consensus\`, \`eventstorming\`, \`state\`, \`swimlane\`: solid sync edges propagate down/degraded status downstream; dashed async queue edges damp it to \`DEGRADED\`; nodes marked \`circuit-breaker\` / \`熔断\` become \`isolated\` and stop the fault reaching protected downstream nodes. Sequence mode (1): \`sequence\`: clicking a sync call arrow cycles normal / timeout / error; an error blocks later messages that need the return value and activates \`alt\` / \`else\` fallback branches; a timeout only raises latency. The other 23 types have no Chaos Sim.
- Property dictionaries are concise and unquoted: \`{ status: error, tag: Timeout 504, particles: true }\`. No JSON quotes, no trailing commas.
- Colors: prefer the default theme (it is low-saturation editorial: neutral light-grey containers). Only override with palette tokens \`<hue><step>\` in property blocks, never hex: hues \`cream\` \`blue\` \`green\` \`orange\` \`red\`, steps 100–900 in hundreds (\`cream50\` is invalid and renders black). Semantic roles: danger \`red100\` fill / \`red500\` stroke / \`red700\` text; healthy \`green500\` / \`green700\`; degraded \`orange500\`; info \`blue500\`.
- Read the real source files first; every node / span / service name must come from the code, never invented.
- Never put secrets, credentials or personal data in the DSL: it is sent to the Animark service.
- Keep a diagram focused (about 5–15 nodes). Split into several diagrams rather than one unreadable one.

### 3. Workflow (always close the loop)

1. Read the relevant code, then draft the DSL.
2. Call \`validate_dsl\`; fix every reported error and re-validate until \`valid: true\`.
3. For \`architecture\` / \`c4\` / \`deployment\` / \`flowchart\` / \`component\` diagrams, also call \`lint_architecture\` and act on each \`remediation\` (non-blocking).
4. Call \`render_diagram\`, show the inline PNG preview to the user.
5. Reply with the DSL in a fenced code block and the **Studio link** (\`studioUrl\`) so the user can open the animated
   particle-flow, critical-path pulse and light/dark theme view in the browser.
`;
