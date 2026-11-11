import type { OpError } from "../../errors.ts";
import { shapeOf } from "../../theme/shapes/index.ts";
import { stylesheetProblem } from "../../theme/themes.ts";
import type { EdgeSide } from "../fields.ts";
import type { Diagram } from "../objects/diagram.ts";
import type { Edge, EdgeBend, EdgeStretch, ViaSide } from "../objects/edge.ts";
import { passable } from "../objects/edge.ts";
import { GROUP_KINDS, type Group } from "../objects/group.ts";
import type { LabelAlign } from "../objects/label.ts";
import type { Layer, LayerLook } from "../objects/layer.ts";
import { withWords } from "../objects/legend.ts";
import { MARK_SLOTS, type MarkSlot } from "../objects/mark.ts";
import {
  type DiagramNode,
  everyNode,
  FIXED_SIZE,
  NODE_KINDS,
  type NodeKind,
} from "../objects/node.ts";
import type { SizeMultiple, SizeStep } from "../objects/style.ts";
import { drawnKind, KINDS_OF, sortOfKind } from "../objects/type.ts";
import type { Wall } from "../objects/wall.ts";
import { wallNames } from "../objects/wall.ts";
import type { Op, OpOf } from "../ops.ts";
import { closest } from "../suggest.ts";
import { listOf, RESET } from "../words.ts";
import { addColumn, columnOf, moveColumn } from "./columns.ts";
import { addEdge, badStyle, bothOnLink, edgeType, edgeWeight, unknownEnds } from "./edges.ts";
import { addGroup, joinGroup, leaveGroup } from "./groups.ts";
import { laneOf } from "./lanes.ts";
import { addLayer, addNode, checkAlign, moveLayer, moveNode } from "./nodes.ts";
import { alignNote, setNote } from "./notes.ts";
import {
  badValue,
  buildMark,
  conflicting,
  dupError,
  elsewhere,
  type Found,
  findNode,
  follow,
  fromSteps,
  given,
  holds,
  isStyleErrors,
  type MarkSpec,
  markStyles,
  missingField,
  type NewNode,
  type NodePlace,
  namesOwn,
  nodeKindOf,
  orNone,
  ownOf,
  placed,
  placeOf,
  type State,
  setType,
  stepped,
  stepsGiven,
  styleOf,
  touch,
  unknownEdge,
  unknownGroup,
  unknownLane,
  unknownNode,
  unknownStyle,
  unknownType,
} from "./shared.ts";
import { addWall, removeWall, unique, unknownAmong } from "./walls.ts";

// --- The operations ---

export type Run<N extends Op["op"]> = (s: State, op: OpOf<N>, i: number) => OpError[];

type Said = (id: string) => void;

/** The diagram's title, subtitle and caption. */
function diagramWords(d: Diagram, op: OpOf<"diagram.set">, said: Said) {
  if (op.title !== undefined) {
    d.title = op.title;
    said("title");
  }
  for (const field of ["subtitle", "caption"] as const) {
    const v = op[field];
    if (v === undefined) continue;
    if (v === RESET) delete d[field];
    else d[field] = v;
    said(field);
  }
}

/** The diagram's stylesheet, sizing, styles, own paint and lines. */
function diagramLook(s: State, op: OpOf<"diagram.set">, i: number, said: Said): OpError[] {
  const d = s.d;
  if (op.stylesheet !== undefined) {
    if (op.stylesheet === RESET) delete d.stylesheet;
    else {
      const problem = stylesheetProblem(op.stylesheet);
      if (problem !== undefined) return [badStyle(op.stylesheet, problem, i, "stylesheet")];
      d.stylesheet = op.stylesheet;
    }
    said("stylesheet");
  }
  if (op.sizing !== undefined) {
    if (op.sizing === "fixed") d.sizing = "fixed";
    else delete d.sizing;
    said("sizing");
  }
  if (op.style !== undefined) {
    const styles = markStyles(d, op.style, d.style, i);
    if (isStyleErrors(styles)) return styles;
    if (styles === undefined) delete d.style;
    else d.style = styles;
    touch(s, "style");
  }
  ownOf(s, "diagram", d, "style", op);
  if (op.lines !== undefined) {
    if (op.lines === "round") d.lines = "round";
    else delete d.lines;
    touch(s, "lines");
  }
  return [];
}

