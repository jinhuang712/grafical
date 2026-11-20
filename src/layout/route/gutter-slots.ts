// The slots a label of a gutter's run may take (gutter.ts), best first, and what each slot costs: whether an edge
// crosses it from top to bottom, and the order of runs it fixes.

import { ROUTE, STEP } from "../../style/geometry.ts";
import { GRID } from "../base/snap.ts";
import { BESIDE_GAP, badgeBox, EPS, inside, ON_CLEAR, onRun } from "./gutter-boxes.ts";
import { type FixedOrder, pairCost } from "./gutter-order.ts";
import type { LabelForm, Visit, VisitLabel } from "./index.ts";

/** Each edge inside a label's slot costs the slot as much as this many px of sliding. */
const SLOT_EDGE = 8;
/** Each crossing a label's slot forces, by the order it fixes, costs this many px of sliding. */
const SLOT_CROSS = 64;
/** The score of the slot right of a run shorter than its label: before every slot on the run. */
const SHORT_RUN_RIGHT = -2;
/** The score of the slot left of a run shorter than its label: after the right one and before every slot on the run. */
const SHORT_RUN_LEFT = -1;
/** The score of the slot right of a run as long as its label: after every other slot. */
const LONG_RUN_RIGHT = 1000;
/** The score of the slot left of a run as long as its label: the last of all. */
const LONG_RUN_LEFT = 1001;
/** The score of a label on its edge where the edge comes in or goes out, before every slot along the run. */
const THROUGH_SCORE = -4;
/** How much of a run a label above or below it keeps over, at most: it slides until only this much is left. */
const TOUCH = 16;
/** Sliding a label this many px costs as much as seating it below its run rather than above. */
const BELOW_PENALTY = 24;

/** A place for a label along its run, and its score: lower is better. */
export interface Candidate {
  mode: VisitLabel["mode"];
  x0: number;
  score: number;
  /** The x of the label's own edge that passes through it, on its way to or from the run. */
  through?: number;
}

/** A label slot, whether an edge crosses it, and the order it fixes: [above, below] pairs. */
interface Slot {
  c: Candidate;
  crossed: boolean;
  pairs: [number, number][];
  cost: number;
}

/** What the slots of a gutter's labels are weighed against. */
export interface SlotGutter {
  visits: Visit[];
  /** The runs that need a row, by index. */
  ranked: Visit[];
  index: Map<Visit, number>;
  /** The x of each group side through the gutter: like an edge, no label lies across one. */
  sides: readonly number[];
  order: FixedOrder;
}

/** Does this label sit on its edge? A step's badge rides the edge, so its label keeps beside it. */
function rides(lab: VisitLabel): boolean {
  return lab.badge === undefined && lab.beside !== true;
}

/** The left ends of a label slid from x0 both ways in steps of the grid, up to `reach`, with how far each slid. */
function slides(x0: number, reach: number): { x0: number; d: number }[] {
  const out: { x0: number; d: number }[] = [];
  for (let d = 0; d <= reach + EPS; d += GRID) {
    for (const x of d > 0 ? [x0 + d, x0 - d] : [x0]) out.push({ x0: x, d });
  }
  return out;
}

/**
 * On a straight vertical edge, centred on it: the label's patch breaks the edge, as a flow chart's labels do. A
 * step's badge rides the edge, so a badge keeps its label beside it, on either side.
 */
function straightSlots(v: Visit, lab: VisitLabel): Candidate[] {
  const on: Candidate[] = rides(lab) ? [{ mode: "on", x0: v.lo - lab.w / 2, score: -1 }] : [];
  return [
    ...on,
    { mode: "beside", x0: v.lo + BESIDE_GAP, score: 0 },
    { mode: "beside", x0: v.lo - BESIDE_GAP - lab.w, score: 1 },
  ];
}

/**
 * On the run, clear of its corners, so that the edge reads through the label (specs/decisions, "An edge's label sits
 * on its edge"). A run too short for the label carries it on the edge where it comes in or goes out, the edge passing
 * through it.
 */
