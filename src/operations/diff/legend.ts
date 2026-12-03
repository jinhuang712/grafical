import type { LegendSort } from "../../objects/legend/legend.ts";
import { entryId, LEGEND_ENTRY, LEGEND_SORTS } from "../../objects/legend/legend.ts";
import type { Op } from "../ops.ts";
import type { Ctx } from "./context.ts";

/** The id a legend entry goes by. */
export const entry = (e: { sort: LegendSort; id: string }) => entryId(e.sort, e.id);
/** Removes every legend entry that goes, before anything it names changes or goes. */
export function legendGoes(cx: Ctx): void {
  const { ops, bEntries, wanted } = cx;
  // A legend entry that goes is removed before anything it names changes or goes (specs/decisions, "The legend says
  // only what the agent named"); the entries that come or change are said once the types and styles
  // are there.
  for (const e of bEntries) {
    if (!wanted.has(entry(e))) ops.push({ op: "legend.remove", ids: [entry(e)] });
  }
}

/** Says the legend's words that changed, and moves each entry out of place to its own in its list. */
export function legendSays(cx: Ctx): void {
  const { ops, bEntries, aEntries, wanted } = cx;
  // The legend's words, and each list in the order the agent gave (specs/decisions, "The legend says only what the agent
  // named"): a new entry goes last in its list, and each entry out of place moves to its own.
  const was = new Map(bEntries.map((e) => [entry(e), e]));
  for (const e of aEntries) {
    const said = LEGEND_ENTRY.changes(was.get(entry(e)), e, ["text"]);
    if (Object.keys(said).length > 0)
      ops.push({ op: "legend.set", ids: [entry(e)], ...said } as Op);
  }
  for (const sort of LEGEND_SORTS) {
    const want = aEntries.filter((e) => e.sort === sort).map((e) => e.id);
    const have = bEntries.filter((e) => e.sort === sort && wanted.has(entry(e))).map((e) => e.id);
    const now = [...have, ...want.filter((id) => !have.includes(id))];
    for (const [k, id] of want.entries()) {
      if (now[k] === id) continue;
      now.splice(now.indexOf(id), 1);
      now.splice(k, 0, id);
      ops.push(
        k === 0
          ? { op: "legend.move", ids: [entryId(sort, id)], first: true }
          : {
              op: "legend.move",
              ids: [entryId(sort, id)],
              after: entryId(sort, want[k - 1] as string),
            },
      );
    }
  }
}