/** How the legend runs, where it sits and whether it has a frame. */
function diagramLegend(s: State, op: OpOf<"diagram.set">) {
  const d = s.d;
  if (op.legendRun !== undefined) {
    if (op.legendRun === "across" || op.legendRun === "down") d.legendRun = op.legendRun;
    else delete d.legendRun;
    touch(s, "legend");
  }
  if (op.legendPlace !== undefined) {
    if (op.legendPlace === "under-title" || op.legendPlace === "under-picture") {
      d.legendPlace = op.legendPlace;
    } else delete d.legendPlace;
    touch(s, "legend");
  }
  if (op.legendFrame !== undefined) {
    if (op.legendFrame === "on") d.legendFrame = true;
    else delete d.legendFrame;
    touch(s, "legend");
  }
}

/** Where the title sits: along its side and on which. */
function diagramTitleAt(s: State, op: OpOf<"diagram.set">) {
  const d = s.d;
  if (op.titleAt === undefined && op.titleSide === undefined) return;
  if (op.titleAt === RESET) delete d.titleAt;
  else {
    const at = op.titleAt === undefined ? (d.titleAt?.at ?? 0) : Number(op.titleAt);
    const side =
      op.titleSide === undefined
        ? (d.titleAt?.side ?? "top")
        : op.titleSide === RESET
          ? "top"
          : (op.titleSide as "top" | "bottom");
    d.titleAt = { at, side };
  }
  touch(s, "title");
}

/** The diagram's own facts. A diagram made by this operation names nothing it changed but what follows its making. */
export function diagramSet(s: State, op: OpOf<"diagram.set">, i: number, made = false): OpError[] {
  const said: Said = (id) => {
    if (!made) touch(s, id);
  };
  diagramWords(s.d, op, said);
  const errors = diagramLook(s, op, i, said);
  if (errors.length > 0) return errors;
  diagramLegend(s, op);
  diagramTitleAt(s, op);
  return [];
}

export const layerSet: Run<"layer.set"> = (s, op, i) => {
  const d = s.d;
  for (const [k, id] of op.ids.entries()) {
    const where = placeOf(op, k, op.ids);
    const was = d.layers.find((l) => l.id === id);
    if (was === undefined) {
      const errors = addLayer(
        s,
        id,
        op.label === undefined ? undefined : orNone(op.label),
        where,
        i,
      );
      if (errors.length > 0) return errors;
    } else {
      if (placed(op) && !holds(s, (x) => moveLayer(x, id, where, i))) {
        return [elsewhere(id, "layer", i)];
      }
      if (op.label !== undefined) {
        if (op.label === RESET) {
          delete was.label;
          delete was.labelAt;
        } else was.label = op.label;
        touch(s, id);
      }
    }
    const layer = d.layers.find((l) => l.id === id) as Layer;
    if (op.look !== undefined) {
      if (op.look === RESET) delete layer.look;
      else layer.look = op.look as LayerLook;
      touch(s, id);
    }
    if (op.lane !== undefined) {
      const errors = laneOf(s, id, op.lane, was?.lane, i);
      if (errors.length > 0) return errors;
    }
    if (op.style !== undefined) {
      const errors = styleOf(s, layer, id, op.style, i);
      if (errors.length > 0) return errors;
    }
    ownOf(s, "layer", layer, id, op);
  }
  return [];
};