function onRunSlots(v: Visit, lab: VisitLabel): Candidate[] {
  const c = (v.lo + v.hi) / 2;
  const room = (v.hi - v.lo - lab.w) / 2 - ON_CLEAR;
  const out: Candidate[] = slides(c - lab.w / 2, room).map(({ x0, d }) => ({
    mode: "on",
    x0,
    score: d - 1,
  }));
  if (room < -EPS) {
    v.stubs.forEach((s, i) => {
      const mode = s.top ? "above" : "below";
      out.push({ mode, x0: s.x - lab.w / 2, score: i + THROUGH_SCORE, through: s.x });
    });
  }
  return out;
}

/** Above the run, then below it, slid along it while it still touches the run. */
function offRunSlots(v: Visit, lab: VisitLabel): Candidate[] {
  const len = v.hi - v.lo;
  const c = (v.lo + v.hi) / 2;
  const reach = Math.max(0, (len + lab.w) / 2 - Math.min(TOUCH, len));
  // A step's badge sits on the run itself, under one end of the label (specs/decisions, "Step badges ride the edge").
  const fits = (x0: number) =>
    lab.badge === undefined || onRun(v, x0) || onRun(v, x0 + lab.w - 2 * STEP.r);
  const out: Candidate[] = [];
  for (const [mode, penalty] of [
    ["above", 0],
    ["below", BELOW_PENALTY],
  ] as const) {
    for (const { x0, d } of slides(c - lab.w / 2, reach)) {
      if (fits(x0)) out.push({ mode, x0, score: d + penalty });
    }
  }
  return out;
}

/**
 * The label slots of a run, best first, from the run alone: centred above it, then slid along it in steps of the
 * grid, then the same below it. A straight vertical edge has a slot on each side.
 */
export function candidates(v: Visit, lab: VisitLabel): Candidate[] {
  if (v.hi - v.lo <= EPS) return straightSlots(v, lab);
  const short = v.hi - v.lo < lab.w;
  // Beside the run's ends, level with it: the slots of a run shorter than its label.
  const out: Candidate[] = [
    { mode: "beside", x0: v.hi + BESIDE_GAP, score: short ? SHORT_RUN_RIGHT : LONG_RUN_RIGHT },
    {
      mode: "beside",
      x0: v.lo - BESIDE_GAP - lab.w,
      score: short ? SHORT_RUN_LEFT : LONG_RUN_LEFT,
    },
  ];
  if (rides(lab)) out.push(...onRunSlots(v, lab));
  out.push(...offRunSlots(v, lab));
  return out.sort((a, b) => a.score - b.score);
}

/** Seats a label in a slot. */
export function seat(lab: VisitLabel, c: Candidate): void {
  lab.mode = c.mode;
  lab.x0 = c.x0;
  if (c.through === undefined) delete lab.through;
  else lab.through = c.through;
}

/** Gives a label one of its forms: its width, height and lines. */
export function setForm(lab: VisitLabel, form: LabelForm): void {
  lab.w = form.w;
  lab.h = form.h;
  lab.lines = form.lines;
  lab.maxWidth = form.maxWidth;
}

/** The span across that a label slot keeps clear: the label and its clearance on each side. */
interface Span {
  x0: number;
  x1: number;
}

/** The span a label in slot c keeps clear. */
function spanOf(lab: VisitLabel, c: Candidate): Span {
  return { x0: c.x0 - ROUTE.labelClear, x1: c.x0 + lab.w + ROUTE.labelClear };
}

/** Whether another edge passes near the badge a label in slot c has beside its text, up or down, at any layer. */
function badgeCrowded(g: SlotGutter, v: Visit, lab: VisitLabel, c: Candidate): boolean {
  if (lab.badge === undefined) return false;
  const badge = badgeBox(v, { ...lab, mode: c.mode, x0: c.x0 }, 0, 0);
  const reach = (x: number) =>
    badge !== undefined && inside(x, badge.x0 - STEP.clear, badge.x1 + STEP.clear);
  return g.visits.some((u) => u !== v && u.stubs.some((st) => reach(st.x)));
}

