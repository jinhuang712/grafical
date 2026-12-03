import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import type { EdgeSide, LabelAlign } from "../../objects/file/fields.ts";
import { RESET } from "../../objects/file/words.ts";
import { labelOf, setLabel, titleOf } from "../../objects/labels.ts";
import { among } from "../../objects/members.ts";
import { findNode } from "../../objects/places.ts";
import { LABEL_ATTRIBUTES } from "../../objects/texts/label.ts";
import type { OpOf } from "../ops.ts";
import { unknownEdge } from "./find.ts";
import { badValue, firstRefusal, type Run, type State, settled, touch } from "./shared.ts";
import { isStyleErrors, markStyles, namesOwn } from "./style.ts";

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

/** Whether the edge or the region `id` has a label with words. */
const labelled = (d: Diagram, id: string) => (labelOf(d, id)?.text ?? "") !== "";

/** The refusal of an object that is no edge with a label, or undefined for one that is. */
function notLabelledEdge(s: State, id: string, i: number): OpError | undefined {
  const edge = s.d.edges.some((x) => x.id === id);
  if (!edge || !labelled(s.d, id)) return badValue("id", id, ["an edge with a label"], i);
  return undefined;
}

/** What an edge's label looks like (specs/decisions, "An object names the styles it uses"). */
function labelStyle(s: State, op: LabelOp, id: string, i: number): OpError[] {
  if (op.style === undefined) return [];
  const refused = notLabelledEdge(s, id, i);
  if (refused !== undefined) return [refused];
  const styles = markStyles(s, op.style, labelOf(s.d, id)?.style, i);
  if (isStyleErrors(styles)) return styles;
  setLabel(s.d, id, { style: styles });
  touch(s, id);
  return [];
}

/** What an edge's label holds itself, over the styles it marks. */
function labelOwn(s: State, op: LabelOp, id: string, i: number): OpError[] {
  if (!namesOwn(LABEL_ATTRIBUTES.own, op)) return [];
  const refused = notLabelledEdge(s, id, i);
  if (refused !== undefined) return [refused];
  const look = LABEL_ATTRIBUTES.of(labelOf(s.d, id) ?? {});
  const own = LABEL_ATTRIBUTES.own;
  const errors = settled(s, id, LABEL_ATTRIBUTES.put(look, op, own, among(s.d), i));
  setLabel(s.d, id, Object.fromEntries(own.map((k) => [k, look[k]])));
  return errors;
}

/**
 * How a text's lines line up (specs/decisions, "An agent sets a label's breaks and its alignment"). A lane's default
 * depends on how it runs, so every lane keeps what was stated.
 */
function labelAlign(s: State, op: LabelOp, id: string, i: number): OpError[] {
  if (op.align === undefined) return [];
  const d = s.d;
  const align = (op.align === RESET ? "center" : op.align) as LabelAlign;
  const lane = d.lanes?.some((x) => x.id === id) === true;
  const kept = align === "center" && !lane ? undefined : align;
  const aligned = lane || alignsLabel(d, id) ? alignLabel(d, id, kept) : alignNode(d, id, kept);
  if (!aligned) return [badValue("id", id, ["a node, an edge, a wall or a lane with a label"], i)];
  touch(s, id);
  return [];
}

/** Whether `id` is a wall or an edge, whose label's lines may line up. */
function alignsLabel(d: Diagram, id: string): boolean {
  return d.walls?.some((x) => x.id === id) === true || d.edges.some((x) => x.id === id);
}

/** Lines up the lines of the label on `id`, or says it has no label with words. */
function alignLabel(d: Diagram, id: string, align: LabelAlign | undefined): boolean {
  if (!labelled(d, id)) return false;
  setLabel(d, id, { align });
  return true;
}

/** Lines up the lines of the node `id`'s text, or says there is no such node with words. */
function alignNode(d: Diagram, id: string, align: LabelAlign | undefined): boolean {
  const node = findNode(d, id)?.node;
  if (node === undefined || node.text === "") return false;
  if (align === undefined) delete node.textAlign;
  else node.textAlign = align;
  return true;
}

/** Whether an operation says where a label sits. */
const givesPlace = (op: LabelOp) =>
  op.at !== undefined || op.side !== undefined || op.place !== undefined;

/** Whether an edge's label sits beside its line or on it. */
function labelSeat(s: State, op: LabelOp, id: string, i: number): OpError[] {
  if (op.seat === undefined) return [];
  if (!s.d.edges.some((x) => x.id === id)) return [unknownEdge(s.d, id, i, "id")];
  if (!labelled(s.d, id)) return [badValue("id", id, ["an edge with a label"], i)];
  setLabel(s.d, id, { seat: op.seat === "beside" ? "beside" : undefined });
  touch(s, id);
  return [];
}

/** Where a region's label sits: a group's on a side, and a layer's, a lane's or a column's along its head. */
function labelPlace(s: State, op: LabelOp, id: string, i: number): OpError[] {
  if (!givesPlace(op)) return [];
  if (s.d.groups?.some((x) => x.id === id) === true) {
    groupTitleAt(s.d, id, op);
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
function groupTitleAt(d: Diagram, id: string, op: LabelOp) {
  if (op.at === RESET) {
    setLabel(d, id, { at: undefined });
    return;
  }
  const now = titleOf(labelOf(d, id));
  const at = op.at === undefined ? (now?.at ?? 0) : Number(op.at);
  const side = orHad<EdgeSide>(op.side, now?.side, "top");
  const place = orHad<"inside" | "outside">(op.place, now?.place, "inside");
  setLabel(d, id, { at, side, place });
}

/** Where a layer's, a lane's or a column's label sits along its head. */
function headLabelAt(s: State, op: LabelOp, id: string, i: number): OpError[] {
  const d = s.d;
  const held = [d.lanes, d.layers, d.columns].some((list) => list?.some((x) => x.id === id));
  if (!held) {
    return [badValue("at", op.at ?? "", ["a group's, a layer's, a lane's or a column's label"], i)];
  }
  if (!labelled(d, id)) return [badValue("id", id, ["a layer with a label"], i)];
  setLabel(d, id, { at: op.at === RESET ? undefined : Number(op.at) });
  touch(s, id);
  return [];
}
