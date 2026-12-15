/** Facts about the 40 diagram types. The lists come from catalog.generated.ts (npm run sync-catalog). */

import { CHAOS_GRAPH, CHAOS_SEQUENCE, DIAGRAM_TYPES as GENERATED_TYPES, PIN_CURVED, PIN_ORTHOGONAL } from "./catalog.generated.js";

export { CHAOS_GRAPH, CHAOS_SEQUENCE, PIN_CURVED, PIN_ORTHOGONAL };
export const DIAGRAM_TYPES: readonly string[] = GENERATED_TYPES;
export const PIN_TYPES: readonly string[] = [...PIN_CURVED, ...PIN_ORTHOGONAL];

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
