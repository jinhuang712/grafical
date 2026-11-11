/** One legend entry: what it names and the agent's words. */
export interface LegendWords {
  /** A type's or a style's id, a weight's level or width as text, or a mark's name. */
  id: string;
  text: string;
}

/** The sorts of name a legend holds, each with the key of its list, in the order the file holds them (specs/decisions, "The legend may explain a style's colors and a type's shape"). */
export const LEGEND_LISTS = {
  type: "types",
  style: "styles",
  weight: "weights",
  mark: "marks",
} as const;
export type LegendSort = keyof typeof LEGEND_LISTS;

/**
 * The legend's words (specs/decisions, "A legend for widths and marks", "The legend may explain a style's colors and a
 * type's shape"): one list for each sort of name, each in the order the agent gave (specs/decisions, "A legend's entries
 * keep the order the agent gives them"). A weight is named by its level or, for a width in pixels, by its number written
 * as a string; a mark by its name. What is not named has no entry (specs/decisions, "The legend says only what the agent
 * named").
 */
export type Legend = { [S in LegendSort as (typeof LEGEND_LISTS)[S]]?: LegendWords[] };

/** How a legend's entries run (specs/decisions, "A legend runs as a grid by kind unless the agent chooses across or down"). */
export const LEGEND_RUNS = ["grid", "across", "down"] as const;
export type LegendRun = (typeof LEGEND_RUNS)[number];

/** Where a legend sits (specs/decisions, "A legend sits beside the title unless the agent puts it under the title or the picture"). */
export const LEGEND_PLACES = ["beside-title", "under-title", "under-picture"] as const;
export type LegendPlace = (typeof LEGEND_PLACES)[number];

/** How the legend names an edge's weight: its level, or its width in pixels as text (specs/decisions, "A legend for widths and marks"). */
export function weightKey(w: string | number): string {
  return typeof w === "number" ? String(w) : w;
}