export const nodeSet: Run<"node.set"> = (s, op, i) => {
  const d = s.d;
  for (const [k, id] of op.ids.entries()) {
    const at = findNode(d, id);
    const where = placeOf(op, k, op.ids);
    const steps = stepsGiven(op);
    if (at === undefined) {
      if (op.label === undefined) return [missingField("label", i)];
      const type = op.type === undefined ? undefined : orNone(op.type);
      const n: NewNode = {
        id,
        label: op.label,
        type,
        sublabel: op.sublabel === undefined ? undefined : orNone(op.sublabel),
        size: op.size === undefined ? undefined : (orNone(op.size) as SizeStep | undefined),
        align: op.align === undefined ? undefined : orNone(op.align),
        ...(stepped(op)
          ? { ...given(op), from: op.from, ...steps }
          : { layer: op.layer, ...where }),
      };
      const errors = addNode(s, n, i);
      if (errors.length > 0) return errors;
      if (type !== undefined && !nodeKindOf(type)) {
        const typed = setType(d, findNode(d, id)?.node, type, NODE_KINDS, i);
        if (typed.length > 0) return typed;
      }
    } else {
      if (placed(op) || stepped(op) || op.layer !== undefined) {
        const move: NodePlace = stepped(op)
          ? { id, ...given(op), from: op.from, ...steps }
          : { id, layer: op.layer ?? at.layer?.id, ...where };
        if (!holds(s, (x) => moveNode(x, move, i))) return [elsewhere(id, "node", i)];
      }
      const errors = nodeFacts(s, at, op, i);
      if (errors.length > 0) return errors;
    }
    const node = findNode(d, id)?.node as DiagramNode;
    if (op.group !== undefined) {
      const group = orNone(op.group);
      if (group === undefined) {
        if (at?.node.group !== undefined) leaveGroup(s, [id]);
      } else {
        const errors = joinGroup(s, group, [id], i, "group", "id");
        if (errors.length > 0) return errors;
      }
    }
    if (op.lane !== undefined) {
      const errors = laneOf(s, id, op.lane, at?.node.lane, i);
      if (errors.length > 0) return errors;
    }
    if (op.column !== undefined) {
      const errors = columnOf(s, id, op.column, at?.node.column, i);
      if (errors.length > 0) return errors;
    }
    if (op.style !== undefined) {
      const errors = styleOf(s, node, id, op.style, i);
      if (errors.length > 0) return errors;
    }
    ownOf(s, "node", node, id, op);
    const sized = multiplesOf(s, node, op, i);
    if (sized.length > 0) return sized;
    if (op.like !== undefined) {
      const errors = follow(s, id, op.like, everyNode(d), (x) => unknownNode(d, x, i, "like"), i);
      if (errors.length > 0) return errors;
    }
  }
  return [];
};

/**
 * A node's multiples of its width and height (specs/decisions, "A node's width and height take a multiple of its
 * size"). A dot or a choice has one size, so it takes none, and a type that makes a node with one a dot is refused.
 */
function multiplesOf(s: State, n: DiagramNode, op: OpOf<"node.set">, i: number): OpError[] {
  const fixed = (field: string, found: string): OpError[] => [
    { code: "fixed-size", index: i, field, found, facts: { kind: n.kind, node: n.id } },
  ];
  for (const k of ["width", "height"] as const) {
    const v = op[k];
    if (v === undefined) continue;
    if (v === RESET) delete n[k];
    else if (FIXED_SIZE.has(n.kind)) return fixed(k, v);
    else n[k] = Number(v) as SizeMultiple;
    touch(s, n.id);
  }
  if (op.type !== undefined && FIXED_SIZE.has(n.kind)) {
    if (n.width !== undefined || n.height !== undefined) return fixed("type", op.type);
  }
  return [];
}

/** The facts `node --set` changes on a node that exists. */
function nodeFacts(s: State, at: Found, op: OpOf<"node.set">, i: number): OpError[] {
  const d = s.d;
  const n = at.node;
  const id = n.id;
  if (op.label !== undefined) {
    n.label = op.label;
    touch(s, id);
  }
  if (op.sublabel !== undefined) {
    if (op.sublabel === RESET) delete n.sublabel;
    else n.sublabel = op.sublabel;
    touch(s, id);
  }
  if (op.type !== undefined) {
    touch(s, id);
    const type = orNone(op.type);
    if (type === undefined) delete n.type;
    else if (nodeKindOf(type) !== undefined) {
      delete n.type;
      n.kind = type as NodeKind;
    } else {
      const errors = setType(d, n, type, NODE_KINDS, i);
      if (errors.length > 0) return errors;
    }
  }
  if (op.size !== undefined) {
    if (op.size === RESET) delete n.size;
    else n.size = op.size as SizeStep;
    touch(s, id);
  }
  if (op.align !== undefined) {
    const to = orNone(op.align);
    if (to === undefined) delete n.align;
    else {
      const layer = findNode(d, id)?.layer;
      if (layer === undefined) return [fromSteps(id, i, "align", to)];
      const e = checkAlign(d, layer.id, to, i);
      if (e) return [e];
      n.align = to;
    }
    touch(s, id);
  }
  return [];
}

export const nodeMove: Run<"node.move"> = (s, op, i) => {
  for (const [k, id] of op.ids.entries()) {
    const move: NodePlace = stepped(op)
      ? { id, ...given(op), from: op.from, ...stepsGiven(op) }
      : { id, layer: op.layer, ...placeOf(op, k, op.ids) };
    const errors = moveNode(s, move, i);
    if (errors.length > 0) return errors;
  }
  return [];
};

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

