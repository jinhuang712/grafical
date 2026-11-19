import { ROUTE } from "../../theme/geometry.ts";
import { portInset } from "../../theme/shapes/index.ts";
import { centreX, type PNode } from "../place.ts";
import { evenly, onGrid, type Wants } from "./arrange.ts";
import { inSpans } from "./gaps.ts";
import { allowedBy, type End, type Mark, type Seat, seatSlots, slotsOf } from "./slots.ts";
import { direct } from "./traits.ts";
import { CLEAR, EPS, GRID, type Plan, type Side, STRAIGHT, TRACK_MIN } from "./types.ts";
import { clamp, cmp, PORT_EDGE, snap, step } from "./util.ts";

// Pass 2b: ports ------------------------------------------------------------

/** The point on the grid nearest x, inside [lo, hi] and outside the spans; x if there is none. */
export function nearestFree(x: number, lo: number, hi: number, spans: [number, number][]): number {
  const start = snap(clamp(x, lo, hi));
  for (let d = 0; d <= hi - lo + GRID; d += GRID) {
    for (const c of d === 0 ? [start] : [start - d, start + d]) {
      if (c >= lo - EPS && c <= hi + EPS && !inSpans(c, spans)) return c;
    }
  }
  return start;
}

/** A self-loop's ends sit this many port pitches either side of its node's centre: wide enough that it reads as a loop. */
const LOOP_PITCHES = 1.5;

/** A port that leans toward the other end leans at most this share of its node's width from the centre. */
const LEAN = 0.25;

/** Where an edge would like the ports at its two ends, and how much each weighs. */
interface Wish {
  ds: number;
  dt: number;
  ws: number;
  wt: number;
  /** Where the run from each end ends: the other end, unless the edge passes gaps. */
  fs?: number;
  ft?: number;
  /** The two nodes' facing sides overlap, so that the edge can run straight down. */
  straight?: true;
}

const portLo = (n: PNode) => n.x + portInset(n.w);
const portHi = (n: PNode) => n.x + n.w - portInset(n.w);
const within = (n: PNode, x: number) => clamp(x, portLo(n), portHi(n));
/** A port that leans toward x, at most a quarter of the node from its centre. */
const toward = (n: PNode, x: number) =>
  snap(centreX(n) + clamp(x - centreX(n), -n.w * LEAN, n.w * LEAN));

/** The ports of an edge that passes gaps: each end toward the corridor, straight into it when it can. */
function corridorWish(pl: Plan): Wish {
  const { u, v } = pl;
  const toGap = pl.gapX[0] ?? pl.ideal[1] ?? centreX(v);
  const fromGap = pl.gapX[pl.gapX.length - 1] ?? pl.ideal[pl.ideal.length - 2] ?? centreX(u);
  const ds = step(toGap, portLo(u), portHi(u));
  const dt = step(fromGap, portLo(v), portHi(v));
  const ws = ds === toGap ? STRAIGHT : 1;
  const wt = dt === fromGap ? STRAIGHT : 1;
  return { ds, dt, ws, wt, fs: toGap, ft: fromGap };
}

/**
 * The ports of an edge between neighbouring layers: one x for both when the sides overlap,
 * clear of a band label on the lower node's top side; else each leans toward the other.
 */
function neighbourLayerWish(pl: Plan, forbidTop: Map<number, [number, number][]>): Wish {
  const { u, v } = pl;
  const lo = Math.max(portLo(u), portLo(v));
  const hi = Math.min(portHi(u), portHi(v));
  if (hi >= lo) {
    const lower = pl.kind === "down" ? v : u;
    const spans = forbidTop.get(lower.layer) ?? [];
    const x = nearestFree((centreX(u) + centreX(v)) / 2, lo, hi, spans);
    return { ds: x, dt: x, ws: STRAIGHT, wt: STRAIGHT, straight: true };
  }
  // A branch of a fan-out ends at its node's centre, and an edge into a
  // fan-in starts at its node's centre; other edges lean toward each other.
  const ds = pl.fanIn !== undefined ? snap(centreX(u)) : toward(u, centreX(v));
  const dt = pl.bundle !== undefined ? snap(centreX(v)) : toward(v, centreX(u));
  return { ds, dt, ws: 1, wt: 1 };
}

