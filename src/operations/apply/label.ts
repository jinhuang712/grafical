import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import type { Edge } from "../../objects/edge.ts";
import type { EdgeSide } from "../../objects/file/fields.ts";
import { RESET } from "../../objects/file/words.ts";
import type { Group } from "../../objects/group.ts";
import type { LabelAlign } from "../../objects/label.ts";
import type { OpOf } from "../ops.ts";
import { findNode, unknownEdge } from "./find.ts";
import { badValue, firstRefusal, type Run, type State, touch } from "./shared.ts";
import { isStyleErrors, markStyles, namesOwn, ownOf } from "./style.ts";

type LabelOp = OpOf<"label.set">;

/** How a label looks and where it sits; its words are its owner's. */
export const labelSet: Run<"label.set"> = (s, op, i) => {
  for (const id of op.ids) {
    const errors = firstRefusal([
      () => labelStyle(s, op, id, i),
      () => labelOwn(s, op, id, i),
      () => labelAlign(s, op, id, i),
      () => labelSeat(s, op, id, i),
      () => labelPlace(s, op, id, i),
    ]);
    if (errors.length > 0) return errors;
  }
  return [];
};

/** Whether an object has a label with words. */
const labelled = (x: { label?: string } | undefined) => (x?.label ?? "") !== "";

/** The edge `id` when it has a label, or the refusal of an object that is no such edge. */
function labelledEdge(s: State, id: string, i: number): Edge | OpError {
  const edge = s.d.edges.find((x) => x.id === id);
  if (edge === undefined || !labelled(edge)) return badValue("id", id, ["an edge with a label"], i);
  return edge;
}

/** What an edge's label looks like (specs/decisions, "An object names the styles it uses"). */
function labelStyle(s: State, op: LabelOp, id: string, i: number): OpError[] {
  if (op.style === undefined) return [];
  const edge = labelledEdge(s, id, i);
  if ("code" in edge) return [edge];
  const styles = markStyles(s, op.style, edge.labelStyle, i);
  if (isStyleErrors(styles)) return styles;
  if (styles === undefined) delete edge.labelStyle;
  else edge.labelStyle = styles;
  touch(s, id);
  return [];
}

/** What an edge's label holds itself, over the styles it marks. */
function labelOwn(s: State, op: LabelOp, id: string, i: number): OpError[] {
  if (!namesOwn("label", op)) return [];
  const edge = labelledEdge(s, id, i);
  if ("code" in edge) return [edge];
  const look = { ...edge.labelLook };
  ownOf(s, "label", look, id, op);
  if (Object.keys(look).length > 0) edge.labelLook = look;
  else delete edge.labelLook;
  return [];
}

/**
 * How a text's lines line up (specs/decisions, "An agent sets a label's breaks and its alignment"). A lane's default
 * depends on how it runs, so every lane keeps what was stated.
 */
function labelAlign(s: State, op: LabelOp, id: string, i: number): OpError[] {
  if (op.align === undefined) return [];
  const d = s.d;
  const align = (op.align === RESET ? "center" : op.align) as LabelAlign;
  const lane = d.lanes?.find((x) => x.id === id);
  const held = lane ?? alignHolder(d, id);
  if (held === undefined || !labelled(held)) {
    return [badValue("id", id, ["a node, an edge, a wall or a lane with a label"], i)];
  }
  if (align === "center" && lane === undefined) delete held.labelAlign;
  else held.labelAlign = align;
  touch(s, id);
  return [];
}

/** The wall, edge or node `id` whose label's lines may line up, after a lane. */
function alignHolder(d: Diagram, id: string) {
  return (
    d.walls?.find((x) => x.id === id) ?? d.edges.find((x) => x.id === id) ?? findNode(d, id)?.node
  );
}

/** Whether an operation says where a label sits. */
const givesPlace = (op: LabelOp) =>
  op.at !== undefined || op.side !== undefined || op.place !== undefined;

/** Whether an edge's label sits beside its line or on it. */
function labelSeat(s: State, op: LabelOp, id: string, i: number): OpError[] {
  if (op.seat === undefined) return [];
  const edge = s.d.edges.find((x) => x.id === id);
  if (edge === undefined) return [unknownEdge(s.d, id, i, "id")];
  if (!labelled(edge)) return [badValue("id", id, ["an edge with a label"], i)];
  if (op.seat === "beside") edge.seat = "beside";
  else delete edge.seat;
  touch(s, id);
  return [];
}

/** Where a region's label sits: a group's on a side, and a layer's, a lane's or a column's along its head. */
function labelPlace(s: State, op: LabelOp, id: string, i: number): OpError[] {
  if (!givesPlace(op)) return [];
  const group = s.d.groups?.find((x) => x.id === id);
  if (group !== undefined) {
    groupTitleAt(group, op);
    touch(s, id);
    return [];
  }
  if (op.side !== undefined || op.place !== undefined) {
    const field = op.side !== undefined ? "side" : "place";
    return [badValue(field, op.side ?? op.place ?? "", ["a group's label"], i)];
  }
  return headLabelAt(s, op, id, i);
}

/** A value of a group's label place: the one given, the default for `-`, or the one it had when none is given. */
function orHad<T extends string>(given: string | undefined, had: T | undefined, fallback: T): T {
  if (given === undefined) return had ?? fallback;
  if (given === RESET) return fallback;
  return given as T;
}

/** Where a group's label sits (specs/decisions, "A region's label sits at a fraction of a side"). */
function groupTitleAt(group: Group, op: LabelOp) {
  if (op.at === RESET) {
    delete group.titleAt;
    return;
  }
  const now = group.titleAt;
  const at = op.at === undefined ? (now?.at ?? 0) : Number(op.at);
  const side = orHad<EdgeSide>(op.side, now?.side, "top");
  const place = orHad<"inside" | "outside">(op.place, now?.place, "inside");
  group.titleAt = { at, side, place };
}

/** Where a layer's, a lane's or a column's label sits along its head. */
function headLabelAt(s: State, op: LabelOp, id: string, i: number): OpError[] {
  const d = s.d;
  const held =
    d.lanes?.find((x) => x.id === id) ??
    d.layers.find((x) => x.id === id) ??
    d.columns?.find((x) => x.id === id);
  if (held === undefined) {
    return [badValue("at", op.at ?? "", ["a group's, a layer's, a lane's or a column's label"], i)];
  }
  if (!labelled(held)) return [badValue("id", id, ["a layer with a label"], i)];
  if (op.at === RESET) delete held.labelAt;
  else held.labelAt = Number(op.at);
  touch(s, id);
  return [];
}