/** Sets the kind that draws a group: `group` is its default and is never written. */
function setGroupKind(g: Group, kind: string): void {
  if (kind === "group") delete g.kind;
  else g.kind = kind as NonNullable<Group["kind"]>;
}

/**
 * A group's type (specs/decisions, "A group takes a type, and `boundary` draws a dashed frame"): a built-in one, one of
 * the diagram's own group types, or `-` for the built-in type that draws it.
 */
function groupType(s: State, g: Group, id: string, raw: string, i: number): OpError[] {
  const d = s.d;
  if (raw === RESET) delete g.type;
  else if ((GROUP_KINDS as readonly string[]).includes(raw)) {
    delete g.type;
    setGroupKind(g, raw);
  } else {
    const kind = (d.types ?? []).some((x) => x.id === raw) ? drawnKind(d, raw) : undefined;
    if (kind === undefined || !(GROUP_KINDS as readonly string[]).includes(kind)) {
      return [unknownType(d, raw, i, GROUP_KINDS)];
    }
    g.type = raw;
    setGroupKind(g, kind);
  }
  touch(s, id);
  return [];
}

export const groupSet: Run<"group.set"> = (s, op, i) => {
  const d = s.d;
  for (const id of op.ids) {
    const g = d.groups?.find((x) => x.id === id);
    if (g === undefined) {
      if (op.label === undefined) return [missingField("label", i)];
      const errors = addGroup(
        s,
        id,
        op.label,
        op.sublabel === undefined ? undefined : orNone(op.sublabel),
        op.in === undefined ? undefined : orNone(op.in),
        i,
      );
      if (errors.length > 0) return errors;
    } else {
      if (op.label !== undefined) {
        g.label = op.label;
        touch(s, id);
      }
      if (op.sublabel !== undefined) {
        if (op.sublabel === RESET) delete g.sublabel;
        else g.sublabel = op.sublabel;
        touch(s, id);
      }
      if (op.in !== undefined) {
        const parent = orNone(op.in);
        if (parent === undefined) {
          if (g.in !== undefined) leaveGroup(s, [id]);
        } else if (parent !== g.in) {
          const errors = joinGroup(s, parent, [id], i, "in", "id");
          if (errors.length > 0) return errors;
        }
      }
    }
    const group = d.groups?.find((x) => x.id === id) as Group;
    if (op.type !== undefined) {
      const errors = groupType(s, group, id, op.type, i);
      if (errors.length > 0) return errors;
    }
    if (op.style !== undefined) {
      const errors = styleOf(s, group, id, op.style, i);
      if (errors.length > 0) return errors;
    }
    ownOf(s, "group", group, id, op);
    if (op.like !== undefined) {
      const errors = follow(
        s,
        id,
        op.like,
        d.groups ?? [],
        (x) => unknownGroup(d, x, i, "like"),
        i,
      );
      if (errors.length > 0) return errors;
    }
  }
  return [];
};

export const laneSet: Run<"lane.set"> = (s, op, i) => {
  const d = s.d;
  for (const id of op.ids) {
    const lane = d.lanes?.find((x) => x.id === id);
    if (lane === undefined) {
      if (op.label === undefined) return [missingField("label", i)];
      const dup = dupError(d, id, i);
      if (dup) return [dup];
      d.lanes = [...(d.lanes ?? []), { id, label: op.label }];
      touch(s, id);
    } else if (op.label !== undefined) {
      lane.label = op.label;
      touch(s, id);
    }
    const now = d.lanes?.find((x) => x.id === id) as NonNullable<Diagram["lanes"]>[number];
    if (op.style !== undefined) {
      const errors = styleOf(s, now, id, op.style, i);
      if (errors.length > 0) return errors;
    }
    ownOf(s, "lane", now, id, op);
    if (op.like !== undefined) {
      const errors = follow(s, id, op.like, d.lanes ?? [], (x) => unknownLane(d, x, i, "like"), i);
      if (errors.length > 0) return errors;
    }
  }
  return [];
};

export const columnSet: Run<"column.set"> = (s, op, i) => {
  const d = s.d;
  for (const [k, id] of op.ids.entries()) {
    const where = placeOf(op, k, op.ids);
    const c = d.columns?.find((x) => x.id === id);
    if (c === undefined) {
      const errors = addColumn(s, id, where, i);
      if (errors.length > 0) return errors;
    } else if (placed(op) && !holds(s, (x) => moveColumn(x, id, where, i))) {
      return [elsewhere(id, "column", i)];
    }
    const column = d.columns?.find((x) => x.id === id) as NonNullable<Diagram["columns"]>[number];
    if (op.style !== undefined) {
      const errors = styleOf(s, column, id, op.style, i);
      if (errors.length > 0) return errors;
    }
    if (op.label !== undefined) {
      if (op.label === RESET) {
        delete column.label;
        delete column.labelAt;
      } else column.label = op.label;
      touch(s, id);
    }
    ownOf(s, "column", column, id, op);
  }
  return [];
};

