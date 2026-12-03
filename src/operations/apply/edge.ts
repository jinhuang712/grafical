import type { ErrorCode, OpError } from "../../core/errors.ts";
import { builtInType } from "../../objects/classes/type.ts";
import type { Diagram } from "../../objects/diagram.ts";
import {
  DEFAULT_EDGE_KIND,
  EDGE_ATTRIBUTES,
  EDGE_ENDS,
  type Edge,
  type EdgeKind,
  type EdgeVia,
  hasLevel,
  type ViaSide,
} from "../../objects/edges/edge.ts";
import { stylesheetsAllowed } from "../../objects/file/fields.ts";
import { closest } from "../../objects/file/suggest.ts";
import { numberOf, RESET } from "../../objects/file/words.ts";
import { setLabel, takeLabel } from "../../objects/labels.ts";
import { among, passable } from "../../objects/members.ts";
import { hasHead, isEdgeType, type Paint, stated } from "../../theme/paint.ts";
import { weightLevels } from "../../theme/themes.ts";
import type { OpOf } from "../ops.ts";
import { bothOnLink, paintOf, unknownNode } from "./find.ts";
import { likeCycle } from "./like.ts";
import {
  badValue,
  dupError,
  firstRefusal,
  missingField,
  optional,
  orNone,
  type Run,
  type State,
  settled,
  touch,
} from "./shared.ts";
import { styleOf } from "./style.ts";
import { setType } from "./type.ts";

// --- Edges ---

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
  const errors = EDGE_ENDS.unknown(e, among(d), i);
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
  const given = { weight: weight === "thin" ? undefined : weight };
  return settled(s, e.id, EDGE_ATTRIBUTES.set(e, given, among(s.d), i));
}

/** Sets the facts of each edge `edge --set` names, and adds the ones that do not exist yet. */
export const edgeSet: Run<"edge.set"> = (s, op, i) => {
  const d = s.d;
  for (const id of op.ids) {
    const was = d.edges.find((x) => x.id === id);
    const errors = firstRefusal([
      () => (was === undefined ? createEdge(s, op, id, i) : edgeFacts(s, was, op, i)),
      () => steering(s, d.edges.find((x) => x.id === id) as Edge, op, i),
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
      return op.both === "on" ? bothOn(s, e, i) : [];
    },
  ]);
}

/** Moves an edge's ends to the ones the operation gives, when they differ. */
function edgeEnds(s: State, e: Edge, op: OpOf<"edge.set">, i: number): OpError[] {
  const from = op.from !== undefined && op.from !== e.from ? op.from : undefined;
  const to = op.to !== undefined && op.to !== e.to ? op.to : undefined;
  if (from === undefined && to === undefined) return [];
  const errors = EDGE_ENDS.unknown({ from, to }, among(s.d), i);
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

/** The refusal of arrowheads at both ends of an edge whose type draws none, as a link does. */
function bothOn(s: State, e: Edge, i: number): OpError[] {
  const head = stated(paintOf(s), s.d.types, e.type, "head");
  return head?.value === "off" ? [bothOnLink({ id: e.id, type: head.by }, i, "id", e.id)] : [];
}

/** An edge's attributes that each set a value or take it back with `-`, or a switch that `off` takes back. */
const PLAIN = [
  "both",
  "pass",
  "out",
  "in",
  "straight",
  "with",
  "bendAt",
  "stretch",
  "number",
  ...EDGE_ATTRIBUTES.own,
] as const;

/**
 * What steers an edge, new or not (specs/decisions, "An edge is steered by facts and never by coordinates"), its
 * weight, number, styles and the look it follows. `-` gives a fact back to the engine.
 */
function steering(s: State, e: Edge, op: OpOf<"edge.set">, i: number): OpError[] {
  const d = s.d;
  return firstRefusal([
    () => (op.weight === undefined ? [] : edgeWeight(s, e, op.weight, i)),
    () => (op.via === undefined ? [] : edgeVia(s, e, op.via, i)),
    () => settled(s, e.id, EDGE_ATTRIBUTES.put(e, op, PLAIN, among(d), i)),
    () => (op.style === undefined ? [] : styleOf(s, e, e.id, op.style, i)),
    () => settled(s, e.id, EDGE_ATTRIBUTES.put(e, op, ["like"], among(d), i)),
    () => likeCycle(d.edges, e, i),
  ]);
}

/** The object an edge passes on its left or right, `<object>:<side>`, or none with `-`. */
function edgeVia(s: State, e: Edge, raw: string, i: number): OpError[] {
  const d = s.d;
  const via = viaOf(d, raw, i);
  if (Array.isArray(via)) return via;
  return settled(s, e.id, EDGE_ATTRIBUTES.set(e, { via }, among(d), i));
}

/** The object and the side the words `<object>:<side>` name, none for `-`, or the refusal of words that name none. */
function viaOf(d: Diagram, raw: string, i: number): EdgeVia | undefined | OpError[] {
  if (raw === RESET) return undefined;
  const cut = raw.lastIndexOf(":");
  const allowed = ["<object>:left", "<object>:right", RESET];
  if (cut <= 0) return [badValue("via", raw, allowed, i)];
  const object = raw.slice(0, cut);
  const side = raw.slice(cut + 1);
  if (side !== "left" && side !== "right") return [badValue("via", side, ["left", "right"], i)];
  if (!passable(d, object)) return [unknownNode(d, object, i, "via")];
  return { object, side: side as ViaSide };
}

/** A type's built-in edge kind, when it names one the theme `P` declares. */
export function edgeKindOf(P: Paint, type: string | undefined): EdgeKind | undefined {
  return isEdgeType(P, type) ? type : undefined;
}
