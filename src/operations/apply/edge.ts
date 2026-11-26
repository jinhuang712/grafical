import type { ErrorCode, OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import {
  DEFAULT_EDGE_KIND,
  type Edge,
  type EdgeBend,
  type EdgeKind,
  type EdgeStretch,
  hasLevel,
  type ViaSide,
} from "../../objects/edge.ts";
import type { EdgeSide } from "../../objects/file/fields.ts";
import { stylesheetsAllowed } from "../../objects/file/fields.ts";
import { closest } from "../../objects/file/suggest.ts";
import { numberOf, RESET } from "../../objects/file/words.ts";
import { setLabel, takeLabel } from "../../objects/labels.ts";
import { endIds, endKind, passable } from "../../objects/members.ts";
import { builtInType } from "../../objects/type.ts";
import { hasHead, isEdgeType, type Paint, stated } from "../../theme/paint.ts";
import { weightLevels } from "../../theme/themes.ts";
import type { OpOf } from "../ops.ts";
import { paintOf, unknownEdge, unknownNode } from "./find.ts";
import { follow } from "./like.ts";
import {
  badValue,
  dupError,
  firstRefusal,
  missingField,
  optional,
  orNone,
  type Run,
  type State,
  touch,
} from "./shared.ts";
import { ownOf, styleOf } from "./style.ts";
import { setType } from "./type.ts";

// --- Edges ---

/**
 * An edge whose type draws no arrowhead, as a link has no direction, takes no arrowheads at all (specs/decisions,
 * "Edges meet any side"): the refusal names the edge and its type.
 */
export function bothOnLink(
  e: { id: string; type: EdgeKind },
  i: number,
  field: string,
  found: string,
): OpError {
  return { code: "both-on-link", index: i, field, found, facts: { edge: e.id, type: e.type } };
}

/** A style that names no built-in stylesheet and no .grafical file (specs/decisions, "A stylesheet is a .grafical file, and the built-in ones form a library"). */
export function badStyle(
  style: string,
  problem: ErrorCode,
  builtIn: readonly string[],
  i: number,
  field = "style",
): OpError {
  return {
    code: problem,
    index: i,
    field,
    found: style,
    facts: { allowed: stylesheetsAllowed(builtIn) },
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

/** A new edge's facts. */
interface NewEdge {
  id: string;
  from: string;
  to: string;
  type?: string | undefined;
  label?: string | undefined;
  both: boolean;
  pass: boolean;
}

/** Adds an edge between two ends, with its type when that is not a built-in kind, or returns why it cannot be added. */
export function addEdge(s: State, e: NewEdge, i: number): OpError[] {
  const d = s.d;
  const errors = unknownEnds(d, e, i);
  const dup = dupError(d, e.id, i);
  if (dup) errors.push(dup);
  const P = paintOf(s);
  const kind = edgeKindOf(P, e.type) ?? DEFAULT_EDGE_KIND;
  // A type of the diagram's own draws the heads its chain states.
  const type = e.type ?? kind;
  const head = stated(P, d.types, type, "head");
  if (e.both && head?.value === "off") {
    errors.push(bothOnLink({ id: e.id, type: head.by }, i, "both", "on"));
  }
  if (errors.length > 0) return errors;
  const edge = putEdge(d, e, kind);
  touch(s, e.id);
  if (e.type === undefined || edgeKindOf(P, e.type)) return [];
  return setType(s, edge, e.type, "edge", i);
}

/** Puts the edge a new edge's facts make, of the kind `kind`, last among the diagram's edges. */
function putEdge(d: Diagram, e: NewEdge, kind: EdgeKind): Edge {
  const edge: Edge = { id: e.id, from: e.from, to: e.to, type: kind };
  d.edges.push(edge);
  if (e.label !== undefined) setLabel(d, e.id, { text: e.label });
  if (e.both) edge.both = true;
  if (e.pass) edge.pass = true;
  return edge;
}

/** An edge's type: a built-in one, one of the diagram's own, or `-` for none of its own. */
export function edgeType(s: State, e: Edge, raw: string, i: number): OpError[] {
  touch(s, e.id);
  const type = orNone(raw);
  if (type === undefined) {
    e.type = builtInType(s.d.types, e.type);
    return [];
  }
  const P = paintOf(s);
  const kind = edgeKindOf(P, type);
  if (kind !== undefined) {
    if (!hasHead(P, s.d.types, kind) && e.both === true) {
      return [bothOnLink({ id: e.id, type: kind }, i, "type", type)];
    }
    e.type = kind;
    return [];
  }
  return setType(s, e, type, "edge", i);
}

/** An edge's weight: a level, a width in pixels, or thin again (specs/decisions, "Edge weights"). */
export function edgeWeight(s: State, e: Edge, raw: string, i: number): OpError[] {
  const weight = raw === RESET ? undefined : numberOf(raw);
  if (typeof weight === "string") {
    const levels = weightLevels(s.themes.of(s.d.stylesheet));
    if (!hasLevel(weight, levels)) {
      const allowed = ["thin", "thick", ...levels];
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

/** Sets the facts of each edge `edge --set` names, and adds the ones that do not exist yet. */
export const edgeSet: Run<"edge.set"> = (s, op, i) => {
  const d = s.d;
  for (const id of op.ids) {
    const was = d.edges.find((x) => x.id === id);
    const errors = firstRefusal([
      () => (was === undefined ? createEdge(s, op, id, i) : edgeFacts(s, was, op, i)),
      () => {
        const e = d.edges.find((x) => x.id === id) as Edge;
        const steered = steering(s, e, op, i);
        if (steered.length === 0) ownOf(s, "edge", e, id, op);
        return steered;
      },
    ]);
    if (errors.length > 0) return errors;
  }
  return [];
};

/** Adds the edge `edge --set` names, which needs both its ends. */
function createEdge(s: State, op: OpOf<"edge.set">, id: string, i: number): OpError[] {
  const missing = (["from", "to"] as const).filter((f) => op[f] === undefined);
  if (missing.length > 0) return missing.map((f) => missingField(f, i));
  return addEdge(
    s,
    {
      id,
      from: op.from as string,
      to: op.to as string,
      type: optional(op.type),
      label: optional(op.label),
      both: op.both === "on",
      pass: op.pass === "on",
    },
    i,
  );
}

/** The facts `edge --set` changes on an edge that exists: its ends, type, label and arrowheads. */
function edgeFacts(s: State, e: Edge, op: OpOf<"edge.set">, i: number): OpError[] {
  return firstRefusal([
    () => edgeEnds(s, e, op, i),
    () => (op.type === undefined ? [] : edgeType(s, e, op.type, i)),
    () => {
      edgeLabel(s, e, op.label);
      return edgeBoth(s, e, op.both, i);
    },
    () => {
      edgePass(s, e, op.pass);
      return [];
    },
  ]);
}

/** Moves an edge's ends to the ones the operation gives, when they differ. */
function edgeEnds(s: State, e: Edge, op: OpOf<"edge.set">, i: number): OpError[] {
  const from = op.from !== undefined && op.from !== e.from ? op.from : undefined;
  const to = op.to !== undefined && op.to !== e.to ? op.to : undefined;
  if (from === undefined && to === undefined) return [];
  const errors = unknownEnds(s.d, { from, to }, i);
  if (errors.length > 0) return errors;
  if (from !== undefined) e.from = from;
  if (to !== undefined) e.to = to;
  touch(s, e.id);
  return [];
}

/** An edge's label, or none with `-`, which takes how the label sits and looks too. */
function edgeLabel(s: State, e: Edge, label: string | undefined) {
  if (label === undefined) return;
  if (label === RESET) takeLabel(s.d, e.id);
  else setLabel(s.d, e.id, { text: label });
  touch(s, e.id);
}

/** Whether an edge has arrowheads at both ends, which a link refuses. */
function edgeBoth(s: State, e: Edge, both: string | undefined, i: number): OpError[] {
  if (both === undefined) return [];
  if (both === "off") delete e.both;
  else {
    const head = stated(paintOf(s), s.d.types, e.type, "head");
    if (head?.value === "off") return [bothOnLink({ id: e.id, type: head.by }, i, "id", e.id)];
    e.both = true;
  }
  touch(s, e.id);
  return [];
}

/** Whether an edge may pass through other objects. */
function edgePass(s: State, e: Edge, pass: string | undefined) {
  if (pass === undefined) return;
  if (pass === "off") delete e.pass;
  else e.pass = true;
  touch(s, e.id);
}

/**
 * What steers an edge, new or not (specs/decisions, "An edge is steered by facts and never by coordinates"), its
 * weight, number, styles and the look it follows. `-` gives a fact back to the engine.
 */
function steering(s: State, e: Edge, op: OpOf<"edge.set">, i: number): OpError[] {
  const d = s.d;
  return firstRefusal([
    () => (op.weight === undefined ? [] : edgeWeight(s, e, op.weight, i)),
    () => {
      edgeSides(s, e, op);
      return op.via === undefined ? [] : edgeVia(s, e, op.via, i);
    },
    () => {
      edgeStraight(s, e, op.straight);
      return op.with === undefined ? [] : edgeWith(s, e, op.with, i);
    },
    () => {
      edgeNumber(s, e, "bendAt", op.bendAt);
      edgeNumber(s, e, "stretch", op.stretch);
      edgeNumber(s, e, "number", op.number);
      return op.style === undefined ? [] : styleOf(s, e, e.id, op.style, i);
    },
    () =>
      op.like === undefined
        ? []
        : follow(
            s,
            e.id,
            op.like,
            { all: d.edges, unknown: (x) => unknownEdge(d, x, i, "like") },
            i,
          ),
  ]);
}

/** The sides an edge leaves and enters by; a side not named keeps what it has. */
function edgeSides(s: State, e: Edge, op: OpOf<"edge.set">) {
  if (op.out === undefined && op.in === undefined) return;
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

/** The object an edge passes on its left or right, `<object>:<side>`, or none with `-`. */
function edgeVia(s: State, e: Edge, via: string, i: number): OpError[] {
  const d = s.d;
  if (via === RESET) delete e.via;
  else {
    const cut = via.lastIndexOf(":");
    const allowed = ["<object>:left", "<object>:right", RESET];
    if (cut <= 0) return [badValue("via", via, allowed, i)];
    const object = via.slice(0, cut);
    const side = via.slice(cut + 1);
    if (side !== "left" && side !== "right") return [badValue("via", side, ["left", "right"], i)];
    if (!passable(d, object)) return [unknownNode(d, object, i, "via")];
    e.via = { object, side: side as ViaSide };
  }
  touch(s, e.id);
  return [];
}

/** Whether an edge runs straight. */
function edgeStraight(s: State, e: Edge, straight: string | undefined) {
  if (straight === undefined) return;
  if (straight === "on") e.straight = true;
  else delete e.straight;
  touch(s, e.id);
}

/** The edge another edge runs with, or none with `-`. */
function edgeWith(s: State, e: Edge, raw: string, i: number): OpError[] {
  const other = orNone(raw);
  if (other === undefined) delete e.with;
  else {
    if (!s.d.edges.some((x) => x.id === other)) return [unknownEdge(s.d, other, i, "with")];
    e.with = other;
  }
  touch(s, e.id);
  return [];
}

/** A number an edge holds: where it bends, how far it stretches or its step; `-` takes it off. */
function edgeNumber(
  s: State,
  e: Edge,
  key: "bendAt" | "stretch" | "number",
  raw: string | undefined,
) {
  if (raw === undefined) return;
  if (raw === RESET) delete e[key];
  else if (key === "bendAt") e.bendAt = Number(raw) as EdgeBend;
  else if (key === "stretch") e.stretch = Number(raw) as EdgeStretch;
  else e.number = Number(raw);
  touch(s, e.id);
}

/** A type's built-in edge kind, when it names one the theme `P` declares. */
export function edgeKindOf(P: Paint, type: string | undefined): EdgeKind | undefined {
  return isEdgeType(P, type) ? type : undefined;
}