export const wallSet: Run<"wall.set"> = (s, op, i) => {
  const d = s.d;
  for (const id of op.ids) {
    const w = d.walls?.find((x) => x.id === id);
    const allow = op.allow === undefined ? undefined : op.allow === RESET ? [] : listOf(op.allow);
    const between = op.between === undefined ? w?.between : listOf(op.between);
    const and = op.and === undefined ? w?.and : listOf(op.and);
    if (
      w === undefined ||
      between?.join(",") !== w.between.join(",") ||
      and?.join(",") !== w.and.join(",")
    ) {
      // A wall's sides are its identity: a wall with new sides is made again, with what it let through and its words.
      const missing = [
        ...(between === undefined ? ["between"] : []),
        ...(and === undefined ? ["and"] : []),
      ];
      if (missing.length > 0) return missing.map((f) => missingField(f, i));
      if (w !== undefined) removeWall(s, id, i);
      const words = op.label === undefined ? w?.label : orNone(op.label);
      const errors = addWall(
        s,
        id,
        between as string[],
        and as string[],
        allow ?? w?.allow ?? [],
        words,
        i,
      );
      if (errors.length > 0) return errors;
      const made = d.walls?.find((x) => x.id === id) as Wall;
      if (w?.labelAlign !== undefined && words !== undefined) made.labelAlign = w.labelAlign;
      continue;
    }
    if (allow !== undefined) {
      // What it let through keeps its order, and what comes is added after it.
      const now = w.allow ?? [];
      const come = unique(allow.filter((x) => !now.includes(x)));
      const errors = unknownAmong(come, "allow", wallNames(d), i);
      if (errors.length > 0) return errors;
      const through = [...now.filter((x) => allow.includes(x)), ...come];
      if (through.join(",") !== now.join(",")) {
        if (through.length > 0) w.allow = through;
        else delete w.allow;
        touch(s, id);
      }
    }
    if (op.label !== undefined) {
      if (op.label === RESET) {
        delete w.label;
        delete w.labelAlign;
      } else w.label = op.label;
      touch(s, id);
    }
  }
  return [];
};

export const noteSet: Run<"note.set"> = (s, op, i) => {
  for (const on of op.ids) {
    const n = s.d.notes?.find((x) => x.on === on);
    const foot = op.footnote === undefined ? undefined : op.footnote === "on";
    if (
      n === undefined ||
      op.text !== undefined ||
      (foot !== undefined && foot !== (n.footnote === true))
    ) {
      const text = op.text ?? n?.text;
      if (text === undefined) return [missingField("text", i)];
      const errors = setNote(s, on, text, foot ?? n?.footnote === true, i);
      if (errors.length > 0) return errors;
    }
    if (op.align !== undefined) {
      const align = (op.align === RESET ? "left" : op.align) as LabelAlign;
      const errors = alignNote(s, on, align, i);
      if (errors.length > 0) return errors;
    }
  }
  return [];
};

