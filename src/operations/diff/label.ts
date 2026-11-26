import type { Diagram } from "../../objects/diagram.ts";
import { everyNode } from "../../objects/members.ts";
import type { Op } from "../ops.ts";
import type { Ctx } from "./context.ts";
import { aligns, str } from "./shared.ts";

/** The commands for where a layer's or a lane's label sits along its head, where that changed. */
function headsAt(ops: Op[], b: Diagram, a: Diagram): void {
  for (const x of [...a.layers, ...(a.lanes ?? [])]) {
    const was = [...b.layers, ...(b.lanes ?? [])].find((y) => y.id === x.id)?.labelAt;
    if (was !== x.labelAt) ops.push({ op: "label.set", ids: [x.id], at: str(x.labelAt) });
  }
}

/** The commands for where a column's heading sits: it takes its fraction with its text, so one with no heading has none to say. */
function headingsAt(ops: Op[], b: Diagram, a: Diagram): void {
  for (const x of a.columns ?? []) {
    if (x.label === undefined) continue;
    const was = (b.columns ?? []).find((y) => y.id === x.id)?.labelAt;
    if (was !== x.labelAt) ops.push({ op: "label.set", ids: [x.id], at: str(x.labelAt) });
  }
}

/** Says where labels sit along their heads and how they line up, before the edges come. */
export function labelsSay(cx: Ctx): void {
  const { b, a, ops } = cx;
  headsAt(ops, b, a);
  headingsAt(ops, b, a);
  aligns(ops, everyNode(b), everyNode(a));
  aligns(ops, b.lanes ?? [], a.lanes ?? []);
}
