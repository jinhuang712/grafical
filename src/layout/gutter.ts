// One gutter channel (specs/decisions, "Our own gap router"): orders the horizontal runs inside a gutter,
// gives each a layer, and places the labels the gutter carries. It sees only the
// visits inside this gutter.
//
// The layers are built so that no two edges and no label touch (specs/decisions, "Defects owned by who can fix them"):
// 1. Two edges that would run on top of each other fix an order: the one that
//    enters from the top ends above the one that enters from the bottom.
// 2. Each label takes the best slot along its run that no edge crosses from top to
//    bottom, and that slot fixes an order too: an edge that reaches it from above
//    ends above the label, one that reaches it from below starts below it. A label
//    with no such slot tries again wrapped onto two or three edges.
// 3. The runs are ordered for few crossings, within the fixed order.
// 4. Each run, in that order, takes the first layer from its earliest one where it
//    and its label touch nothing placed so far. The gutter grows rather than
//    squeezes (specs/decisions, "Layout computed again on every change"): the fixed order guarantees such a layer further down.
// A label with no free slot at all is returned, so that it can move to another
// gutter of its path. When it has none left, no edge moves for it: it takes the slot
// that costs least, and the write is refused (specs/decisions, "A label moves no node and no edge").
//
// The runs of one fan-out or fan-in carry the same `bundle`: their stubs at one x are
// the shared trunk, one line, and never count against each other.
//
// Vertical positions here are in "row px": layer t lies at t * pitch. Assembly turns
// them into absolute y once the gutter's height step is known.

import { ROUTE, STEP } from "../theme/geometry.ts";
import type { LabelForm, Visit, VisitLabel } from "./route/index.ts";

const EPS = 1e-6;
/** Two vertical edges closer than this would read as one. */
const NEAR = 8;
const HARD = 1000;
const LABEL_HIT = 4;
/** Each edge inside a label's slot costs the slot as much as this many px of sliding. */
const SLOT_EDGE = 8;
/** Each crossing a label's slot forces, by the order it fixes, costs this many px of sliding. */
const SLOT_CROSS = 64;
/** An edge on another edge weighs more than an edge through a label: a free layer always avoids it. */
const ON_EDGE = 100;
/** How far a label on a run keeps from the run's corners. */
export const ON_CLEAR = 8;
/** Layers a run may go below every run placed so far, besides the height of two labels. */
const SEARCH = 4;

