import { RESET } from "../../objects/file/words.ts";
import { labelOf } from "../../objects/labels.ts";
import { COLUMN_ATTRIBUTES } from "../../objects/regions/column.ts";
import type { Ctx } from "./context.ts";
import type { Members } from "./members.ts";
import { ownFlags, str, styleFlag } from "./shared.ts";

/** Removes every column that does not keep its entry. */
export function columnsGo(cx: Ctx): void {
  const { ops, goneColumns } = cx;
  for (const c of goneColumns) ops.push({ op: "column.remove", ids: [c] });
}

/** Makes the new columns and says the new heading of those that stay. */
export function columnsSay(cx: Ctx): void {
  const { b, a, ops, keptColumns } = cx;
  // A column is made once the lanes that ran as columns are left: a diagram has one or the other.
  for (const c of a.columns ?? []) {
    const text = labelOf(a, c.id)?.text;
    if (!keptColumns.has(c.id))
      ops.push({
        op: "column.set",
        ids: [c.id],
        ...(text === undefined ? {} : { label: text }),
        ...styleFlag(c.style),
        ...ownFlags(COLUMN_ATTRIBUTES.own, undefined, c),
      });
    else {
      const was = (b.columns ?? []).some((y) => y.id === c.id) ? labelOf(b, c.id)?.text : undefined;
      if (was !== text) ops.push({ op: "column.set", ids: [c.id], label: str(text) });
    }
  }
}

/** Takes the nodes that leave a column out of it, then puts those that join each column in it. */
export function columnsJoin(cx: Ctx, m: Members): void {
  const { ops, aColumns } = cx;
  const { columnLeave, columnJoin } = m;
  if (columnLeave.length > 0) ops.push({ op: "node.set", ids: columnLeave, column: RESET });
  for (const c of aColumns) {
    const members = columnJoin.get(c);
    if (members !== undefined) ops.push({ op: "node.set", ids: members, column: c });
  }
}
