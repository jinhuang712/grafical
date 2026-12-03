// One gutter channel (specs/decisions, "Our own gap router"): orders the horizontal runs inside a gutter,
// gives each a row, and places the labels the gutter carries. It sees only the
// visits inside this gutter.
//
// The rows are built so that no two edges and no label touch (specs/decisions, "Defects owned by who can fix them"):
// 1. Two edges that would run on top of each other fix an order: the one that
//    enters from the top ends above the one that enters from the bottom.
// 2. Each label takes the best slot along its run that no edge crosses from top to
//    bottom, and that slot fixes an order too: an edge that reaches it from above
//    ends above the label, one that reaches it from below starts below it. A label
//    with no such slot tries again wrapped onto two or three lines.
// 3. The runs are ordered for few crossings, within the fixed order.
// 4. Each run, in that order, takes the first layer from its earliest one where it
//    and its label touch nothing placed so far. The gutter grows rather than
//    squeezes (specs/decisions, "Layout computed again on every change"): the fixed order guarantees such a row further down.
// A label with no free slot at all is returned, so that it can move to another
// gutter of its path. When it has none left, no edge moves for it: it takes the slot
// that costs least, and the write is refused (specs/decisions, "A text the engine seats moves no node and no edge").
//
// The runs of one fan-out or fan-in carry the same `bundle`: their stubs at one x are
// the shared trunk, one line, and never count against each other.
//
// Vertical positions here are in "row px": row t lies at t * pitch. Assembly turns
// them into absolute y once the gutter's height step is known.
import { ROUTE, STEP } from "../base/sizes.ts";
import { badgeBox, EPS, labelBox } from "./gutter-boxes.ts";
import { type Conflicts, conflicts, EDGE_PAD, SAME_X } from "./gutter-conflicts.ts";
import { FixedOrder, NEAR, orderRuns, pairCost } from "./gutter-order.ts";
import {
  type Candidate,
  candidates,
  openSlots,
  type SlotGutter,
  seat,
  setForm,
} from "./gutter-slots.ts";
import type { LabelForm, Visit } from "./index.ts";

/** Layers a run may go below every run placed so far, besides the height of two labels. */
const SEARCH = 4;
/** Stubs this close are ordered after those at one x and before the near ones. */
const CLOSE = 4;
/** How far two stubs may lie apart and still fix an order, exact ones first, then close and near ones. */
const MEET_REACHES = [SAME_X, CLOSE, NEAR] as const;
/**
 * A self-loop runs two layers deeper, so that its arrowhead has room to turn back: layers count from the layer's
 * bottom, which a node reaches since every node takes its layer's height (specs/decisions, "Fan-outs of three bundle").
 */
const SELF_LOOP_ROWS = 2;

export interface GutterResult {
  /** Layers the gutter needs, labels included. */
  rows: number;
  /** Edges whose label found no clear slot here, on any number of lines. */
  stranded: string[];
}

function cmp(a: string, b: string): number {
  if (a < b) return -1;
  return a > b ? 1 : 0;
}

/**
 * An edge entering from the top that meets one entering from the bottom at the same x must end above it. Edges
 * that meet exactly come first, then near ones, so that a cycle of near ones never stops two exact ones from being
 * ordered.
 */
function fixMeetings(ranked: Visit[], order: FixedOrder): void {
  for (const reach of MEET_REACHES) {
    ranked.forEach((a, i) => {
      ranked.forEach((b, j) => {
        if (i === j) return;
        const meet = a.stubs.some(
          (s) => s.top && b.stubs.some((t) => !t.top && Math.abs(s.x - t.x) < reach),
        );
        if (meet) order.fix([[i, j]]);
      });
    });
  }
}

/**
 * Seats every label in its best open slot whose order fits the order fixed so far, the labels with the fewest open
 * slots first. A label with none tries again wrapped onto more lines, which is narrower. Returns the runs whose label
 * found no open slot: each takes its best slot on one line.
 */