/** How a label looks and where it sits; its words are its owner's. */
export const labelSet: Run<"label.set"> = (s, op, i) => {
  const d = s.d;
  for (const id of op.ids) {
    const edge = d.edges.find((x) => x.id === id);
    const group = d.groups?.find((x) => x.id === id);
    const lane = d.lanes?.find((x) => x.id === id);
    const layer = d.layers.find((x) => x.id === id);
    const labelled = (x: { label?: string } | undefined) => (x?.label ?? "") !== "";
    if (op.style !== undefined) {
      // What an edge's label looks like (specs/decisions, "A label may mark a style").
      if (edge === undefined || !labelled(edge)) {
        return [badValue("id", id, ["an edge with a label"], i)];
      }
      const styles = markStyles(d, op.style, edge.labelStyle, i);
      if (isStyleErrors(styles)) return styles;
      if (styles === undefined) delete edge.labelStyle;
      else edge.labelStyle = styles;
      touch(s, id);
    }
    if (namesOwn("label", op)) {
      // What an edge's label holds itself, over the styles it marks.
      if (edge === undefined || !labelled(edge)) {
        return [badValue("id", id, ["an edge with a label"], i)];
      }
      const look = { ...edge.labelLook };
      ownOf(s, "label", look, id, op);
      if (Object.keys(look).length > 0) edge.labelLook = look;
      else delete edge.labelLook;
    }
    if (op.align !== undefined) {
      // How a text's lines line up (specs/decisions, "An agent sets a label's breaks and its alignment"). A lane's
      // default depends on how it runs, so every lane keeps what was stated.
      const align = (op.align === RESET ? "center" : op.align) as LabelAlign;
      const held = lane ?? d.walls?.find((x) => x.id === id) ?? edge ?? findNode(d, id)?.node;
      if (held === undefined || !labelled(held)) {
        return [badValue("id", id, ["a node, an edge, a wall or a lane with a label"], i)];
      }
      if (align === "center" && lane === undefined) delete held.labelAlign;
      else held.labelAlign = align;
      touch(s, id);
    }
    if (op.seat !== undefined) {
      if (edge === undefined) return [unknownEdge(d, id, i, "id")];
      if (!labelled(edge)) return [badValue("id", id, ["an edge with a label"], i)];
      if (op.seat === "beside") edge.seat = "beside";
      else delete edge.seat;
      touch(s, id);
    }
    if (op.at === undefined && op.side === undefined && op.place === undefined) continue;
    if (group !== undefined) {
      // Where a group's label sits (specs/decisions, "The agent states where a group's label sits").
      if (op.at === RESET) delete group.titleAt;
      else {
        const now = group.titleAt;
        const at = op.at === undefined ? (now?.at ?? 0) : Number(op.at);
        const side = (
          op.side === undefined ? (now?.side ?? "top") : op.side === RESET ? "top" : op.side
        ) as EdgeSide;
        const place = (
          op.place === undefined
            ? (now?.place ?? "inside")
            : op.place === RESET
              ? "inside"
              : op.place
        ) as "inside" | "outside";
        group.titleAt = { at, side, place };
      }
      touch(s, id);
      continue;
    }
    if (op.side !== undefined || op.place !== undefined) {
      const field = op.side !== undefined ? "side" : "place";
      return [badValue(field, op.side ?? op.place ?? "", ["a group's label"], i)];
    }
    // Where a layer's or a lane's label sits along its head.
    const held = lane ?? layer ?? d.columns?.find((x) => x.id === id);
    if (held === undefined) {
      return [
        badValue("at", op.at ?? "", ["a group's, a layer's, a lane's or a column's label"], i),
      ];
    }
    if (!labelled(held)) return [badValue("id", id, ["a layer with a label"], i)];
    if (op.at === RESET) delete held.labelAt;
    else held.labelAt = Number(op.at);
    touch(s, id);
  }
  return [];
};

/** A mark's node and slot from its address, `<node>:<slot>`. */
function markAddress(id: string, i: number): { node: string; slot: MarkSlot } | OpError {
  const cut = id.lastIndexOf(":");
  if (cut <= 0) return badValue("id", id, ["<node>:<slot>"], i);
  const slot = id.slice(cut + 1);
  if (!(MARK_SLOTS as readonly string[]).includes(slot)) {
    return {
      code: "bad-value",
      index: i,
      field: "id",
      found: slot,
      facts: { allowed: [...MARK_SLOTS], likely: closest(slot, [...MARK_SLOTS], 1) },
    };
  }
  return { node: id.slice(0, cut), slot: slot as MarkSlot };
}

const isError = (x: unknown): x is OpError =>
  typeof x === "object" && x !== null && "code" in x && "index" in x;

