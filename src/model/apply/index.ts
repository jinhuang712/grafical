// Applying operations (DESIGNS.md, "Operations are the only way a diagram changes", "Every write is checked, and
// each defect has an owner", specs/decisions, "Operations over whole-file rewrites", "The agent states every order",
// "One command is one write, and running it twice changes nothing"). Each operation is a write of its own: it makes
// an object when its ID is new and otherwise changes only the attributes it names, and the diagram it makes is
// checked whole. A place on `set` places only a new object, and one that does not hold is refused. An operation that
// leaves the file as it is changes nothing. Pure and atomic: any error means the input diagram is untouched, and the
// errors of the first operation refused are returned with its index.

import type { OpError } from "../../core/errors.ts";
import * as layoutModule from "../../layout/index.ts";
import { flagOf } from "../file/words.ts";
import { writeDiagram } from "../io.ts";
import { pruneLikes } from "../like.ts";
import { orderByColumns } from "../objects/column.ts";
import { type Diagram, FORMAT_VERSION } from "../objects/diagram.ts";
import { pruneSteer } from "../objects/edge.ts";
import { orderByLanes } from "../objects/lane.ts";
import { syncOrders } from "../objects/layer.ts";
import { pruneNotes } from "../objects/note.ts";
import { pruneWalls, wallNames } from "../objects/wall.ts";
import { type Op, parseOp } from "../ops.ts";
import type { Outside } from "../outside.ts";
import { checkIntegrity } from "../schema.ts";
import { columnSet, moveColumn, removeColumn } from "./column.ts";
import { copyGroup } from "./copy.ts";
import { diagramSet, makeDiagram } from "./diagram.ts";
import { edgeSet } from "./edge.ts";
import { unknownEdge } from "./find.ts";
import { groupSet, moveGroups, removeGroup } from "./group.ts";
import { labelSet } from "./label.ts";
import { laneSet, moveLanes, removeLane } from "./lane.ts";
import { layerSet, moveLayer, removeLayer, splitLayer } from "./layer.ts";
import { moveLegend, setLegend } from "./legend.ts";
import { markRemove, markSet } from "./mark.ts";
import { mergeNodes } from "./merge.ts";
import { nodeMove, nodeSet, removeNode } from "./node.ts";
import { noteSet, removeNote } from "./note.ts";
import { type Place, placeOf } from "./place.ts";
import { type ApplyResult, missingField, type Run, type State, touch } from "./shared.ts";
import { styleMove, styleRemove, styleSet } from "./style.ts";
import { textMove, textRemove, textSet } from "./text.ts";
import { typeRemove, typeSet } from "./type.ts";
import { removeWall, wallSet } from "./wall.ts";

export type { ApplyResult } from "./shared.ts";

/** Each of the ids, in turn. */
const each =
  (one: (s: State, id: string, i: number) => OpError[]) =>
  (s: State, op: { ids: string[] }, i: number): OpError[] => {
    for (const id of op.ids) {
      const errors = one(s, id, i);
      if (errors.length > 0) return errors;
    }
    return [];
  };

/** Each of the ids in its place: the given place for the first, then each after the one before. */
const inTurn =
  (one: (s: State, id: string, place: Place, i: number) => OpError[]) =>
  (s: State, op: Place & { ids: string[] }, i: number): OpError[] => {
    for (const [k, id] of op.ids.entries()) {
      const errors = one(s, id, placeOf(op, k, op.ids), i);
      if (errors.length > 0) return errors;
    }
    return [];
  };

const RUNS: { [N in Op["op"]]: Run<N> } = {
  "diagram.set": diagramSet,
  "layer.set": layerSet,
  "layer.move": inTurn(moveLayer),
  "layer.split": splitLayer,
  "layer.remove": each(removeLayer),
  "node.set": nodeSet,
  "node.move": nodeMove,
  "node.merge": mergeNodes,
  "node.remove": each(removeNode),
  "edge.set": edgeSet,
  "edge.remove": each((s, id, i) => {
    const at = s.d.edges.findIndex((e) => e.id === id);
    if (at < 0) return [unknownEdge(s.d, id, i, "id")];
    s.d.edges.splice(at, 1);
    touch(s, id);
    return [];
  }),
  "group.set": groupSet,
  "group.move": moveGroups,
  "group.copy": copyGroup,
  "group.remove": (s, op, i) =>
    each((x, id, k) => removeGroup(x, id, { out: op.out === true }, k))(s, op, i),
  "lane.set": laneSet,
  "lane.move": moveLanes,
  "lane.remove": each(removeLane),
  "column.set": columnSet,
  "column.move": inTurn(moveColumn),
  "column.remove": each(removeColumn),
  "wall.set": wallSet,
  "wall.remove": each(removeWall),
  "note.set": noteSet,
  "note.remove": each(removeNote),
  "text.set": textSet,
  "text.move": textMove,
  "text.remove": each(textRemove),
  "label.set": labelSet,
  "mark.set": markSet,
  "mark.remove": markRemove,
  "legend.set": (s, op, i) => each((x, id, k) => setLegend(x, id, op.text, k))(s, op, i),
  "legend.move": moveLegend,
  "legend.remove": each((s, id, i) => setLegend(s, id, undefined, i)),
  "type.set": typeSet,
  "type.remove": typeRemove,
  "style.set": styleSet,
  "style.move": styleMove,
  "style.remove": styleRemove,
};

/** Runs one operation on the state, or returns why it is refused. */
export function run(s: State, op: Op, i: number): OpError[] {
  return (RUNS[op.op] as Run<Op["op"]>)(s, op as never, i);
}

