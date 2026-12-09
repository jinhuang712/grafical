// The legend's grid (DECISIONS.md, "A legend is a grid beside the title unless the agent states otherwise"): the named
// entries in rows as they run, the room the grid takes, and each entry's sample and words placed. Pure.

import type { Rect } from "../../core/geometry.ts";
import type { LegendRun } from "../../objects/legend/legend.ts";
import type { Measurer } from "../../text/types.ts";
import type { TypeRamp } from "../../theme/themes.ts";
import { lineBox, placeLine } from "../base/lines.ts";
import { FRAME, MARK_STEP } from "../base/sizes.ts";
import { markWidth } from "../place/size.ts";
import type { PlacedText, SceneLegendItem } from "../scene/scene.ts";
import { LEGEND_ROWS, type Named } from "./legend.ts";

/** The grid the named entries sit in, and the room it takes. */
export interface LegendGrid {
  items: (Omit<SceneLegendItem, "label" | "rect"> & { rect: Rect; text: string })[];
  width: number;
  height: number;
  /** The height of the first row, which sits level with the title. */
  firstRow: number;
}

/** The width of the widest entry: the least room a legend can run in. */
export function widestEntry(entries: Named[], m: Measurer, T: TypeRamp): number {
  return Math.max(0, ...entries.map((e) => entryWidth(e, m, T)));
}

const sampleWidth = (e: Named, m: Measurer) =>
  e.sample.kind === "mark" ? markWidth(e.sample.mark, m) : FRAME.legendSampleW;
const entryWidth = (e: Named, m: Measurer, T: TypeRamp) =>
  sampleWidth(e, m) + FRAME.legendLabelGap + m.measure(e.text, T.legend).width;

/** The entries in rows as they run: a row for each kind, one to a row down, or wrapping at `room` across. */
function rowsOf(
  entries: Named[],
  run: LegendRun,
  room: number,
  entryW: (e: Named) => number,
): Named[][] {
  if (run === "grid") {
    return LEGEND_ROWS.map((row) => entries.filter((e) => e.row === row)).filter(
      (of) => of.length > 0,
    );
  }
  if (run === "down") return entries.map((e) => [e]);
  // Each row takes entries while the next one still fits; an entry wider than the room has a row to itself.
  const rows: Named[][] = [];
  let x = 0;
  for (const e of entries) {
    const last = rows[rows.length - 1];
    if (last === undefined || x + FRAME.legendColumnGap + entryW(e) > room) {
      rows.push([e]);
      x = entryW(e);
    } else {
      last.push(e);
      x += FRAME.legendColumnGap + entryW(e);
    }
  }
  return rows;
}

/** The rows laid out from the top: each entry's sample at its x, the widest row's width, the bottom and each row's height. */
function layRows(
  rows: Named[][],
  xOf: (k: number, x: number) => number,
  lh: number,
  sized: { m: Measurer; entryW: (e: Named) => number },
): { items: LegendGrid["items"]; width: number; y: number; rowH: number[] } {
  const items: LegendGrid["items"] = [];
  let y = 0;
  let width = 0;
  const rowH: number[] = [];
  for (const row of rows) {
    // A row is as high as its words, its samples, or the small mark it holds.
    const hasMark = row.some((e) => e.sample.kind === "mark");
    const h = Math.max(lh, FRAME.legendSampleH, hasMark ? MARK_STEP.s.h : 0);
    rowH.push(h);
    let x = 0;
    row.forEach((e, k) => {
      const w = sampleWidth(e, sized.m);
      const sh = e.sample.kind === "mark" ? MARK_STEP.s.h : FRAME.legendSampleH;
      const at = xOf(k, x);
      items.push({
        id: e.id,
        sample: e.sample,
        text: e.text,
        rect: { x: at, y: y + (h - sh) / 2, w, h: sh },
      });
      x = at + sized.entryW(e) + FRAME.legendColumnGap;
      width = Math.max(width, at + sized.entryW(e));
    });
    y += h + FRAME.legendRowGap;
  }
  return { items, width, y, rowH };
}

/**
 * The legend's entries in rows (DECISIONS.md, "A legend is a grid beside the title unless the agent states
 * otherwise"). grid: a row for each kind of entry that has one, the k-th entry of every row starting at one x, each column as
 * wide as its widest entry. across: the entries in one sequence, in the grid's order, in rows that wrap at `room` with no
 * columns lined up. down: one entry to a row. The rows are placed with their top left corner at (0, 0).
 */
export function legendGrid(
  entries: Named[],
  m: Measurer,
  T: TypeRamp,
  run: LegendRun = "grid",
  room = Number.POSITIVE_INFINITY,
): LegendGrid {
  const entryW = (e: Named) => entryWidth(e, m, T);
  const rows = rowsOf(entries, run, room, entryW);
  const columns = Math.max(0, ...rows.map((r) => r.length));
  const colW = Array.from({ length: columns }, (_, k) =>
    Math.max(0, ...rows.map((r) => (r[k] === undefined ? 0 : entryW(r[k] as Named)))),
  );
  const colX = colW.map((_, k) =>
    colW.slice(0, k).reduce((sum, w) => sum + w + FRAME.legendColumnGap, 0),
  );
  const grid = run === "grid";
  const xOf = (k: number, x: number) => (grid ? (colX[k] as number) : x);
  const laid = layRows(rows, xOf, lineBox("legend", m, T), { m, entryW });
  const gridWidth =
    colW.reduce((sum, w) => sum + w, 0) + Math.max(0, columns - 1) * FRAME.legendColumnGap;
  return {
    items: laid.items,
    width: grid ? gridWidth : laid.width,
    height: rows.length === 0 ? 0 : laid.y - FRAME.legendRowGap,
    firstRow: laid.rowH[0] ?? 0,
  };
}

/** The grid's items at their place, with their words placed beside their samples. */
export function placeLegend(
  grid: LegendGrid,
  at: { x: number; y: number },
  m: Measurer,
  T: TypeRamp,
): SceneLegendItem[] {
  const lh = lineBox("legend", m, T);
  return grid.items.map((it) => {
    const rect = { x: at.x + it.rect.x, y: at.y + it.rect.y, w: it.rect.w, h: it.rect.h };
    const mid = rect.y + rect.h / 2;
    const label: PlacedText = placeLine(
      "legend",
      it.text,
      { x: rect.x + rect.w + FRAME.legendLabelGap, top: mid - lh / 2 },
      m,
      T,
    );
    return { id: it.id, rect, sample: it.sample, label };
  });
}