/** Small marks on a node (specs/decisions, "Marks of any kind"): a mark keeps what the operation does not name. */
export const markSet: Run<"mark.set"> = (s, op, i) => {
  const d = s.d;
  for (const id of op.ids) {
    const a = markAddress(id, i);
    if (isError(a)) return [a];
    if (op.text !== undefined && op.file !== undefined) {
      return [{ code: "conflicting-fields", index: i, field: "text,file", found: op.text }];
    }
    const n = findNode(d, a.node)?.node;
    if (n === undefined) return [unknownNode(d, a.node, i, "id")];
    const now = n.marks?.[a.slot];
    const spec: MarkSpec & { mark?: string } =
      now === undefined
        ? {}
        : typeof now === "string"
          ? { mark: now }
          : "file" in now
            ? {
                mark: now.file,
                sha256: now.sha256,
                ...(now.size === undefined ? {} : { size: now.size }),
              }
            : { ...withoutText(now), mark: now.text };
    const given = op.text ?? op.file;
    if (given !== undefined) {
      spec.mark = given;
      delete spec.sha256;
      if (op.sha256 !== undefined) spec.sha256 = op.sha256;
    }
    for (const field of ["bg", "fg", "border", "shape", "size"] as const) {
      const v = op[field];
      if (v === undefined) continue;
      if (v === RESET) delete spec[field];
      else spec[field] = v;
    }
    if (spec.mark === undefined) {
      return [
        {
          code: "missing-field",
          index: i,
          field: "text",
          found: "",
          facts: { allowed: ["text", "file"] },
        },
      ];
    }
    if (a.slot === "left" && !shapeOf(n.kind).leftSlot) {
      return [
        {
          code: "bad-value",
          index: i,
          field: "id",
          found: a.slot,
          facts: { kind: n.kind, allowed: MARK_SLOTS.filter((x) => x !== "left") },
        },
      ];
    }
    const mark = buildMark(spec, spec.mark, op.file !== undefined ? "file" : "text", i);
    if (Array.isArray(mark)) return mark;
    n.marks = { ...n.marks, [a.slot]: mark };
    touch(s, a.node);
  }
  return [];
};

function withoutText<T extends { text: string }>(m: T): Omit<T, "text"> {
  const { text: _text, ...rest } = m;
  return rest;
}

export const markRemove: Run<"mark.remove"> = (s, op, i) => {
  for (const id of op.ids) {
    const a = markAddress(id, i);
    if (isError(a)) return [a];
    const n = findNode(s.d, a.node)?.node;
    if (n === undefined) return [unknownNode(s.d, a.node, i, "id")];
    if (n.marks !== undefined) delete n.marks[a.slot];
    if (n.marks !== undefined && Object.keys(n.marks).length === 0) delete n.marks;
    touch(s, a.node);
  }
  return [];
};

const TYPE_FIELDS = ["base", "shape", "fill", "border", "borderWidth", "color"] as const;
const STYLE_FIELDS = [
  "fill",
  "border",
  "borderWidth",
  "color",
  "marginTop",
  "marginRight",
  "marginBottom",
  "marginLeft",
  "rowGap",
  "columnGap",
  "size",
  "width",
  "height",
] as const;
/** The fields of a type or a style that hold numbers. */
export const NUMBERS = new Set<string>(
  STYLE_FIELDS.filter((f) => !["fill", "border", "color", "size"].includes(f)),
);

type Fields = Record<string, unknown>;

/** What a type or a style held, with what the operation names: `-` takes an attribute away. */
export function merged(
  now: Fields | undefined,
  op: Fields,
  fields: readonly string[],
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...(now ?? {}) };
  for (const f of fields) {
    const v = op[f];
    if (typeof v !== "string") continue;
    if (v === RESET) delete out[f];
    else out[f] = NUMBERS.has(f) ? Number(v) : v;
  }
  return out;
}

/**
 * Sorts of node, edge or group of the diagram's own: a change reaches every object of the sort. A type keeps the sort of
 * object it was made for, and only a node's type chooses a shape, so that no object ever changes its sort.
 */
export const typeSet: Run<"type.set"> = (s, op, i) => {
  const d = s.d;
  for (const id of op.ids) {
    const list = d.types ?? [];
    const now = list.find((x) => x.id === id);
    const type = {
      ...merged(now as unknown as Fields, op as Fields, TYPE_FIELDS),
      id,
    } as NonNullable<Diagram["types"]>[number];
    if (type.base === undefined) return [missingField("base", i)];
    const others = list.filter((x) => x.id !== id);
    const chainOf = (x: string): string[] => {
      const up = others.find((y) => y.id === x);
      return up === undefined ? [x] : [x, ...chainOf(up.base)];
    };
    const sort = sortOfKind(chainOf(type.base).at(-1) as string);
    if (sort === undefined || chainOf(type.base).includes(id)) {
      return [unknownType(d, type.base, i, [], "base")];
    }
    const was = now === undefined ? undefined : sortOfKind(chainOf(now.base).at(-1) as string);
    if (was !== undefined && was !== sort) {
      return [unknownType(d, type.base, i, KINDS_OF[was], "base")];
    }
    if (type.shape !== undefined && sort !== "node") {
      return [{ code: "unknown-field", index: i, field: "shape", found: "shape", facts: {} }];
    }
    const at = list.findIndex((x) => x.id === id);
    if (at >= 0) list[at] = type;
    else list.push(type);
    d.types = list;
    for (const o of [...everyNode(d), ...d.edges]) {
      if (o.type !== undefined) (o as { kind: string }).kind = drawnKind(d, o.type);
    }
    for (const g of d.groups ?? []) if (g.type !== undefined) setGroupKind(g, drawnKind(d, g.type));
    touch(s, id);
  }
  return [];
};

