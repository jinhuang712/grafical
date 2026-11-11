// The legend's entries (specs/decisions, "The legend may explain a style's colors and a type's shape", "A legend entry
// is named by the style or the type it explains", "A legend's entries keep the order the agent gives them"): each is
// named by its address, such as `type:async`, and sits in the list of its sort, in the order it was first named. Pure.

import { LEGEND_LISTS, type Legend, type LegendSort, type LegendWords } from "./objects/legend.ts";

/** The sorts, in the order the file holds their lists. */
export const LEGEND_SORTS = Object.keys(LEGEND_LISTS) as LegendSort[];

/** An entry's address: its sort and what it names, as `sort:name`. */
export const entryId = (sort: LegendSort, id: string) => `${sort}:${id}`;

/** An address as its sort and name, or undefined when it holds no sort the legend has or no name. */
export function parseEntryId(address: string): { sort: LegendSort; id: string } | undefined {
  const cut = address.indexOf(":");
  const sort = address.slice(0, cut);
  const id = address.slice(cut + 1);
  if (cut <= 0 || id === "" || !(sort in LEGEND_LISTS)) return undefined;
  return { sort: sort as LegendSort, id };
}

/** The entries of a legend in the order the agent gave them, by sort in the file's order. */
export function legendOf(l: Legend | undefined): { sort: LegendSort; id: string; text: string }[] {
  return LEGEND_SORTS.flatMap((sort) =>
    (l?.[LEGEND_LISTS[sort]] ?? []).map((x) => ({ sort, id: x.id, text: x.text })),
  );
}

/** The words of one list, in order. */
export function wordsOf(l: Legend | undefined, sort: LegendSort): LegendWords[] {
  return l?.[LEGEND_LISTS[sort]] ?? [];
}

/** A legend with one list replaced; undefined when no list has an entry left. */
export function withList(
  l: Legend | undefined,
  sort: LegendSort,
  list: LegendWords[],
): Legend | undefined {
  const out: Legend = { ...(l ?? {}) };
  if (list.length > 0) out[LEGEND_LISTS[sort]] = list;
  else delete out[LEGEND_LISTS[sort]];
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * A legend with one entry's words set, which takes its place at the end of its list when it is new and keeps it
 * when it is not, or, with no text, taken away.
 */
export function withWords(
  l: Legend | undefined,
  sort: LegendSort,
  id: string,
  text: string | undefined,
): Legend | undefined {
  const list = wordsOf(l, sort);
  if (text === undefined) {
    return withList(
      l,
      sort,
      list.filter((x) => x.id !== id),
    );
  }
  const at = list.findIndex((x) => x.id === id);
  if (at < 0) return withList(l, sort, [...list, { id, text }]);
  return withList(
    l,
    sort,
    list.map((x, k) => (k === at ? { id, text } : x)),
  );
}