function seatLabels(g: SlotGutter): Set<Visit> {
  const labelled = g.ranked
    .filter((v) => v.label !== undefined)
    .map((v) => ({ v, open: v.label === undefined ? 0 : openSlots(g, v, v.label).length }))
    .sort((a, b) => a.open - b.open || cmp(a.v.id, b.v.id));
  const stranded = new Set<Visit>();
  for (const { v } of labelled) {
    const lab = v.label;
    if (lab === undefined) continue;
    const one: LabelForm = { w: lab.w, h: lab.h, lines: 1, maxWidth: lab.maxWidth };
    let chosen: Candidate | undefined;
    for (const form of [one, ...(lab.narrower?.() ?? [])]) {
      setForm(lab, form);
      chosen = openSlots(g, v, lab).find((o) => g.order.fix(o.pairs))?.c;
      if (chosen !== undefined) break;
    }
    if (chosen === undefined) {
      setForm(lab, one);
      stranded.add(v);
      chosen = candidates(v, lab)[0];
    }
    if (chosen !== undefined) seat(lab, chosen);
  }
  return stranded;
}

/** The runs, their order and costs, and how far down a run may look for a clear row. */
interface Rows {
  ranked: Visit[];
  order: FixedOrder;
  cost: number[][];
  geo: Conflicts;
  stranded: Set<Visit>;
  /** Rows a run may look past the deepest run placed so far. */
  search: number;
}

/** Whether run k, placed before run i, must lie above it: the order fixes it, or the runs' preference sets it. */
function liesAbove(r: Rows, k: number, i: number): boolean {
  if (r.order.below[k]?.has(i) === true) return true;
  return (r.cost[k]?.[i] ?? 0) !== (r.cost[i]?.[k] ?? 0);
}

/** The first row run i may take: below each run placed before it that the order or its preference puts above it. */
function earliestRow(r: Rows, i: number, before: number[]): number {
  const v = r.ranked[i] as Visit;
  let t0 = v.members.some((m) => m.plan.u === m.plan.v) ? SELF_LOOP_ROWS : 0;
  for (const k of before) {
    const u = r.ranked[k];
    if (u !== undefined && liesAbove(r, k, i)) t0 = Math.max(t0, u.row + 1);
  }
  return t0;
}

/** The conflicts of run v on row t with everything placed, counted until they reach `bound`. */
function rowCost(r: Rows, v: Visit, t: number, placed: Visit[], bound: number | undefined): number {
  const bv = r.geo.boxOf(v, t);
  let c = bv === undefined ? 0 : r.geo.own(v, t, bv);
  for (const u of placed) {
    if (bound !== undefined && c >= bound) break;
    c += r.geo.pair({ v, row: t, box: bv }, { v: u, row: u.row, box: r.geo.boxOf(u, u.row) });
  }
  return c;
}

/** A row for a run, its conflicts there, and the slot its label takes there. */
interface RowChoice {
  t: number;
  c: number;
  slot: Candidate | undefined;
}

/** A run looking for its row, the slots its label tries on each row, and the runs placed so far. */
interface RowSearch {
  v: Visit;
  slots: (Candidate | undefined)[];
  placed: Visit[];
}

/** The slots a run's label tries on each row: every slot of its run for a stranded label, else the one it has. */
function slotsToTry(r: Rows, v: Visit): (Candidate | undefined)[] {
  const lab = v.label;
  if (lab === undefined) return [undefined];
  return r.stranded.has(v) ? candidates(v, lab) : [{ ...lab, score: 0 }];
}

/** The better of `best` and each slot on row t, stopping at the first slot with no conflict. */
function tryRow(
  r: Rows,
  s: RowSearch,
  t: number,
  best: RowChoice | undefined,
): RowChoice | undefined {
  const lab = s.v.label;
  for (const slot of s.slots) {
    if (lab !== undefined && slot !== undefined) seat(lab, slot);
    const c = rowCost(r, s.v, t, s.placed, best?.c);
    if (best === undefined || c < best.c) best = { t, c, slot };
    if (c === 0) break;
  }
  return best;
}

/**
 * The first clear row from t0 to `last`, with the slot its label takes there: a stranded label tries every slot of
 * its run on each row. With no clear row, the one with the fewest conflicts.
 */