/** A type or a style that goes takes its legend entry with it (specs/decisions, "A legend entry is named by the style or the type it explains"). */
function unname(d: Diagram, sort: "type" | "style", id: string): void {
  const legend = withWords(d.legend, sort, id, undefined);
  if (legend === undefined) delete d.legend;
  else d.legend = legend;
}

export const typeRemove: Run<"type.remove"> = (s, op, i) => {
  const d = s.d;
  for (const id of op.ids) {
    if (!(d.types ?? []).some((x) => x.id === id)) return [unknownType(d, id, i, [], "id")];
    const left = (d.types ?? []).filter((x) => x.id !== id);
    if (left.some((x) => x.base === id)) return [unknownType(d, id, i, [], "id")];
    if (left.length > 0) d.types = left;
    else delete d.types;
    for (const o of [...everyNode(d), ...d.edges, ...(d.groups ?? [])]) {
      if (o.type === id) delete o.type;
    }
    unname(d, "type", id);
    touch(s, id);
  }
  return [];
};

/** Named looks and spacing (specs/decisions, "Styles set spacing as CSS does, and a later style wins"). */
export const styleSet: Run<"style.set"> = (s, op) => {
  for (const id of op.ids) {
    const list = s.d.styles ?? [];
    const at = list.findIndex((x) => x.id === id);
    const style = {
      ...merged(list[at] as unknown as Fields, op as Fields, STYLE_FIELDS),
      id,
    } as NonNullable<Diagram["styles"]>[number];
    if (at >= 0) list[at] = style;
    else list.push(style);
    s.d.styles = list;
    touch(s, id);
  }
  return [];
};

/** A style's place among the styles, which decides between two that say one thing. */
export const styleMove: Run<"style.move"> = (s, op, i) => {
  if (op.before !== undefined && op.after !== undefined)
    return [conflicting(i, ["before", "after"])];
  const d = s.d;
  for (const [k, id] of op.ids.entries()) {
    const list = d.styles ?? [];
    const before = k > 0 ? undefined : op.before;
    const after = k > 0 ? op.ids[k - 1] : op.after;
    const at = list.findIndex((x) => x.id === id);
    if (at < 0) return [unknownStyle(d, id, i, "id")];
    const anchor = before ?? after;
    if (anchor === undefined) return [missingField("before,after", i)];
    if (anchor === id || !list.some((x) => x.id === anchor)) {
      return [unknownStyle(d, anchor, i, before !== undefined ? "before" : "after")];
    }
    const [moved] = list.splice(at, 1);
    const to = list.findIndex((x) => x.id === anchor) + (after !== undefined ? 1 : 0);
    list.splice(to, 0, moved as (typeof list)[number]);
    touch(s, id);
  }
  return [];
};

export const styleRemove: Run<"style.remove"> = (s, op, i) => {
  const d = s.d;
  for (const id of op.ids) {
    if (!(d.styles ?? []).some((x) => x.id === id)) return [unknownStyle(d, id, i, "id")];
    const left = (d.styles ?? []).filter((x) => x.id !== id);
    if (left.length > 0) d.styles = left;
    else delete d.styles;
    unname(d, "style", id);
    const clear = (o: { style?: string[] }) => {
      const rest = o.style?.filter((x) => x !== id);
      if (rest === undefined) return;
      if (rest.length > 0) o.style = rest;
      else delete o.style;
    };
    for (const o of [
      d,
      ...d.layers,
      ...everyNode(d),
      ...d.edges,
      ...(d.groups ?? []),
      ...(d.lanes ?? []),
      ...(d.columns ?? []),
    ])
      clear(o);
    for (const e of d.edges) {
      const rest = e.labelStyle?.filter((x) => x !== id);
      if (rest === undefined) continue;
      if (rest.length > 0) e.labelStyle = rest;
      else delete e.labelStyle;
    }
    touch(s, id);
  }
  return [];
};
