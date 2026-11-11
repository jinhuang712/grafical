import type { ErrorCode, OpError } from "../../errors.ts";
import { edgeWidth } from "../../theme/paint.ts";
import { STYLESHEET_SUFFIX, THEMES, themeOf } from "../../theme/themes.ts";
import { endIds, endKind } from "../ends.ts";
import type { EdgeSide } from "../fields.ts";
import type { Diagram } from "../objects/diagram.ts";
import {
  DEFAULT_EDGE_KIND,
  EDGE_KINDS,
  type Edge,
  type EdgeBend,
  type EdgeKind,
  type EdgeStretch,
  passable,
  type ViaSide,
} from "../objects/edge.ts";
import type { OpOf } from "../ops.ts";
import { closest } from "../suggest.ts";
import { numberOf, RESET } from "../words.ts";
import { follow } from "./like.ts";
import { unknownNode } from "./node.ts";
import { badValue, dupError, missingField, orNone, type Run, type State, touch } from "./shared.ts";
import { ownOf, styleOf } from "./style.ts";
import { setType } from "./type.ts";

// --- Edges ---

/** A link has no direction, so it takes no arrowheads at all (specs/decisions, "Edges meet any side"). */
export function bothOnLink(id: string, i: number, field: string, found: string): OpError {
  return { code: "both-on-link", index: i, field, found, facts: { edge: id, kind: "link" } };
}

/** A style that names no built-in stylesheet and no .grafical file (specs/decisions, "A stylesheet is a .grafical file, and the built-in ones form a library"). */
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

export const edgeSet: Run<"edge.set"> = (s, op, i) => {
  const d = s.d;
  for (const id of op.ids) {
    const was = d.edges.find((x) => x.id === id);
    if (was === undefined) {
      const missing = (["from", "to"] as const).filter((f) => op[f] === undefined);
      if (missing.length > 0) return missing.map((f) => missingField(f, i));
      const errors = addEdge(
        s,
        {
          id,
          from: op.from as string,
          to: op.to as string,
          type: op.type === undefined ? undefined : orNone(op.type),
          label: op.label === undefined ? undefined : orNone(op.label),
          both: op.both === "on",
          pass: op.pass === "on",
        },
        i,
      );
      if (errors.length > 0) return errors;
    } else {
      const errors = edgeFacts(s, was, op, i);
      if (errors.length > 0) return errors;
    }
    const e = d.edges.find((x) => x.id === id) as Edge;
    const errors = steering(s, e, op, i);
    if (errors.length > 0) return errors;
    ownOf(s, "edge", e, id, op);
  }
  return [];
};

/** The facts `edge --set` changes on an edge that exists: its ends, type, label and arrowheads. */
function edgeFacts(s: State, e: Edge, op: OpOf<"edge.set">, i: number): OpError[] {
  const from = op.from !== undefined && op.from !== e.from ? op.from : undefined;
  const to = op.to !== undefined && op.to !== e.to ? op.to : undefined;
  if (from !== undefined || to !== undefined) {
    const errors = unknownEnds(s.d, { from, to }, i);
    if (errors.length > 0) return errors;
    if (from !== undefined) e.from = from;
    if (to !== undefined) e.to = to;
    touch(s, e.id);
  }
  if (op.type !== undefined) {
    const errors = edgeType(s, e, op.type, i);
    if (errors.length > 0) return errors;
  }
  if (op.label !== undefined) {
    if (op.label === RESET) {
      delete e.label;
      delete e.seat;
      delete e.labelAlign;
      delete e.labelStyle;
      delete e.labelLook;
    } else e.label = op.label;
    touch(s, e.id);
  }
  if (op.both !== undefined) {
    if (op.both === "off") delete e.both;
    else if (e.kind === "link") return [bothOnLink(e.id, i, "id", e.id)];
    else e.both = true;
    touch(s, e.id);
  }
  if (op.pass !== undefined) {
    if (op.pass === "off") delete e.pass;
    else e.pass = true;
    touch(s, e.id);
  }
  return [];
}

/**
 * What steers an edge, new or not (specs/decisions, "An edge is steered by facts and never by coordinates"), its
 * weight, number, styles and the look it follows. `-` gives a fact back to the engine.
 */
function steering(s: State, e: Edge, op: OpOf<"edge.set">, i: number): OpError[] {
  const d = s.d;
  if (op.weight !== undefined) {
    const errors = edgeWeight(s, e, op.weight, i);
    if (errors.length > 0) return errors;
  }
  if (op.out !== undefined || op.in !== undefined) {
    // A side not named keeps what it has.
    const side = (given: string | undefined, now: EdgeSide | undefined) =>
      given === undefined ? now : (orNone(given) as EdgeSide | undefined);
    const out = side(op.out, e.out);
    const into = side(op.in, e.in);
    delete e.out;
    delete e.in;
    if (out !== undefined) e.out = out;
    if (into !== undefined) e.in = into;
    touch(s, e.id);
  }
  if (op.via !== undefined) {
    if (op.via === RESET) delete e.via;
    else {
      const cut = op.via.lastIndexOf(":");
      const allowed = ["<object>:left", "<object>:right", RESET];
      if (cut <= 0) return [badValue("via", op.via, allowed, i)];
      const object = op.via.slice(0, cut);
      const side = op.via.slice(cut + 1);
      if (side !== "left" && side !== "right") return [badValue("via", side, ["left", "right"], i)];
      if (!passable(d, object)) return [unknownNode(d, object, i, "via")];
      e.via = { object, side: side as ViaSide };
    }
    touch(s, e.id);
  }
  if (op.straight !== undefined) {
    if (op.straight === "on") e.straight = true;
    else delete e.straight;
    touch(s, e.id);
  }
  if (op.with !== undefined) {
    const other = orNone(op.with);
    if (other === undefined) delete e.with;
    else {
      if (!d.edges.some((x) => x.id === other)) return [unknownEdge(d, other, i, "with")];
      e.with = other;
    }
    touch(s, e.id);
  }
  if (op.bendAt !== undefined) {
    if (op.bendAt === RESET) delete e.bendAt;
    else e.bendAt = Number(op.bendAt) as EdgeBend;
    touch(s, e.id);
  }
  if (op.stretch !== undefined) {
    if (op.stretch === RESET) delete e.stretch;
    else e.stretch = Number(op.stretch) as EdgeStretch;
    touch(s, e.id);
  }
  if (op.number !== undefined) {
    if (op.number === RESET) delete e.step;
    else e.step = Number(op.number);
    touch(s, e.id);
  }
  if (op.style !== undefined) {
    const errors = styleOf(s, e, e.id, op.style, i);
    if (errors.length > 0) return errors;
  }
  if (op.like !== undefined) {
    const errors = follow(s, e.id, op.like, d.edges, (x) => unknownEdge(d, x, i, "like"), i);
    if (errors.length > 0) return errors;
  }
  return [];
}

export function edgeKindOf(type: string | undefined): EdgeKind | undefined {
  return (EDGE_KINDS as readonly (string | undefined)[]).includes(type)
    ? (type as EdgeKind)
    : undefined;
}

export function unknownEdge(d: Diagram, id: string, i: number, field: string): OpError {
  return {
    code: "unknown-edge",
    index: i,
    field,
    found: id,
    facts: {
      near: closest(
        id,
        d.edges.map((e) => e.id),
      ),
    },
  };
}