/** Where an edge that meets a top or bottom side at both ends would like its ports. */
function wishOf(pl: Plan, forbidTop: Map<number, [number, number][]>): Wish {
  const { u, v } = pl;
  if (u === v) {
    // A self-loop's ends sit wide enough apart that it reads as a loop.
    const c = centreX(u);
    return {
      ds: c - LOOP_PITCHES * ROUTE.portPitch,
      dt: c + LOOP_PITCHES * ROUTE.portPitch,
      ws: 1,
      wt: 1,
    };
  }
  if (pl.kind === "uturn")
    return { ds: within(u, centreX(v)), dt: within(v, centreX(u)), ws: 1, wt: 1 };
  if (pl.gaps.length > 0) return corridorWish(pl);
  return neighbourLayerWish(pl, forbidTop);
}

/** The end of pl at its source or at its target, and where it would like its port. */
function endOf(plan: Plan, at: Omit<End, "plan" | "node" | "side" | "key">): End {
  const node = at.src ? plan.u : plan.v;
  const side = at.src ? plan.srcSide : plan.dstSide;
  return { plan, node, side, ...at, key: "" };
}

/** The end of a side turn's other node, which must meet the turn straight. */
const turnEnd = (plan: Plan, at: { src: boolean; turn: number }) =>
  endOf(plan, { src: at.src, desired: at.turn, far: at.turn, back: false, weight: STRAIGHT });

/**
 * The ends that need a port of an edge to a neighbour, or of a side turn between
 * neighbouring layers, whose left or right side takes its place here at once; undefined
 * for every other edge.
 */
function sideEnds(pl: Plan): End[] | undefined {
  if (pl.kind === "neighbour") {
    const y = pl.side?.offset ?? 0;
    pl.srcPort = y;
    pl.dstPort = y;
    return [];
  }
  if (pl.turnIn !== undefined && direct(pl)) {
    // A side entry arrives at the middle of its side; only its source has a port.
    pl.dstPort = 0;
    return [turnEnd(pl, { src: true, turn: pl.turnIn })];
  }
  if (pl.turn !== undefined && direct(pl)) {
    // A side exit leaves from the middle of its side; only its target has a port.
    pl.srcPort = 0;
    return [turnEnd(pl, { src: false, turn: pl.turn })];
  }
  return undefined;
}

/** The ends of pl that need a port on a top or bottom side. */
function endsOf(pl: Plan, forbidTop: Map<number, [number, number][]>, straight: Set<Plan>): End[] {
  const side = sideEnds(pl);
  if (side !== undefined) return side;
  const w = wishOf(pl, forbidTop);
  if (w.straight === true) straight.add(pl);
  const back = pl.kind === "uturn";
  const ends: End[] = [];
  // An edge that skips layers and turns by a side leaves or arrives at the side's middle.
  if (pl.turn !== undefined) pl.srcPort = 0;
  else ends.push(endOf(pl, { src: true, desired: w.ds, far: w.fs ?? w.dt, back, weight: w.ws }));
  if (pl.turnIn !== undefined) pl.dstPort = 0;
  else ends.push(endOf(pl, { src: false, desired: w.dt, far: w.ft ?? w.ds, back, weight: w.wt }));
  return ends;
}

/** Adds v to the list under k. */
function add<K, V>(map: Map<K, V[]>, k: K, v: V): void {
  const list = map.get(k);
  if (list === undefined) map.set(k, [v]);
  else list.push(v);
}

/**
 * Edges on each gutter boundary that do not come from a port: gap tracks and side turns.
 * above[g] lies on the top boundary of gutter g, below[g] on its bottom one.
 */
