import type { Diagram } from "../../objects/diagram.ts";
import { labelsOf } from "../../objects/labels.ts";
import { everyNode } from "../../objects/places.ts";
import type { Op } from "../ops.ts";
import type { Ctx } from "./context.ts";
import { aligns, labelAligns, str } from "./shared.ts";

/** Where the label on each object of `of` sits along its head in `d`, by the object's id. */
function atOf(d: Diagram, of: (d: Diagram) => readonly { id: string }[]): Map<string, unknown> {
  const labels = labelsOf(d);
  return new Map(of(d).map((x) => [x.id, labels.get(x.id)?.at]));
}

/** The layers and the lanes of a diagram. */
const layersAndLanes = (d: Diagram) => [...d.layers, ...(d.lanes ?? [])];

/** The commands for where a layer's or a lane's label sits along its head, where that changed. */
function headsAt(ops: Op[], b: Diagram, a: Diagram): void {
  const was = atOf(b, layersAndLanes);
  for (const [id, at] of atOf(a, layersAndLanes)) {
    if (was.get(id) !== at) ops.push({ op: "label.set", ids: [id], at: str(at) });
  }
}

/** The commands for where a column's heading sits: it takes its fraction with its text, so one with no heading has none to say. */
function headingsAt(ops: Op[], b: Diagram, a: Diagram): void {
  const was = atOf(b, (d) => d.columns ?? []);
  const labels = labelsOf(a);
  for (const x of a.columns ?? []) {
    const label = labels.get(x.id);
    if (label?.text === undefined) continue;
    if (was.get(x.id) !== label.at) ops.push({ op: "label.set", ids: [x.id], at: str(label.at) });
  }
}

/** Says where labels sit along their heads and how they line up, before the edges come. */
export function labelsSay(cx: Ctx): void {
  const { b, a, ops } = cx;
  headsAt(ops, b, a);
  headingsAt(ops, b, a);
  aligns(ops, everyNode(b), everyNode(a));
  labelAligns(ops, b, a, (d) => d.lanes);
}
