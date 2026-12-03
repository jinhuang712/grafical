import { RESET } from "../../objects/file/words.ts";
import { andLabel, labelOf } from "../../objects/labels.ts";
import { COLUMN_ATTRIBUTES } from "../../objects/regions/column.ts";
import type { Ctx } from "./context.ts";
import type { Members } from "./members.ts";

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
    const now = andLabel(c, labelOf(a, c.id));
    if (!keptColumns.has(c.id))
      ops.push({
        op: "column.set",
        ids: [c.id],
        ...COLUMN_ATTRIBUTES.changes(undefined, now, ["text"]),
        ...COLUMN_ATTRIBUTES.changes(undefined, c, "looks"),
      });
    else {
      const was = b.columns?.find((y) => y.id === c.id);
      const had = was === undefined ? undefined : andLabel(was, labelOf(b, c.id));
      const label = COLUMN_ATTRIBUTES.changes(had, now, ["text"]);
      if (Object.keys(label).length > 0) ops.push({ op: "column.set", ids: [c.id], ...label });
    }
  }
}

/** Takes the nodes that leave a column out of it, then puts those that join each column in it. */
export function columnsJoin(cx: Ctx, m: Members): void {
  const columnJoin = m.join("column");
  m.say("column", m.leave("column"), RESET);
  for (const c of cx.aColumns) {
    const members = columnJoin.get(c);
    if (members !== undefined) m.say("column", members, c);
  }
}