interface Marks {
  above: Map<number, Mark[]>;
  below: Map<number, Mark[]>;
}

/** Where the side turns of pl cross the boundaries of their gutters. */
function markTurns(marks: Marks, pl: Plan): void {
  // A side exit's turn crosses the boundary of its gutter on the source's side.
  if (pl.turn !== undefined) {
    if (pl.kind === "down") add(marks.above, pl.u.layer, { x: pl.turn, plan: pl });
    else add(marks.below, pl.u.layer - 1, { x: pl.turn, plan: pl });
  }
  // A side entry's edge crosses the boundary of its gutter on the target's side.
  if (pl.turnIn !== undefined) {
    if (pl.kind === "down") add(marks.below, pl.v.layer - 1, { x: pl.turnIn, plan: pl });
    else add(marks.above, pl.v.layer, { x: pl.turnIn, plan: pl });
  }
}

/** The marks of every gap track and side turn. */
function boundaryMarks(plans: Plan[]): Marks {
  const marks: Marks = { above: new Map(), below: new Map() };
  for (const pl of plans) {
    pl.gaps.forEach((gap, j) => {
      const x = pl.gapX[j];
      if (x === undefined) return;
      add(marks.above, gap.layer, { x, plan: pl });
      add(marks.below, gap.layer - 1, { x, plan: pl });
    });
    markTurns(marks, pl);
  }
  return marks;
}

const setPort: Seat = (pl, end, x) => {
  if (end.src) pl.srcPort = x;
  else pl.dstPort = x;
};

/** What every side's placement reads and adds to. */
interface Sides {
  marks: Marks;
  straight: Set<Plan>;
  forbidTop: Map<number, [number, number][]>;
}

/**
 * An edge that can run straight down meets the port its upper node took: bottom sides
 * are placed first, and theirs can be pushed off the middle by their neighbours.
 */
function meetStraight(e: End, straight: Set<Plan>): End {
  if (e.side !== "top" || !straight.has(e.plan)) return e;
  const n = e.node;
  const x = e.src ? e.plan.dstPort : e.plan.srcPort;
  const inside = x >= n.x + PORT_EDGE && x <= n.x + n.w - PORT_EDGE;
  return inside ? { ...e, desired: x, far: x } : e;
}

/** The ports of one node side, written to its edges and, on a bottom side, onto its gutter's top boundary. */
function placeSide(list: End[], ctx: Sides): void {
  const first = list[0];
  if (first === undefined) return;
  const n = first.node;
  const bottom = first.side === "bottom";
  const side = slotsOf(
    list.map((e) => meetStraight(e, ctx.straight)),
    centreX(n),
  );
  const g = bottom ? n.layer : n.layer - 1;
  const facing = (bottom ? ctx.marks.below.get(g) : ctx.marks.above.get(g)) ?? [];
  const spans = bottom ? [] : (ctx.forbidTop.get(n.layer) ?? []);
  const xs = portPositions(
    { want: side.slots.map((s) => s.desired), weights: side.slots.map((s) => s.weight) },
    n,
    allowedBy(side.slots, facing, spans),
  );
  seatSlots(side, xs, centreX(n), (plan, end, x) => {
    setPort(plan, end, x);
    if (bottom) add(ctx.marks.above, g, { x, plan });
  });
}

/**
 * Places a port for every edge on every top and bottom side it meets. Bottom sides go
 * first, clear of the gap tracks below them; then top sides, clear of everything on the
 * boundary above them.
 */
export function assignPorts(plans: Plan[], forbidTop: Map<number, [number, number][]>): void {
  const sides = new Map<string, End[]>();
  const straight = new Set<Plan>();
  for (const pl of plans) {
    for (const end of endsOf(pl, forbidTop, straight)) {
      add(sides, `${end.node.id}\u0000${end.side}`, end);
    }
  }
  const ctx: Sides = { marks: boundaryMarks(plans), straight, forbidTop };
  const keys = [...sides.keys()].sort(cmp);
  const on = (side: Side) => keys.filter((k) => sides.get(k)?.[0]?.side === side);
  for (const k of [...on("bottom"), ...on("top")]) placeSide(sides.get(k) ?? [], ctx);
}

