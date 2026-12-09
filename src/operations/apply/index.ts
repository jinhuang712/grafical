// Applying operations (DESIGNS.md, "Operations are the only way a diagram changes", "Every write is checked, and
// each defect has an owner", DECISIONS.md, "Operations over whole-file rewrites", "The agent states every order",
// "One command is one write, and running it twice changes nothing"). Each operation is a write of its own: it makes
// an object when its ID is new and otherwise changes only the attributes it names, and the diagram it makes is
// checked whole. A place on `set` places only a new object, and one that does not hold is refused. An operation that
// leaves the file as it is changes nothing. Pure and atomic: any error means the input diagram is untouched, and the
// errors of the first operation refused are returned with its index.

import type { OpError } from "../../core/errors.ts";
import { type Diagram, FORMAT_VERSION } from "../../objects/diagram.ts";
import { flagOf } from "../../objects/file/words.ts";
import { namesOf } from "../../objects/members.ts";
import { orderByColumns, orderByLanes, syncOrders } from "../../objects/order.ts";
import { WALL_ATTRIBUTES } from "../../objects/regions/wall.ts";
import type { Themes } from "../../theme/themes.ts";
import { type Op, parseOp } from "../ops.ts";
import { checkIntegrity } from "../schema.ts";
import { columnSet, moveColumn, removeColumn } from "./column.ts";
import { copyGroup } from "./copy.ts";
import { diagramSet, makeDiagram } from "./diagram.ts";
import { edgeSet } from "./edge.ts";
import { unknownEdge } from "./find.ts";
import { groupSet, removeGroup } from "./group.ts";
import { moveGroups } from "./group-move.ts";
import { labelSet } from "./label.ts";
import { laneSet, moveLanes, removeLane } from "./lane.ts";
import { layerSet, moveLayer, removeLayer, splitLayer } from "./layer.ts";
import { moveLegend, setLegend } from "./legend.ts";
import { markRemove, markSet } from "./mark.ts";
import { mergeNodes } from "./merge.ts";
import { nodeMove, nodeSet, removeNode } from "./node.ts";
import { noteSet, removeNote } from "./note.ts";
import { type Place, placeOf } from "./place.ts";
import { pruneLikes, pruneNotes, pruneSteer, pruneWalls } from "./prune.ts";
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

/** Stage number of the whole-diagram integrity check, the first of the checks of a whole diagram. */
export const INTEGRITY_STAGE = 1;

/**
 * Checks the integrity of the whole diagram and clears empty container lists so the file omits them.
 * Returns `changed: []`; `write` adds its own changed ids on top.
 */
export function checkFacts(d: Diagram, themes: Themes, index = 0): ApplyResult {
  const errors = checkIntegrity(d, themes, index);
  if (errors.length > 0) {
    return { errors: errors.map((e) => ({ ...e, whole: true, stage: INTEGRITY_STAGE })) };
  }
  if (d.groups !== undefined && d.groups.length === 0) delete d.groups;
  if (d.lanes !== undefined && d.lanes.length === 0) delete d.lanes;
  return { diagram: d, changed: [] };
}

/** One operation as a write: what it makes, with what follows each change, checked for integrity. */
function write(diagram: Diagram | null, op: Op, themes: Themes, i: number): ApplyResult {
  let s: State;
  let errors: OpError[];
  if (diagram === null) {
    if (op.op !== "diagram.set")
      return { errors: [{ code: "no-diagram", index: i, found: op.op }] };
    if (op.title === undefined) return { errors: [missingField("title", i)] };
    s = {
      d: { format: FORMAT_VERSION, title: op.title, layers: [], edges: [] },
      changed: [],
      themes,
    };
    errors = makeDiagram(s, op, i);
  } else {
    s = { d: structuredClone(diagram), changed: [], themes };
    const named = s.d.walls !== undefined || s.d.notes !== undefined;
    const before = named ? namesOf(s.d, WALL_ATTRIBUTES.to) : undefined;
    errors = run(s, op, i);
    // The walls forget what the operation removed (DECISIONS.md, "Walls as space"), and notes go with their targets (DECISIONS.md, "Notes as callouts or footnotes").
    if (errors.length === 0 && before !== undefined) {
      const now = namesOf(s.d, WALL_ATTRIBUTES.to);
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
  // Column lanes keep each layer in lane order (DECISIONS.md, "Lanes run one way").
  touch(s, ...orderByLanes(s.d));
  // Columns keep each layer in column order (DECISIONS.md, "Columns beside layers").
  touch(s, ...orderByColumns(s.d));
  // Each layer's order lists its nodes and the texts in its cells (DECISIONS.md, "A text is the picture's own words, and a note is words about one object").
  syncOrders(s.d);
  const checked = checkFacts(s.d, themes, i);
  return "errors" in checked ? checked : { diagram: checked.diagram, changed: s.changed };
}

/**
 * Applies one operation to a diagram (or creates one with `diagram.set`), checked for integrity.
 * `themes` are handed in by the pipeline, since a stylesheet is another file than the diagram's.
 */
export function applyOp(
  diagram: Diagram | null,
  given: Op,
  themes: Themes,
  index = 0,
): ApplyResult {
  const op = parseOp(given, index);
  if (Array.isArray(op)) return { errors: op };
  return write(diagram, op, themes, index);
}