/**
 * Whether a slot is closed whatever the order: a group side runs through it, the label's own edge crosses it, or,
 * for a badge beside its text, which sits on the edge itself, another edge passes near it, up or down, at any layer
 * (specs/decisions, "Step badges ride the edge").
 */
function closed(g: SlotGutter, v: Visit, lab: VisitLabel, c: Candidate): boolean {
  const { x0, x1 } = spanOf(lab, c);
  if (g.sides.some((x) => inside(x, x0, x1))) return true;
  if (c.mode === "above" || c.mode === "below") {
    const top = c.mode === "above";
    return v.stubs.some((s) => s.x !== c.through && s.top === top && inside(s.x, x0, x1));
  }
  return badgeCrowded(g, v, lab, c);
}

/**
 * How run u, of index k among the runs that need a row, reaches a span: whether an edge of it comes from above, and
 * whether one comes from below. A straight edge that needs no row, with no index, reaches it from both.
 */
function reaches(
  u: Visit,
  k: number | undefined,
  { x0, x1 }: Span,
): { fromTop: boolean; fromBottom: boolean } {
  const both = k === undefined;
  return {
    fromTop: u.stubs.some((s) => (s.top || both) && inside(s.x, x0, x1)),
    fromBottom: u.stubs.some((s) => (!s.top || both) && inside(s.x, x0, x1)),
  };
}

/**
 * The order a slot over `span` fixes for run i: an edge that reaches it from above ends above the label, one that
 * reaches it from below starts below it. An edge through it from top to bottom, or one that needs no row, crosses it.
 */
function orderAt(g: SlotGutter, v: Visit, i: number, span: Span) {
  const pairs: [number, number][] = [];
  for (const u of g.visits) {
    if (u === v) continue;
    const k = g.index.get(u);
    const { fromTop, fromBottom } = reaches(u, k, span);
    if (fromTop || fromBottom) {
      if (k === undefined || (fromTop && fromBottom)) return { crossed: true, pairs };
      pairs.push(fromTop ? [k, i] : [i, k]);
    }
  }
  return { crossed: false, pairs };
}

/**
 * A slot open if no edge crosses it from top to bottom; it then fixes who lies above and below the run. An order the
 * slot fixes against the runs' own preference forces crossings: every pair it adds to the order, directly or through
 * the order fixed so far. The runs' preference leaves this label out: where it lay before says nothing about this slot.
 */
function slotsOf(g: SlotGutter, v: Visit, lab: VisitLabel): Slot[] {
  const i = g.index.get(v) ?? 0;
  const now = g.order.closure([]);
  const forcedBy = new Map<string, number>();
  const forcedOf = (pairs: [number, number][]): number => {
    const key = JSON.stringify(pairs);
    const known = forcedBy.get(key);
    if (known !== undefined) return known;
    let forced = 0;
    g.order.closure(pairs).forEach((set, a) => {
      for (const b of set) {
        const above = g.ranked[a];
        const under = g.ranked[b];
        if (a === b || now[a]?.has(b) || above === undefined || under === undefined) continue;
        forced += Math.max(0, pairCost(above, under, lab) - pairCost(under, above, lab));
      }
    });
    forcedBy.set(key, forced);
    return forced;
  };
  return candidates(v, lab).map((c) => {
    const { crossed, pairs } = closed(g, v, lab, c)
      ? { crossed: true, pairs: [] }
      : orderAt(g, v, i, spanOf(lab, c));
    const forced = crossed || pairs.length === 0 ? 0 : forcedOf(pairs);
    return { c, crossed, pairs, cost: c.score + SLOT_EDGE * pairs.length + SLOT_CROSS * forced };
  });
}

/** The slots of a label that no edge crosses, cheapest first. */
export function openSlots(g: SlotGutter, v: Visit, lab: VisitLabel): Slot[] {
  return slotsOf(g, v, lab)
    .filter((o) => !o.crossed)
    .sort((a, b) => a.cost - b.cost || a.c.score - b.c.score);
}