/** The ways ports may sit on a side, best first: pitch, corner inset, and clearance from the far boundary. */
const PORT_TIERS: { pitch: number; inset: number; clear: number }[] = [
  { pitch: ROUTE.portPitch, inset: ROUTE.portInset, clear: CLEAR },
  { pitch: ROUTE.portPitch, inset: PORT_EDGE, clear: CLEAR },
  { pitch: ROUTE.portMin, inset: PORT_EDGE, clear: CLEAR },
  { pitch: ROUTE.portMin, inset: PORT_EDGE, clear: CLEAR / 2 },
  { pitch: TRACK_MIN, inset: PORT_EDGE, clear: CLEAR / 2 },
  { pitch: GRID, inset: GRID, clear: CLEAR / 2 },
];

/** The widest pitch the ports of one side spread to (specs/decisions, "Edges meet any side"). */
const SPREAD_MAX = 48;

/** The pitch that `count` ports spread to over a side of n. */
export function spreadOf(n: PNode, count: number): number {
  const each = (n.w - 2 * ROUTE.portInset) / Math.max(1, count);
  return Math.min(SPREAD_MAX, Math.floor(each / GRID) * GRID);
}

/** Where a port may sit, given the clearance it keeps from the far boundary. */
type Allowed = (i: number, x: number, radius: number) => boolean;

/** The tiers to try on a side of n with `count` ports: spread evenly first, when that is wider than the port pitch. */
function tiersFor(n: PNode, count: number) {
  const spread = spreadOf(n, count);
  if (count > 1 && spread > ROUTE.portPitch) {
    return [{ pitch: spread, inset: ROUTE.portInset, clear: CLEAR }, ...PORT_TIERS];
  }
  return PORT_TIERS;
}

/**
 * Ports on a side this crowded sit half a grid step off the far boundary's grid, so
 * that no two lines of its gutter share an x.
 */
function crowdedPorts(wants: Wants, n: PNode, allowed: Allowed): number[] {
  const lo = n.x + 2;
  const hi = n.x + n.w - 2;
  const ok = (i: number, x: number) => allowed(i, x, 1);
  return (
    onGrid(wants, { lo, hi, pitch: GRID, offset: 2 }, ok) ??
    onGrid(wants, { lo, hi, pitch: GRID }, ok) ??
    evenly(wants.want.length, lo, hi)
  );
}

/**
 * Ports along one side, in order. They spread evenly over the side first, up to
 * SPREAD_MAX apart, so that its edges never read as one bundle (specs/decisions, "Edges meet any side"); then the
 * preferred pitch and corner inset; when those would bend an edge that could run
 * straight, the ports that do not keep an edge straight may come closer to the
 * corner, and then closer to each other. A port keeps clear of the edges on the
 * far boundary of its gutter.
 */
function portPositions(wants: Wants, n: PNode, allowed: Allowed): number[] {
  const { want, weights } = wants;
  // Arrowheads need the least port pitch: below it, a side is crowded, and only
  // fitting counts.
  let first: number[] | undefined;
  for (const t of tiersFor(n, want.length)) {
    const row = { lo: n.x + t.inset, hi: n.x + n.w - t.inset, pitch: t.pitch };
    const xs = onGrid(wants, row, (i, x) => allowed(i, x, t.clear));
    if (xs === undefined) continue;
    if (t.pitch < ROUTE.portMin) return first ?? xs;
    first ??= xs;
    const bent = xs.some((x, i) => (weights[i] ?? 1) > 1 && x !== want[i]);
    if (!bent) return xs;
  }
  return first ?? crowdedPorts(wants, n, allowed);
}
