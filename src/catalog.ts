/** Static facts about the 40 diagram types, kept in step with animark-web IPlugin declarations (pinMode / chaosMode). */

export const PIN_CURVED = ["c4", "contextmap", "eventstorming", "dependency", "tree"] as const;
export const PIN_ORTHOGONAL = ["flowchart", "architecture", "class", "er", "blastradius", "state", "deployment", "block", "ibd", "package", "org"] as const;
export const PIN_TYPES: readonly string[] = [...PIN_CURVED, ...PIN_ORTHOGONAL];

export const CHAOS_GRAPH = [
  "architecture", "c4", "flowchart", "blastradius", "deployment", "component", "dependency", "block", "ibd",
  "tracing", "lineage", "pipeline", "consensus", "eventstorming", "state", "swimlane",
] as const;
export const CHAOS_SEQUENCE = ["sequence"] as const;

export const DIAGRAM_TYPES: readonly string[] = [
  "tracing", "blastradius", "lineage", "architecture", "c4", "chord", "wardley", "consensus", "sequence", "flowchart",
  "state", "pipeline", "journey", "decision", "swimlane", "kanban", "dependency", "class", "er", "deployment",
  "component", "usecase", "package", "mindmap", "wbs", "org", "tree", "fishbone", "gantt", "requirement",
  "block", "ibd", "parametric", "contextmap", "eventstorming", "capabilitymap", "gitgraph", "timeline", "sankey", "quadrant",
];

export interface LocalWarning {
  code: string;
  message: string;
}

/** First word of the first non-empty, non-comment line, lower-cased. */
export function diagramTypeOf(dsl: string): string | undefined {
  for (const raw of dsl.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === "" || line.startsWith("//") || line.startsWith("#")) continue;
    return line.split(/\s+/)[0]?.toLowerCase();
  }
  return undefined;
}

/** Advisory checks done before the server answers; they never block validation or rendering. */
export function localWarnings(dsl: string): LocalWarning[] {
  const type = diagramTypeOf(dsl);
  const out: LocalWarning[] = [];
  if (type && DIAGRAM_TYPES.includes(type) && !PIN_TYPES.includes(type) && /^\s*@pin\s/m.test(dsl)) {
    out.push({
      code: "PIN_UNSUPPORTED_TYPE",
      message: `\`@pin\` is ignored in "${type}" diagrams. Remove the @pin lines, or use one of: ${PIN_TYPES.join(", ")}.`,
    });
  }
  return out;
}