interface Box {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

function cmp(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function inside(x: number, a: number, b: number): boolean {
  return x > a + EPS && x < b - EPS;
}

/** The box a label takes when its run lies on layer `row`. */
export function labelBox(
  lab: VisitLabel,
  mode: VisitLabel["mode"],
  x0: number,
  row: number,
  pitch: number,
): Box {
  const y = row * pitch;
  const gap = lab.through === undefined ? ROUTE.labelGap : ROUTE.throughGap;
  const y0 = mode === "above" ? y - gap - lab.h : mode === "below" ? y + gap : y - lab.h / 2;
  return { x0, x1: x0 + lab.w, y0, y1: y0 + lab.h };
}

/** Is the badge's end of a slot, from x0 across 2r, over the run? */
function onRun(v: Visit, x0: number): boolean {
  return x0 >= v.lo - EPS && x0 + 2 * STEP.r <= v.hi + EPS;
}

/**
 * The square a step's badge takes when its run lies on layer `row` (specs/decisions, "Step badges ride the edge"): centred on the run under
 * the start of the label's text, or its end where the start is off the run; or on the edge
 * beside a label level with it.
 */
export function badgeBox(v: Visit, lab: VisitLabel, row: number, pitch: number): Box | undefined {
  if (lab.badge === undefined) return undefined;
  const r = STEP.r;
  const y = row * pitch;
  let x = onRun(v, lab.x0) ? lab.x0 + r : lab.x0 + lab.w - r;
  if (lab.mode === "beside") {
    const side = ROUTE.labelGap + 2;
    x = lab.x0 >= v.hi - EPS ? lab.x0 - side : lab.x0 + lab.w + side;
  }
  return { x0: x - r, x1: x + r, y0: y - r, y1: y + r };
}

interface Candidate {
  mode: VisitLabel["mode"];
  x0: number;
  score: number;
  /** The x of the label's own edge that passes through it, on its way to or from the run. */
  through?: number;
}

/** Does this label sit on its edge? A step's badge rides the edge, so its label keeps beside it. */
function rides(lab: VisitLabel): boolean {
  return lab.badge === undefined && lab.beside !== true;
}

/**
 * The label slots of a run, best first, from the run alone: centred above it, then
 * slid along it in 4 px steps, then the same below it. A straight vertical edge
 * has a slot on each side.
 */
function candidates(v: Visit, lab: VisitLabel): Candidate[] {
  const side = ROUTE.labelGap + 2;
  if (v.hi - v.lo <= EPS) {
    // On the edge, centred on it: the label's patch breaks the edge, as a flow chart's
    // labels do. A step's badge rides the edge, so a badge keeps its label beside.
    const on: Candidate[] = rides(lab) ? [{ mode: "on", x0: v.lo - lab.w / 2, score: -1 }] : [];
    return [
      ...on,
      { mode: "beside", x0: v.lo + side, score: 0 },
      { mode: "beside", x0: v.lo - side - lab.w, score: 1 },
    ];
  }
  const len = v.hi - v.lo;
  const c = (v.lo + v.hi) / 2;
  // Beside the run's ends, level with it: the slots of a run shorter than its label.
  const out: Candidate[] = [
    { mode: "beside", x0: v.hi + side, score: len < lab.w ? -2 : 1000 },
    { mode: "beside", x0: v.lo - side - lab.w, score: len < lab.w ? -1 : 1001 },
  ];
  // On the run, clear of its corners, so that the edge reads through the label
  // (specs/decisions, "An edge's label sits on its edge"). A run too short for the label
  // carries it on the edge where it comes in or goes out, the edge passing through it.
  if (rides(lab)) {
    const room = (len - lab.w) / 2 - ON_CLEAR;
    for (let d = 0; d <= room + EPS; d += 4) {
      for (const x0 of d > 0 ? [c - lab.w / 2 + d, c - lab.w / 2 - d] : [c - lab.w / 2]) {
        out.push({ mode: "on", x0, score: d - 1 });
      }
    }
    if (room < -EPS) {
      v.stubs.forEach((s, i) => {
        const mode = s.top ? "above" : "below";
        out.push({ mode, x0: s.x - lab.w / 2, score: i - 4, through: s.x });
      });
    }
  }
  const touch = Math.min(16, len);
  const reach = Math.max(0, (len + lab.w) / 2 - touch);
  // A step's badge sits on the run itself, under one end of the label (specs/decisions, "Step badges ride the edge").
  const fits = (x0: number) =>
    lab.badge === undefined || onRun(v, x0) || onRun(v, x0 + lab.w - 2 * STEP.r);
  for (const [mode, penalty] of [
    ["above", 0],
    ["below", 24],
  ] as const) {
    for (let d = 0; d <= reach + EPS; d += 4) {
      for (const x0 of d > 0 ? [c - lab.w / 2 + d, c - lab.w / 2 - d] : [c - lab.w / 2]) {
        if (fits(x0)) out.push({ mode, x0, score: d + penalty });
      }
    }
  }
  return out.sort((a, b) => a.score - b.score);
}

/** A label slot, whether an edge crosses it, and the order it fixes: [above, below] pairs. */
interface Slot {
  c: Candidate;
  crossed: boolean;
  pairs: [number, number][];
  cost: number;
}

function seat(lab: VisitLabel, c: Candidate): void {
  lab.mode = c.mode;
  lab.x0 = c.x0;
  if (c.through === undefined) delete lab.through;
  else lab.through = c.through;
}

function setForm(lab: VisitLabel, form: LabelForm): void {
  lab.w = form.w;
  lab.h = form.h;
  lab.lines = form.lines;
  lab.maxWidth = form.maxWidth;
}

/** Vertical extent of a stub in layer px: a top stub runs from the gutter's top to its layer. */
function spanAt(top: boolean, row: number, pitch: number): [number, number] {
  if (row < 0) return [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY];
  const y = row * pitch;
  return top ? [Number.NEGATIVE_INFINITY, y] : [y, Number.POSITIVE_INFINITY];
}

/** Exact conflicts between edges and labels in one gutter. */
function geometry(pitch: number) {
  const clr = ROUTE.labelClear;
  const sep = ROUTE.runSeparation;
  const space = ROUTE.labelSpace;
  const boxOf = (u: Visit, row: number): Box | undefined => {
    const lab = u.label;
    if (lab === undefined || row < 0) return undefined;
    return labelBox(lab, lab.mode, lab.x0, row, pitch);
  };
  const badgeOf = (u: Visit, row: number): Box | undefined =>
    u.label === undefined || row < 0 ? undefined : badgeBox(u, u.label, row, pitch);
  /** Edges of u, on layer ru, that touch the node. */
  const hits = (b: Box, u: Visit, ru: number, clr = ROUTE.labelClear): number => {
    let c = 0;
    for (const s of u.stubs) {
      if (!inside(s.x, b.x0 - clr, b.x1 + clr)) continue;
      const [y0, y1] = spanAt(s.top, ru, pitch);
      if (y0 < b.y1 + clr && b.y0 - clr < y1) c++;
    }
    if (ru >= 0 && u.hi - u.lo > EPS) {
      const y = ru * pitch;
      if (y > b.y0 - clr && y < b.y1 + clr && u.lo < b.x1 + clr && b.x0 - clr < u.hi) c++;
    }
    return c;
  };
  const clash = (p: Box, q: Box) =>
    p.x0 < q.x1 + space && q.x0 < p.x1 + space && p.y0 < q.y1 + clr && q.y0 < p.y1 + clr;
  const near = (p: Box, q: Box, d: number) =>
    p.x0 < q.x1 + d && q.x0 < p.x1 + d && p.y0 < q.y1 + d && q.y0 < p.y1 + d;
  /** Conflicts between v on layer rv with label node bv, and u on layer ru with node bu. */
  const pair = (
    v: Visit,
    rv: number,
    bv: Box | undefined,
    u: Visit,
    ru: number,
    bu: Box | undefined,
  ): number => {
    let c = 0;
    if (rv >= 0 && rv === ru && v.hi - v.lo > EPS && u.hi - u.lo > EPS) {
      if (v.lo - sep < u.hi && u.lo < v.hi + sep) c += ON_EDGE;
    }
    const oneBus = v.bundle !== undefined && v.bundle === u.bundle;
    for (const s of v.stubs) {
      for (const t of u.stubs) {
        const d = Math.abs(s.x - t.x);
        if (d >= NEAR) continue;
        // The runs of one fan-out or fan-in share their trunk's stub: one line.
        if (oneBus && d < 0.5) continue;
        // Edges that enter from one boundary, or that need no layer, are kept apart
        // across by the ports and tracks; only a true overlap counts between them.
        const opposite = s.top !== t.top && rv >= 0 && ru >= 0;
        if (!opposite && d >= 0.5) continue;
        const [p0, p1] = spanAt(s.top, rv, pitch);
        const [q0, q1] = spanAt(t.top, ru, pitch);
        if (Math.min(p1, q1) - Math.max(p0, q0) > EPS) c += ON_EDGE;
      }
    }
    if (bu !== undefined) c += hits(bu, v, rv);
    if (bv !== undefined) {
      c += hits(bv, u, ru);
      if (bu !== undefined && clash(bv, bu)) c++;
    }
    // A step's badge reaches across its run, past its label's node, and keeps clear of the
    // other's edges, label and badge there (specs/decisions, "Step badges ride the edge").
    const gv = badgeOf(v, rv);
    const gu = badgeOf(u, ru);
    if (gu !== undefined) {
      c += hits(gu, v, rv, STEP.clear);
      if (bv !== undefined && near(gu, bv, STEP.clear)) c++;
    }
    if (gv !== undefined) {
      c += hits(gv, u, ru, STEP.clear);
      if (bu !== undefined && near(gv, bu, STEP.clear)) c++;
      if (gu !== undefined && near(gv, gu, STEP.clear)) c++;
    }
    return c;
  };
  /**
   * A label or its badge that leaves the gutter's top, a badge on its arrowhead there,
   * or a label that crosses its own edge.
   */
  const own = (v: Visit, rv: number, bv: Box): number => {
    const g = badgeOf(v, rv);
    const head = v.label?.badge?.top ?? 0;
    const top = Math.min(
      bv.y0,
      g === undefined ? bv.y0 : g.y0 - (head > 0 ? head + STEP.arrowClear : 0),
    );
    // An edge through the label leaves room for the arrowhead it may have there.
    const margin = v.label?.through === undefined ? 2 : ROUTE.onArrow;
    let c = top < -pitch + margin - EPS ? 1 : 0;
    for (const s of v.stubs) {
      // A label on its edge lies across the edge's own stubs on purpose.
      if (v.label?.mode === "on" || s.x === v.label?.through) continue;
      if (!inside(s.x, bv.x0 - clr, bv.x1 + clr)) continue;
      const [y0, y1] = spanAt(s.top, rv, pitch);
      if (y0 < bv.y1 + clr && bv.y0 - clr < y1) c++;
    }
    return c;
  };
  return { boxOf, pair, own };
}

export interface GutterResult {
  /** Layers the gutter needs, labels included. */
  rows: number;
  /** Edges whose label found no clear slot here, on any number of edges. */
  stranded: string[];
}

/**
 * Orders the runs, gives each a layer and places every label. `sides` holds the x of each
 * group side that runs through the gutter: like an edge, no label lies across one.
 */
export function routeGutter(
  visits: Visit[],
  pitch: number,
  sides: readonly number[] = [],
): GutterResult {
  const clr = ROUTE.labelClear;
  for (const v of visits) v.row = -1;
  const ranked = visits
    .filter((v) => v.hi - v.lo > EPS || v.label !== undefined)
    .sort((a, b) => cmp(a.id, b.id));
  // Straight edges without a label need no layer: they cross the whole gutter.
  const fixed = visits.filter((v) => !ranked.includes(v));
  const n = ranked.length;
  if (n === 0) return { rows: 0, stranded: [] };
  const index = new Map(ranked.map((v, i) => [v, i]));

  // The fixed order: below[i] holds the runs that must lie below run i.
  const below: Set<number>[] = ranked.map(() => new Set<number>());
  const reaches = (from: number, to: number): boolean => {
    const seen = new Set<number>([from]);
    const stack = [from];
    while (stack.length > 0) {
      const k = stack.pop() as number;
      if (k === to) return true;
      for (const j of below[k] ?? []) {
        if (!seen.has(j)) {
          seen.add(j);
          stack.push(j);
        }
      }
    }
    return false;
  };
  /** Adds every pair (above, below), or none if that would close a cycle. */
  const fix = (pairs: [number, number][]): boolean => {
    const added: [number, number][] = [];
    for (const [a, b] of pairs) {
      if (a === b || below[a]?.has(b)) continue;
      if (reaches(b, a)) {
        for (const [x, y] of added) below[x]?.delete(y);
        return false;
      }
      below[a]?.add(b);
      added.push([a, b]);
    }
    return true;
  };
  /** For each run, every run the fixed order puts below it, with `extra` added, directly or through others. */
  const closure = (extra: readonly [number, number][]): Set<number>[] => {
    const next = below.map((set) => [...set]);
    for (const [a, b] of extra) next[a]?.push(b);
    return next.map((_, from) => {
      const seen = new Set<number>();
      const stack = [from];
      while (stack.length > 0) {
        const k = stack.pop() as number;
        for (const j of next[k] ?? []) {
          if (!seen.has(j)) {
            seen.add(j);
            stack.push(j);
          }
        }
      }
      return seen;
    });
  };

  // An edge entering from the top that meets one entering from the bottom at the
  // same x must end above it. Edges that meet exactly come first, then near ones,
  // so that a cycle of near ones never stops two exact ones from being ordered.
  for (const reach of [0.5, 4, NEAR]) {
    ranked.forEach((a, i) => {
      ranked.forEach((b, j) => {
        if (i === j) return;
        const meet = a.stubs.some(
          (s) => s.top && b.stubs.some((t) => !t.top && Math.abs(s.x - t.x) < reach),
        );
        if (meet) fix([[i, j]]);
      });
    });
  }

  // Label slots. A slot is open if no edge crosses it from top to bottom; it then
  // fixes who lies above and below the run. The labels with the fewest open slots
  // choose first, each its best open slot whose order fits the order fixed so far.
  // A label with none tries again wrapped onto more edges, which is narrower.
  const slotsOf = (v: Visit, lab: VisitLabel): Slot[] => {
    const i = index.get(v) ?? 0;
    const now = closure([]);
    const forcedBy = new Map<string, number>();
    // An order the slot fixes against the runs' own preference forces crossings:
    // every pair it adds to the order, directly or through the order fixed so far.
    // The runs' preference leaves this label out: where it lay before says nothing
    // about this slot.
    const forcedOf = (pairs: [number, number][]): number => {
      const key = JSON.stringify(pairs);
      const known = forcedBy.get(key);
      if (known !== undefined) return known;
      let forced = 0;
      closure(pairs).forEach((set, a) => {
        for (const b of set) {
          const above = ranked[a];
          const under = ranked[b];
          if (a === b || now[a]?.has(b) || above === undefined || under === undefined) continue;
          forced += Math.max(0, pairCost(above, under, lab) - pairCost(under, above, lab));
        }
      });
      forcedBy.set(key, forced);
      return forced;
    };
    return candidates(v, lab).map((c) => {
      const x0 = c.x0 - clr;
      const x1 = c.x0 + lab.w + clr;
      const pairs: [number, number][] = [];
      let crossed = sides.some((x) => inside(x, x0, x1));
      if (c.mode === "above" || c.mode === "below") {
        for (const s of v.stubs) {
          if (s.x !== c.through && s.top === (c.mode === "above") && inside(s.x, x0, x1)) {
            crossed = true;
          }
        }
      } else if (lab.badge !== undefined) {
        // A badge beside its text sits on the edge itself, where another edge near it, up
        // or down, may pass it at any layer (specs/decisions, "Step badges ride the edge").
        const keep = { ...lab, mode: c.mode, x0: c.x0 };
        const g = badgeBox(v, keep, 0, 0);
        const reach = (x: number) =>
          g !== undefined && inside(x, g.x0 - STEP.clear, g.x1 + STEP.clear);
        if (visits.some((u) => u !== v && u.stubs.some((st) => reach(st.x)))) crossed = true;
      }
      for (const u of visits) {
        if (u === v || crossed) continue;
        const k = index.get(u);
        const t = u.stubs.some((s) => (s.top || k === undefined) && inside(s.x, x0, x1));
        const b = u.stubs.some((s) => (!s.top || k === undefined) && inside(s.x, x0, x1));
        if ((t && b) || (k === undefined && (t || b))) crossed = true;
        else if (k !== undefined && t) pairs.push([k, i]);
        else if (k !== undefined && b) pairs.push([i, k]);
      }
      const forced = crossed || pairs.length === 0 ? 0 : forcedOf(pairs);
      return { c, crossed, pairs, cost: c.score + SLOT_EDGE * pairs.length + SLOT_CROSS * forced };
    });
  };
  const openSlots = (v: Visit, lab: VisitLabel) =>
    slotsOf(v, lab)
      .filter((o) => !o.crossed)
      .sort((a, b) => a.cost - b.cost || a.c.score - b.c.score);
  const labelled = ranked
    .filter((v) => v.label !== undefined)
    .map((v) => ({ v, open: v.label === undefined ? 0 : openSlots(v, v.label).length }))
    .sort((a, b) => a.open - b.open || cmp(a.v.id, b.v.id));
  const stranded = new Set<Visit>();
  for (const { v } of labelled) {
    const lab = v.label;
    if (lab === undefined) continue;
    const one: LabelForm = { w: lab.w, h: lab.h, lines: 1, maxWidth: lab.maxWidth };
    let chosen: Candidate | undefined;
    for (const form of [one, ...(lab.narrower?.() ?? [])]) {
      setForm(lab, form);
      chosen = openSlots(v, lab).find((o) => fix(o.pairs))?.c;
      if (chosen !== undefined) break;
    }
    if (chosen === undefined) {
      setForm(lab, one);
      stranded.add(v);
      chosen = candidates(v, lab)[0];
    }
    if (chosen !== undefined) seat(lab, chosen);
  }

  // An order with few crossings, within the fixed order.
  const cost: number[][] = ranked.map((a) => ranked.map((b) => (a === b ? 0 : pairCost(a, b))));
  const preferred = orderRuns(cost);
  const rank = new Map(preferred.map((k, p) => [k, p]));
  const incoming = ranked.map(() => 0);
  for (const set of below) for (const j of set) incoming[j] = (incoming[j] ?? 0) + 1;
  const order: number[] = [];
  const ready = new Set<number>();
  incoming.forEach((c, k) => {
    if (c === 0) ready.add(k);
  });
  while (ready.size > 0) {
    let next = -1;
    for (const k of ready) if (next < 0 || (rank.get(k) ?? 0) < (rank.get(next) ?? 0)) next = k;
    ready.delete(next);
    order.push(next);
    for (const j of below[next] ?? []) {
      incoming[j] = (incoming[j] ?? 0) - 1;
      if (incoming[j] === 0) ready.add(j);
    }
  }

  // Layers, in that order: the first clear one from the earliest allowed. Below the
  // deepest run and two of the tallest labels, every layer is clear.
  const geo = geometry(pitch);
  const placed: Visit[] = [...fixed];
  let deepest = -1;
  const tallest = Math.max(0, ...ranked.map((v) => v.label?.h ?? 0));
  const search = SEARCH + 2 * Math.ceil((tallest + ROUTE.labelGap + clr) / pitch);
  order.forEach((i, pos) => {
    const v = ranked[i];
    if (v === undefined) return;
    // A self-loop runs two layers deeper, so that its arrowhead has room to turn back: layers
    // count from the layer's bottom, which a node reaches since every node takes its layer's
    // height (specs/decisions, "Fan-outs of three bundle").
    let t0 = v.members.some((m) => m.plan.u === m.plan.v) ? 2 : 0;
    for (const k of order.slice(0, pos)) {
      const u = ranked[k];
      if (u === undefined) continue;
      const forced = below[k]?.has(i) === true;
      if (forced || (cost[k]?.[i] ?? 0) !== (cost[i]?.[k] ?? 0)) t0 = Math.max(t0, u.row + 1);
    }
    const lab = v.label;
    const slots: (Candidate | undefined)[] =
      lab !== undefined && stranded.has(v)
        ? candidates(v, lab)
        : [lab === undefined ? undefined : { ...lab, score: 0 }];
    let best: { t: number; c: number; slot: Candidate | undefined } | undefined;
    for (let t = t0; t <= Math.max(t0, deepest) + search; t++) {
      for (const slot of slots) {
        if (lab !== undefined && slot !== undefined) seat(lab, slot);
        const bv = geo.boxOf(v, t);
        let c = bv === undefined ? 0 : geo.own(v, t, bv);
        for (const u of placed) {
          if (best !== undefined && c >= best.c) break;
          c += geo.pair(v, t, bv, u, u.row, geo.boxOf(u, u.row));
        }
        if (best === undefined || c < best.c) best = { t, c, slot };
        if (c === 0) break;
      }
      if (best?.c === 0) break;
    }
    if (best === undefined) return;
    if (lab !== undefined && best.slot !== undefined) seat(lab, best.slot);
    v.row = best.t;
    deepest = Math.max(deepest, best.t);
    placed.push(v);
  });

  let rows = 0;
  for (const v of ranked) {
    rows = Math.max(rows, v.row + 1);
    const lab = v.label;
    if (lab === undefined || v.row < 0) continue;
    const box = labelBox(lab, lab.mode, lab.x0, v.row, pitch);
    // A badge keeps clear of an arrowhead at the gutter's bottom, too.
    const head = lab.badge?.bottom ?? 0;
    const g = badgeBox(v, lab, v.row, pitch);
    const bottom = Math.max(
      box.y1,
      g === undefined ? box.y1 : g.y1 + (head > 0 ? head + STEP.arrowClear - 2 : 0),
    );
    rows = Math.max(rows, Math.ceil((bottom + 2) / pitch - EPS));
  }
  const strandedIds = [...stranded].flatMap((v) => (v.label === undefined ? [] : [v.label.edgeId]));
  return { rows, stranded: strandedIds };
}

/** Crossings and other harm when run a lies above run b, leaving out the label `without`. */
function pairCost(a: Visit, b: Visit, without?: VisitLabel): number {
  let c = 0;
  for (const s of b.stubs) if (s.top && inside(s.x, a.lo, a.hi)) c += 1;
  for (const s of a.stubs) if (!s.top && inside(s.x, b.lo, b.hi)) c += 1;
  for (const s of a.stubs) {
    if (s.top) continue;
    for (const t of b.stubs) if (t.top && Math.abs(s.x - t.x) < NEAR) c += HARD;
  }
  const clr = ROUTE.labelClear;
  if (a.label !== undefined && a.label !== without) {
    const x0 = a.label.x0 - clr;
    const x1 = a.label.x0 + a.label.w + clr;
    for (const s of b.stubs) if (s.top && inside(s.x, x0, x1)) c += LABEL_HIT;
  }
  if (b.label !== undefined && b.label !== without) {
    const x0 = b.label.x0 - clr;
    const x1 = b.label.x0 + b.label.w + clr;
    for (const s of a.stubs) if (!s.top && inside(s.x, x0, x1)) c += LABEL_HIT;
  }
  return c;
}

/**
 * A top-to-bottom order of runs with few crossings: start from how many runs each
 * would rather lie above, then move single runs while that lowers the total.
 */
function orderRuns(cost: number[][]): number[] {
  const n = cost.length;
  const c = (i: number, k: number) => cost[i]?.[k] ?? 0;
  const scores = Array.from({ length: n }, (_, i) => {
    let s = 0;
    for (let k = 0; k < n; k++) if (k !== i) s += Math.sign(c(k, i) - c(i, k));
    return s;
  });
  const order = Array.from({ length: n }, (_, i) => i).sort(
    (a, b) => (scores[b] ?? 0) - (scores[a] ?? 0) || a - b,
  );
  for (let pass = 0; pass < 20; pass++) {
    let improved = false;
    for (let p = 0; p < n; p++) {
      const e = order[p];
      if (e === undefined) continue;
      const rest = order.filter((_, i) => i !== p);
      let f = 0;
      for (const x of rest) f += c(e, x);
      let best = f;
      let bestQ = 0;
      let current = Number.NaN;
      for (let q = 0; q <= rest.length; q++) {
        if (q === p) current = f;
        if (f < best) {
          best = f;
          bestQ = q;
        }
        const x = rest[q];
        if (x !== undefined) f += c(x, e) - c(e, x);
      }
      if (best < current) {
        rest.splice(bestQ, 0, e);
        order.splice(0, n, ...rest);
        improved = true;
      }
    }
    if (!improved) break;
  }
  return order;
}
