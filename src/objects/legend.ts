// The legend: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in operations/apply/legend.ts and its difference in operations/diff/legend.ts.

import { z } from "zod";
import type { Facts, OpError } from "../core/errors.ts";
import type { Diagram } from "./diagram.ts";
import { WEIGHT_LEVEL, WEIGHT_MAX, WEIGHT_MIN } from "./edge.ts";
import { nodeId, text } from "./file/fields.ts";
import { bad, type Read } from "./file/read.ts";
import { closest } from "./file/suggest.ts";
import { many, TEXT } from "./file/words.ts";
import { type Attr, block, quote, ref } from "./file/write.ts";
import { MARK_TEXT_MAX, markNameTooLong } from "./mark.ts";
import { typeNames } from "./type.ts";

/** One legend entry: what it names and the agent's words. */
export interface LegendWords {
  /** A type's or a style's id, a weight's level or width as text, or a mark's name. */
  id: string;
  text: string;
}

/** The sorts of name a legend holds, each with the key of its list, in the order the file holds them (specs/decisions, "The legend says only what the agent named"). */
export const LEGEND_LISTS = {
  type: "types",
  style: "styles",
  weight: "weights",
  mark: "marks",
} as const;
export type LegendSort = keyof typeof LEGEND_LISTS;

/**
 * The legend's words (specs/decisions, "The legend says only what the agent named"): one list for each sort of name,
 * each in the order the agent gave (specs/decisions, "The legend says only what the agent named"). A weight is named by
 * its level or, for a width in pixels, by its number written as a string; a mark by its name. What is not named has no
 * entry (specs/decisions, "The legend says only what the agent named").
 */
export type Legend = { [S in LegendSort as (typeof LEGEND_LISTS)[S]]?: LegendWords[] };

/** How a legend's entries run (specs/decisions, "A legend is a grid beside the title unless the agent states otherwise"). */
export const LEGEND_RUNS = ["grid", "across", "down"] as const;
export type LegendRun = (typeof LEGEND_RUNS)[number];

/** Where a legend sits (specs/decisions, "A legend is a grid beside the title unless the agent states otherwise"). */
export const LEGEND_PLACES = ["beside-title", "under-title", "under-picture"] as const;
export type LegendPlace = (typeof LEGEND_PLACES)[number];

/** How the legend names an edge's weight: its level, or its width in pixels as text (specs/decisions, "The legend says only what the agent named"). */
export function weightKey(w: string | number): string {
  return typeof w === "number" ? String(w) : w;
}

/** A legend entry's words (specs/decisions, "The legend says only what the agent named"). */
const entryWords = text;

/** One list of the legend: the names of its sort, each with the agent's words, in the order the agent gave. */
export const legendList = (key: z.ZodType<string>) =>
  z.array(z.strictObject({ id: key, text: entryWords }));

/** A width in pixels, written as a legend's key (specs/decisions, "The legend says only what the agent named"). */
export const WIDTH_KEY = /^[0-9]+(\.[0-9]+)?$/;

/**
 * What a legend may name as a weight (specs/decisions, "The legend says only what the agent named"): a level other than thin, or a width in
 * pixels within the limits. Returns the facts of a refusal, or undefined. `levels` are
 * the levels the stylesheet has; whether a level exists is checked once it is read.
 */
export function legendWeightProblem(
  key: string,
  levels: readonly string[] = ["thick", "heavy"],
): Facts | undefined {
  const facts: Facts = {
    allowed: levels.filter((l) => l !== "thin"),
    min: WEIGHT_MIN,
    max: WEIGHT_MAX,
  };
  if (WIDTH_KEY.test(key)) {
    const w = Number(key);
    return w >= WEIGHT_MIN && w <= WEIGHT_MAX ? undefined : facts;
  }
  return key !== "thin" && WEIGHT_LEVEL.test(key) ? undefined : facts;
}

export const legendSchema = z.strictObject({
  types: legendList(nodeId).optional(),
  styles: legendList(nodeId).optional(),
  weights: legendList(z.string()).optional(),
  marks: legendList(z.string()).optional(),
});

/** The legend of a parsed file, as the model holds it; undefined when it names nothing. */
export function buildLegend(p: z.output<typeof legendSchema>): Legend | undefined {
  const legend: Legend = {};
  for (const sort of LEGEND_SORTS) {
    const key = LEGEND_LISTS[sort];
    const list = p[key];
    if (list === undefined || list.length === 0) continue;
    // A width is named as the edge's number names it: 2.5 and not 2.50.
    legend[key] = list.map((x) => ({
      id: sort === "weight" && WIDTH_KEY.test(x.id) ? String(Number(x.id)) : x.id,
      text: x.text,
    }));
  }
  return Object.keys(legend).length > 0 ? legend : undefined;
}

