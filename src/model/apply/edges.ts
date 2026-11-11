import type { ErrorCode, OpError } from "../../errors.ts";
import { edgeWidth } from "../../theme/paint.ts";
import { STYLESHEET_SUFFIX, THEMES, themeOf } from "../../theme/themes.ts";
import { endIds, endKind } from "../ends.ts";
import type { Diagram } from "../objects/diagram.ts";
import { DEFAULT_EDGE_KIND, EDGE_KINDS, type Edge } from "../objects/edge.ts";

import { closest } from "../suggest.ts";
import { numberOf, RESET } from "../words.ts";
import { dupError, edgeKindOf, orNone, type State, setType, touch } from "./shared.ts";

// --- Edges ---

/** A link has no direction, so it takes no arrowheads at all (specs/decisions, "Edges meet any side"). */
export function bothOnLink(id: string, i: number, field: string, found: string): OpError {
  return { code: "both-on-link", index: i, field, found, facts: { edge: id, kind: "link" } };
}

/** A style that names no built-in stylesheet and no .grafical file (specs/decisions, "Themes and stylesheets"). */
export function badStyle(style: string, problem: ErrorCode, i: number, field = "style"): OpError {
  return {
    code: problem,
    index: i,
    field,
    found: style,
    facts: { allowed: [...Object.keys(THEMES), `<name>${STYLESHEET_SUFFIX}`] },
  };
}

/** The ends of an edge that name nothing an edge can end at. */
export function unknownEnds(
  d: Diagram,
  ends: { from?: string | undefined; to?: string | undefined },
  i: number,
) {
  const errors: OpError[] = [];
  for (const field of ["from", "to"] as const) {
    const end = ends[field];
    if (end === undefined || endKind(d, end) !== undefined) continue;
    errors.push({
      code: "unknown-node",
      index: i,
      field,
      found: end,
      facts: { near: closest(end, endIds(d)) },
    });
  }
  return errors;
}

export function addEdge(
  s: State,
  e: {
    id: string;
    from: string;
    to: string;
    type?: string | undefined;
    label?: string | undefined;
    both: boolean;
    pass: boolean;
  },
  i: number,
): OpError[] {
  const d = s.d;
  const errors = unknownEnds(d, e, i);
  const dup = dupError(d, e.id, i);
  if (dup) errors.push(dup);
  const kind = edgeKindOf(e.type) ?? DEFAULT_EDGE_KIND;
  if (e.both && kind === "link") errors.push(bothOnLink(e.id, i, "both", "on"));
  if (errors.length > 0) return errors;
  const edge: Edge = { id: e.id, from: e.from, to: e.to, kind };
  if (e.label !== undefined) edge.label = e.label;
  if (e.both) edge.both = true;
  if (e.pass) edge.pass = true;
  d.edges.push(edge);
  touch(s, e.id);
  if (e.type === undefined || edgeKindOf(e.type)) return [];
  return setType(d, edge, e.type, EDGE_KINDS, i);
}

/** An edge's type: a built-in one, one of the diagram's own, or `-` for none of its own. */
export function edgeType(s: State, e: Edge, raw: string, i: number): OpError[] {
  touch(s, e.id);
  const type = orNone(raw);
  if (type === undefined) {
    delete e.type;
    return [];
  }
  const kind = edgeKindOf(type);
  if (kind !== undefined) {
    if (kind === "link" && e.both === true) return [bothOnLink(e.id, i, "type", type)];
    delete e.type;
    e.kind = kind;
    return [];
  }
  return setType(s.d, e, type, EDGE_KINDS, i);
}

/** An edge's weight: a level, a width in pixels, or thin again (specs/decisions, "Edge weights"). */
export function edgeWeight(s: State, e: Edge, raw: string, i: number): OpError[] {
  const weight = raw === RESET ? undefined : numberOf(raw);
  if (typeof weight === "string") {
    const P = themeOf(s.d).paint;
    if (edgeWidth({ weight }, P) === undefined) {
      const allowed = ["thin", "thick", ...Object.keys(P.edge.weights)];
      return [
        {
          code: "unknown-weight",
          index: i,
          field: "weight",
          found: weight,
          facts: { edges: [e.id], near: closest(weight, allowed), allowed },
        },
      ];
    }
  }
  if (weight === undefined || weight === "thin") delete e.weight;
  else e.weight = weight;
  touch(s, e.id);
  return [];
}
