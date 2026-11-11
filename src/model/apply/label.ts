import type { EdgeSide } from "../fields.ts";
import type { LabelAlign } from "../objects/label.ts";
import { RESET } from "../words.ts";
import { unknownEdge } from "./edge.ts";
import { findNode } from "./node.ts";
import { badValue, type Run, touch } from "./shared.ts";
import { isStyleErrors, markStyles, namesOwn, ownOf } from "./style.ts";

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
      // What an edge's label looks like (specs/decisions, "An object names the styles it uses").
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
      // Where a group's label sits (specs/decisions, "A region's label sits at a fraction of a side").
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