/** Legend rules: no name twice in a list, a type that exists, a weight within limits and a mark no longer than a mark may be. */
export function checkLegend(d: Diagram, index: number): OpError[] {
  const errors: OpError[] = [];
  for (const sort of LEGEND_SORTS) {
    const list = wordsOf(d.legend, sort);
    const field = `legend.${LEGEND_LISTS[sort]}`;
    const again = new Set<string>();
    for (const { id } of list) {
      if (again.has(id)) {
        errors.push({ code: "duplicate-id", index, field, found: id, facts: { is: "legend" } });
      }
      again.add(id);
      if (sort === "type" && !typeNames(d).includes(id)) {
        errors.push({
          code: "unknown-type",
          index,
          field,
          found: id,
          facts: { near: closest(id, typeNames(d)) },
        });
      }
      if (sort === "weight") {
        const facts = legendWeightProblem(id);
        if (facts !== undefined) errors.push({ code: "bad-value", index, field, found: id, facts });
      }
      if (sort === "mark" && markNameTooLong(id)) {
        errors.push({
          code: "mark-too-long",
          index,
          field,
          found: id,
          facts: { max: MARK_TEXT_MAX },
        });
      }
    }
  }
  return errors;
}

// The legend's entries (specs/decisions, "The legend says only what the agent named"): each is named by its address,
// such as `type:async`, and sits in the list of its sort, in the order it was first named. Pure.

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

/** The attribute names the legend block takes in the file: one per list. */
export const LEGEND_ATTRS = Object.values(LEGEND_LISTS);

/** The legend's file block, or none when it names nothing. */
export function writeLegend(d: Diagram): string[] {
  if (d.legend === undefined || Object.keys(d.legend).length === 0) return [];
  // A type or a style is a reference; a weight or a mark, the text that names it. Each list keeps the agent's order.
  const lines = (sort: LegendSort, key: (id: string) => string): Attr => {
    const list = d.legend?.[LEGEND_LISTS[sort]] ?? [];
    return [
      LEGEND_LISTS[sort],
      list.length > 0 ? list.map((x) => `${key(x.id)} ${quote(x.text)}`) : undefined,
    ];
  };
  return [
    block("legend", undefined, [
      lines("type", ref),
      lines("style", ref),
      lines("weight", quote),
      lines("mark", quote),
    ]),
  ];
}

/** The legend's lists as the plain object, or the refusal of the line that is no entry; undefined when the file has no legend. */
export function readLegend(r: Read): Record<string, unknown> | OpError[] | undefined {
  const legend = r.of("legend")[0];
  if (legend === undefined) return undefined;
  const o: Record<string, unknown> = {};
  for (const sort of LEGEND_SORTS) {
    const key = LEGEND_LISTS[sort];
    const lines = legend.attrs.get(key);
    if (!Array.isArray(lines)) continue;
    const items = readList(r, sort, lines, legend.at.get(key) ?? legend.line);
    if (!Array.isArray(items)) return [items];
    o[key] = items;
  }
  return o;
}

/** A quoted string as the file writes it, escapes included. */
const QUOTED = '("(?:[^"\\\\]|\\\\.)*")';

/**
 * The entries of one list, whose first line follows the file line `start`, or the refusal
 * of the first line that is no entry. A type or a style is named by its reference, a weight
 * or a mark by a quoted string.
 */
function readList(
  r: Read,
  sort: LegendSort,
  lines: string[],
  start: number,
): LegendWords[] | OpError {
  const byRef = sort === "type" || sort === "style";
  const entry = new RegExp(`^${byRef ? "@(\\S+)" : QUOTED} ${QUOTED}$`);
  const items: LegendWords[] = [];
  for (const [k, line] of lines.entries()) {
    const m = entry.exec(line);
    const at = start + 1 + k;
    if (m === null) return bad(r.text, at);
    try {
      const id = byRef ? (m[1] as string) : JSON.parse(m[1] as string);
      items.push({ id, text: JSON.parse(m[2] as string) as string });
    } catch (e) {
      if (!(e instanceof SyntaxError)) throw e;
      return bad(r.text, at);
    }
  }
  return items;
}

/** A place among a legend's entries, which are named by their addresses. */
const LEGEND_PLACE = { first: z.boolean(), last: z.boolean(), before: TEXT, after: TEXT };

/** The operations on a legend, by name, as the command line takes them. */
export const LEGEND_OPS = {
  "legend.set": many(TEXT, { text: TEXT }, ["text"]),
  "legend.move": many(TEXT, LEGEND_PLACE),
  "legend.remove": many(TEXT, {}),
};
