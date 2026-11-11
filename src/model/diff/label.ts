import { everyNode } from "../objects/node.ts";
import type { Ctx } from "./context.ts";
import { aligns, str } from "./shared.ts";

export function labelsSay(cx: Ctx): void {
  const { b, a, ops } = cx;
  // Where a layer's or a lane's label sits along its head, and how labels line up, before the edges come.
  for (const x of [...a.layers, ...(a.lanes ?? [])]) {
    const was = [...b.layers, ...(b.lanes ?? [])].find((y) => y.id === x.id)?.labelAt;
    if (was !== x.labelAt) ops.push({ op: "label.set", ids: [x.id], at: str(x.labelAt) });
  }
  // A column's heading takes its fraction with its text, so one with no heading has none to say.
  for (const x of a.columns ?? []) {
    if (x.label === undefined) continue;
    const was = (b.columns ?? []).find((y) => y.id === x.id)?.labelAt;
    if (was !== x.labelAt) ops.push({ op: "label.set", ids: [x.id], at: str(x.labelAt) });
  }
  aligns(ops, everyNode(b), everyNode(a));
  aligns(ops, b.lanes ?? [], a.lanes ?? []);
}