function bestRow(
  r: Rows,
  v: Visit,
  rows: { t0: number; last: number },
  placed: Visit[],
): RowChoice | undefined {
  const search: RowSearch = { v, slots: slotsToTry(r, v), placed };
  let best: RowChoice | undefined;
  for (let t = rows.t0; t <= rows.last; t++) {
    best = tryRow(r, search, t, best);
    if (best?.c === 0) break;
  }
  return best;
}

/**
 * Gives each run, in `sequence`, the first clear row from the earliest allowed. Below the deepest run and two of the
 * tallest labels, every row is clear.
 */
function placeRows(r: Rows, sequence: number[], fixed: Visit[]): void {
  const placed: Visit[] = [...fixed];
  let deepest = -1;
  sequence.forEach((i, pos) => {
    const v = r.ranked[i];
    if (v === undefined) return;
    const t0 = earliestRow(r, i, sequence.slice(0, pos));
    const best = bestRow(r, v, { t0, last: Math.max(t0, deepest) + r.search }, placed);
    if (best === undefined) return;
    if (v.label !== undefined && best.slot !== undefined) seat(v.label, best.slot);
    v.row = best.t;
    deepest = Math.max(deepest, best.t);
    placed.push(v);
  });
}

/** How far down a run's label, or its badge, reaches: a badge keeps clear of an arrowhead at the gutter's bottom. */
function labelBottom(v: Visit, pitch: number): number | undefined {
  const lab = v.label;
  if (lab === undefined || v.row < 0) return undefined;
  const box = labelBox(lab, lab.mode, lab.x0, v.row, pitch);
  const head = lab.badge?.bottom ?? 0;
  const g = badgeBox(v, lab, v.row, pitch);
  if (g === undefined) return box.y1;
  return Math.max(box.y1, g.y1 + (head > 0 ? head + STEP.arrowClear - EDGE_PAD : 0));
}

/** The layers the gutter needs: below every run, and below every label with room to the gutter's bottom. */
function rowsNeeded(ranked: Visit[], pitch: number): number {
  let rows = 0;
  for (const v of ranked) {
    rows = Math.max(rows, v.row + 1);
    const bottom = labelBottom(v, pitch);
    if (bottom !== undefined) rows = Math.max(rows, Math.ceil((bottom + EDGE_PAD) / pitch - EPS));
  }
  return rows;
}

/**
 * Orders the runs, gives each a row and places every label. `sides` holds the x of each
 * group side that runs through the gutter: like an edge, no label lies across one.
 */
export function routeGutter(
  visits: Visit[],
  pitch: number,
  sides: readonly number[] = [],
): GutterResult {
  for (const v of visits) v.row = -1;
  const ranked = visits
    .filter((v) => v.hi - v.lo > EPS || v.label !== undefined)
    .sort((a, b) => cmp(a.id, b.id));
  // Straight edges without a label need no row: they cross the whole gutter.
  const fixed = visits.filter((v) => !ranked.includes(v));
  if (ranked.length === 0) return { rows: 0, stranded: [] };
  const order = new FixedOrder(ranked.length);
  fixMeetings(ranked, order);
  const index = new Map(ranked.map((v, i) => [v, i]));
  const stranded = seatLabels({ visits, ranked, index, sides, order });
  // An order with few crossings, within the fixed order.
  const cost: number[][] = ranked.map((a) => ranked.map((b) => (a === b ? 0 : pairCost(a, b))));
  const tallest = Math.max(0, ...ranked.map((v) => v.label?.h ?? 0));
  const search = SEARCH + 2 * Math.ceil((tallest + ROUTE.labelGap + ROUTE.labelClear) / pitch);
  const rows: Rows = { ranked, order, cost, geo: conflicts(pitch), stranded, search };
  placeRows(rows, order.sequence(orderRuns(cost)), fixed);
  const strandedIds = [...stranded].flatMap((v) => (v.label === undefined ? [] : [v.label.edgeId]));
  return { rows: rowsNeeded(ranked, pitch), stranded: strandedIds };
}