/** An alignment that cannot hold with the order of its layers is an operation error (specs/decisions, "Layout computed again on every change"). */
function alignmentErrors(s: State, index: number): OpError[] {
  return layoutModule.validateAlignments(s.d).map((p) => ({
    code: p.code,
    index,
    field: "align",
    found: p.found,
    facts: p.facts,
  }));
}

/**
 * A group the engine cannot draw without a non-member inside is an operation error (specs/decisions, "Layers unseen,
 * groups as systems"). A layer between members that holds none is boxed over, its nodes beside the box. No field of an
 * operation is at fault, so the facts name what is there.
 */
function groupErrors(s: State, index: number): OpError[] {
  return layoutModule
    .validateGroups(s.d)
    .map((p) => ({ code: p.code, index, found: "", facts: p.facts }));
}

/**
 * A node placed by steps whose cell another fact keeps is an operation error (specs/decisions, "Steps from another
 * node"). Of two nodes in each other's way, the error names the one the operation moved.
 */
function stepPlaceErrors(s: State, index: number): OpError[] {
  return layoutModule.validateSteps(s.d).map((p) => {
    const other = typeof p.facts.node === "string" ? p.facts.node : undefined;
    const swap =
      p.code === "step-blocked" &&
      other !== undefined &&
      !s.changed.includes(p.found) &&
      s.changed.includes(other);
    if (!swap) return { code: p.code, index, field: "from", found: p.found, facts: p.facts };
    return {
      code: p.code,
      index,
      field: "from",
      found: other,
      facts: { ...p.facts, node: p.found },
    };
  });
}

/**
 * What is found in the diagram an operation makes, by checks that run in this order: each stops the rest, and its
 * errors say which it was (`stage`, its place here counted from 1), so that a diagram one check refuses is known to
 * pass those before it.
 */
const WHOLE_CHECKS: readonly ((s: State, index: number) => OpError[])[] = [
  (s, index) => checkIntegrity(s.d, s.out, index),
  alignmentErrors,
  groupErrors,
  stepPlaceErrors,
];

/** The checks of the whole diagram the operation made, in turn; the diagram again when it passes them. */
function checked(d: Diagram, changed: string[], out: Outside, index: number): ApplyResult {
  const s: State = { d, changed, out };
  for (const [k, check] of WHOLE_CHECKS.entries()) {
    const errors = check(s, index);
    if (errors.length > 0)
      return { errors: errors.map((e) => ({ ...e, whole: true, stage: k + 1 })) };
  }
  if (s.d.groups !== undefined && s.d.groups.length === 0) delete s.d.groups;
  if (s.d.lanes !== undefined && s.d.lanes.length === 0) delete s.d.lanes;
  return { diagram: s.d, changed: s.changed };
}

/** One operation as a write: what it makes, with what follows each change, checked whole. */
function write(diagram: Diagram | null, op: Op, out: Outside, i: number): ApplyResult {
  let s: State;
  let errors: OpError[];
  if (diagram === null) {
    if (op.op !== "diagram.set")
      return { errors: [{ code: "no-diagram", index: i, found: op.op }] };
    if (op.title === undefined) return { errors: [missingField("title", i)] };
    s = {
      d: { grafical: FORMAT_VERSION, title: op.title, layers: [], edges: [] },
      changed: [],
      out,
    };
    errors = makeDiagram(s, op, i);
  } else {
    s = { d: structuredClone(diagram), changed: [], out };
    const named = s.d.walls !== undefined || s.d.notes !== undefined;
    const before = named ? wallNames(s.d) : undefined;
    errors = run(s, op, i);
    // The walls forget what the operation removed (specs/decisions, "Walls as space"), and notes go with their targets (specs/decisions, "Notes as callouts or footnotes").
    if (errors.length === 0 && before !== undefined) {
      const now = wallNames(s.d);
      const gone = new Set([...before].filter((id) => !now.has(id)));
      // A note's change is named by its target, which the operation already named.
      touch(s, ...pruneWalls(s.d, gone));
      pruneNotes(s.d, gone);
    }
  }
  if (errors.length > 0) {
    return {
      errors: errors.map((e) => (e.field === undefined ? e : { ...e, field: flagOf(e.field) })),
    };
  }
  touch(s, ...pruneLikes(s.d), ...pruneSteer(s.d));
  // Column lanes keep each layer in lane order (specs/decisions, "Lanes run one way").
  touch(s, ...orderByLanes(s.d));
  // Columns keep each layer in column order (specs/decisions, "Columns beside layers").
  touch(s, ...orderByColumns(s.d));
  // Each layer's order lists its nodes and the texts in its cells (specs/decisions, "A text is the picture's own words, and a note is words about one object").
  syncOrders(s.d);
  return checked(s.d, s.changed, out, i);
}

/**
 * Applies operations in turn, each one a write of its own: the diagram after the last, or the errors of the first
 * that is refused, with its index. `diagram` is null before the file is made, which only `diagram.set` does. No
 * operation checks the diagram as it is; nothing is changed in the input. `out` is what the model is told from
 * outside the diagram's file.
 */
export function applyOps(diagram: Diagram | null, ops: readonly Op[], out: Outside): ApplyResult {
  if (ops.length === 0) {
    if (diagram === null) return { errors: [{ code: "no-diagram", index: 0, found: "" }] };
    return checked(structuredClone(diagram), [], out, 0);
  }
  let d = diagram;
  let changed: string[] = [];
  for (const [i, given] of ops.entries()) {
    const op = parseOp(given, i);
    if (Array.isArray(op)) return { errors: op };
    const r = write(d, op, out, i);
    if ("errors" in r) return r;
    if (d !== null && writeDiagram(r.diagram) === writeDiagram(d)) continue;
    changed = [...new Set([...changed, ...r.changed])];
    d = r.diagram;
  }
  return { diagram: d as Diagram, changed };
}
