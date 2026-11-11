import { ROUTE } from "../../theme/geometry.ts";
import { portInset } from "../../theme/shapes/index.ts";
import { centreX, type PNode } from "../place.ts";
import { inSpans } from "./gaps.ts";
import { direct } from "./plan.ts";
import { type Bundle, CLEAR, EPS, type Plan, type Side, STRAIGHT, TRACK_MIN } from "./types.ts";
import { clamp, cmp, snap, step } from "./util.ts";

// Pass 2b: ports ------------------------------------------------------------

interface End {
  plan: Plan;
  src: boolean;
  node: PNode;
  side: Side;
  /** Where the port would like to be: toward the edge's next waypoint. */
  desired: number;
  /** Where the edge's run in this gutter ends: at the other port, a gap track or a turn. */
  far: number;
  /** The run ends on the boundary this port is on: a u-turn or a self-loop. */
  back: boolean;
  /** How much moving this port would cost: a port that keeps an edge straight weighs more. */
  weight: number;
  key: string;
}

/**
 * Where an end's run ends, as a place on a walk round the edge of its gutter that
 * starts at the node's left corner: out along the node's own boundary to the left,
 * across the far boundary from left to right, and back along the node's boundary
 * from the right. Ports in this order, left to right, give runs that need not
 * cross (specs/decisions, "Edges meet any side").
 */
function around(e: End): [number, number] {
  const n = e.node;
  if (!e.back) return [1, e.far];
  if (e.far < n.x) return [0, -e.far];
  if (e.far > n.x + n.w) return [2, -e.far];
  // A self-loop's two ends sit side by side.
  return [1, centreX(n)];
}

/** An edge on a gutter boundary that a port on the far boundary keeps clear of. */
interface Mark {
  x: number;
  plan: Plan;
}

/** The point on the 4 px grid nearest x, inside [lo, hi] and outside the spans; x if there is none. */
export function nearestFree(x: number, lo: number, hi: number, spans: [number, number][]): number {
  const start = snap(clamp(x, lo, hi));
  for (let d = 0; d <= hi - lo + 4; d += 4) {
    for (const c of d === 0 ? [start] : [start - d, start + d]) {
      if (c >= lo - EPS && c <= hi + EPS && !inSpans(c, spans)) return c;
    }
  }
  return start;
}

export function assignPorts(plans: Plan[], forbidTop: Map<number, [number, number][]>): void {
  const sides = new Map<string, End[]>();
  const push = (end: End) => {
    const k = `${end.node.id}\u0000${end.side}`;
    const list = sides.get(k);
    if (list === undefined) sides.set(k, [end]);
    else list.push(end);
  };
  const within = (n: PNode, x: number) =>
    clamp(x, n.x + portInset(n.w), n.x + n.w - portInset(n.w));
  /** A port that leans toward x, at most a quarter of the node from its centre. */
  const toward = (n: PNode, x: number) =>
    snap(centreX(n) + clamp(x - centreX(n), -n.w / 4, n.w / 4));
  /** Edges between nodes whose facing sides overlap, which can run straight down. */
  const straight = new Set<Plan>();
  for (const pl of plans) {
    const { u, v } = pl;
    if (pl.kind === "neighbour") {
      const y = pl.side?.offset ?? 0;
      pl.srcPort = y;
      pl.dstPort = y;
      continue;
    }
    if (pl.turnIn !== undefined && direct(pl)) {
      // A side entry arrives at the middle of its side; only its source has a port.
      pl.dstPort = 0;
      push({
        plan: pl,
        src: true,
        node: u,
        side: pl.srcSide,
        desired: pl.turnIn,
        far: pl.turnIn,
        back: false,
        weight: STRAIGHT,
        key: "",
      });
      continue;
    }
    if (pl.turn !== undefined && direct(pl)) {
      // A side exit leaves from the middle of its side; only its target has a port.
      pl.srcPort = 0;
      push({
        plan: pl,
        src: false,
        node: v,
        side: pl.dstSide,
        desired: pl.turn,
        far: pl.turn,
        back: false,
        weight: STRAIGHT,
        key: "",
      });
      continue;
    }
    let ds: number;
    let dt: number;
    let ws = 1;
    let wt = 1;
    // Where the run from each end ends: the other end, unless the edge passes gaps.
    let fs: number | undefined;
    let ft: number | undefined;
    if (u === v) {
      // A self-loop's ends sit wide enough apart that it reads as a loop.
      const c = centreX(u);
      ds = c - 1.5 * ROUTE.portPitch;
      dt = c + 1.5 * ROUTE.portPitch;
    } else if (pl.kind === "uturn") {
      ds = within(u, centreX(v));
      dt = within(v, centreX(u));
    } else if (pl.gaps.length > 0) {
      const toGap = pl.gapX[0] ?? pl.ideal[1] ?? centreX(v);
      const fromGap = pl.gapX[pl.gapX.length - 1] ?? pl.ideal[pl.ideal.length - 2] ?? centreX(u);
      ds = step(toGap, u.x + portInset(u.w), u.x + u.w - portInset(u.w));
      dt = step(fromGap, v.x + portInset(v.w), v.x + v.w - portInset(v.w));
      if (ds === toGap) ws = STRAIGHT;
      if (dt === fromGap) wt = STRAIGHT;
      fs = toGap;
      ft = fromGap;
    } else {
      const lo = Math.max(u.x + portInset(u.w), v.x + portInset(v.w));
      const hi = Math.min(u.x + u.w - portInset(u.w), v.x + v.w - portInset(v.w));
      if (hi >= lo) {
        // Straight, and clear of a band label on the lower node's top side.
        const lower = pl.kind === "down" ? v : u;
        const spans = forbidTop.get(lower.layer) ?? [];
        ds = nearestFree((centreX(u) + centreX(v)) / 2, lo, hi, spans);
        dt = ds;
        straight.add(pl);
        ws = STRAIGHT;
        wt = STRAIGHT;
      } else {
        // A branch of a fan-out ends at its node's centre, and an edge into a
        // fan-in starts at its node's centre; other edges lean toward each other.
        ds = pl.fanIn !== undefined ? snap(centreX(u)) : toward(u, centreX(v));
        dt = pl.bundle !== undefined ? snap(centreX(v)) : toward(v, centreX(u));
      }
    }
    const back = pl.kind === "uturn";
    // An edge that skips layers and turns by a side leaves or arrives at the side's middle.
    if (pl.turn !== undefined) pl.srcPort = 0;
    else {
      push({
        plan: pl,
        src: true,
        node: u,
        side: pl.srcSide,
        desired: ds,
        far: fs ?? dt,
        back,
        weight: ws,
        key: "",
      });
    }
    if (pl.turnIn !== undefined) pl.dstPort = 0;
    else {
      push({
        plan: pl,
        src: false,
        node: v,
        side: pl.dstSide,
        desired: dt,
        far: ft ?? ds,
        back,
        weight: wt,
        key: "",
      });
    }
  }

  // Edges on each gutter boundary that do not come from a port: gap tracks.
  // above[g] lies on the top boundary of gutter g, below[g] on its bottom one.
  const above = new Map<number, Mark[]>();
  const below = new Map<number, Mark[]>();
  const mark = (map: Map<number, Mark[]>, g: number, m: Mark) => {
    const list = map.get(g);
    if (list === undefined) map.set(g, [m]);
    else list.push(m);
  };
  for (const pl of plans) {
    pl.gaps.forEach((gap, j) => {
      const x = pl.gapX[j];
      if (x === undefined) return;
      mark(above, gap.layer, { x, plan: pl });
      mark(below, gap.layer - 1, { x, plan: pl });
    });
    // A side exit's turn crosses the boundary of its gutter on the source's side.
    if (pl.turn !== undefined) {
      if (pl.kind === "down") mark(above, pl.u.layer, { x: pl.turn, plan: pl });
      else mark(below, pl.u.layer - 1, { x: pl.turn, plan: pl });
    }
    // A side entry's edge crosses the boundary of its gutter on the target's side.
    if (pl.turnIn !== undefined) {
      if (pl.kind === "down") mark(below, pl.v.layer - 1, { x: pl.turnIn, plan: pl });
      else mark(above, pl.v.layer, { x: pl.turnIn, plan: pl });
    }
  }

  // Bottom sides first, clear of the gap tracks below them; then top sides, clear
  // of everything on the boundary above them.
  const keys = [...sides.keys()].sort(cmp);
  const order = [
    ...keys.filter((k) => sides.get(k)?.[0]?.side === "bottom"),
    ...keys.filter((k) => sides.get(k)?.[0]?.side === "top"),
  ];
  for (const k of order) {
    const first = sides.get(k)?.[0];
    if (first === undefined) continue;
    const n = first.node;
    // An edge that can run straight down meets the port its upper node took: bottom sides
    // are placed first, and theirs can be pushed off the middle by their neighbours.
    const lo = n.x + ROUTE.portMin / 2 + 2;
    const hi = n.x + n.w - ROUTE.portMin / 2 - 2;
    const ends = (sides.get(k) ?? []).map((e) => {
      if (e.side !== "top" || !straight.has(e.plan)) return e;
      const x = e.src ? e.plan.dstPort : e.plan.srcPort;
      return x >= lo && x <= hi ? { ...e, desired: x, far: x } : e;
    });
    // A fan-out leaves through one port and a fan-in arrives through one, each
    // placed like a single end.
    const slots: End[] = [];
    const bundles = new Map<string, { bundle: Bundle; ends: End[]; src: boolean }>();
    for (const end of ends) {
      const bundle = end.src ? end.plan.bundle : end.plan.fanIn;
      if (bundle === undefined) {
        slots.push({ ...end, key: end.plan.edge.id });
        continue;
      }
      const entry = bundles.get(bundle.id);
      if (entry === undefined) bundles.set(bundle.id, { bundle, ends: [end], src: end.src });
      else entry.ends.push(end);
    }
    for (const id of [...bundles.keys()].sort(cmp)) {
      const entry = bundles.get(id);
      if (entry === undefined || entry.ends[0] === undefined) continue;
      // A member that can run straight keeps its edge straight: the trunk is
      // that edge, and the others branch off it. Otherwise the port sits at the
      // members' median.
      const straight = entry.ends
        .filter((e) => e.weight > 1)
        .sort((a, b) => Math.abs(a.desired - centreX(n)) - Math.abs(b.desired - centreX(n)))[0];
      slots.push({
        ...(straight ?? entry.ends[0]),
        desired:
          straight?.desired ?? median(entry.ends.map((e) => e.desired).sort((a, b) => a - b)),
        far: median(entry.ends.map((e) => e.far).sort((a, b) => a - b)),
        back: entry.ends.every((e) => e.back),
        weight: straight === undefined ? 1 : STRAIGHT,
        key: `\u0001${id}`,
      });
    }
    // In the order of where each run ends, so that runs from one side need not cross.
    slots.sort((a, b) => {
      const [ga, ka] = around(a);
      const [gb, kb] = around(b);
      return ga - gb || ka - kb || cmp(a.key, b.key) || Number(b.src) - Number(a.src);
    });

    const g = first.side === "bottom" ? n.layer : n.layer - 1;
    const facing = (first.side === "bottom" ? below.get(g) : above.get(g)) ?? [];
    const spans = first.side === "top" ? (forbidTop.get(n.layer) ?? []) : [];
    const sameBundle = (a: Plan, b: Plan) =>
      (a.bundle !== undefined && b.bundle?.id === a.bundle.id) ||
      (a.fanIn !== undefined && b.fanIn?.id === a.fanIn.id);
    const allowed = (i: number, x: number, radius: number) => {
      const s = slots[i];
      if (s === undefined) return true;
      if (inSpans(x, spans)) return false;
      const own = s.plan;
      for (const f of facing) {
        if (Math.abs(f.x - x) >= radius) continue;
        if (f.plan === own || sameBundle(own, f.plan)) continue;
        return false;
      }
      return true;
    };
    const xs = portPositions(
      slots.map((s) => s.desired),
      slots.map((s) => s.weight),
      n,
      allowed,
    );
    slots.forEach((s, i) => {
      const x = xs[i] ?? centreX(n);
      if (s.key.startsWith("\u0001")) {
        const entry = bundles.get(s.key.slice(1));
        if (entry === undefined) return;
        entry.bundle.port = x;
        for (const pl of entry.bundle.members) {
          if (entry.src) pl.srcPort = x;
          else pl.dstPort = x;
          if (first.side === "bottom") mark(above, g, { x, plan: pl });
        }
        return;
      }
      if (s.src) s.plan.srcPort = x;
      else s.plan.dstPort = x;
      if (first.side === "bottom") mark(above, g, { x, plan: s.plan });
    });
  }
}

function median(xs: number[]): number {
  const n = xs.length;
  if (n === 0) return 0;
  const a = xs[Math.floor((n - 1) / 2)] ?? 0;
  const b = xs[Math.floor(n / 2)] ?? 0;
  return (a + b) / 2;
}

/** The ways ports may sit on a side, best first: pitch, corner inset, and clearance from the far boundary. */
const PORT_TIERS: { pitch: number; inset: number; clear: number }[] = [
  { pitch: ROUTE.portPitch, inset: ROUTE.portInset, clear: CLEAR },
  { pitch: ROUTE.portPitch, inset: ROUTE.portMin / 2 + 2, clear: CLEAR },
  { pitch: ROUTE.portMin, inset: ROUTE.portMin / 2 + 2, clear: CLEAR },
  { pitch: ROUTE.portMin, inset: ROUTE.portMin / 2 + 2, clear: CLEAR / 2 },
  { pitch: TRACK_MIN, inset: ROUTE.portMin / 2 + 2, clear: CLEAR / 2 },
  { pitch: 4, inset: 4, clear: CLEAR / 2 },
];

/** The widest pitch the ports of one side spread to (specs/decisions, "Edges meet any side"). */
const SPREAD_MAX = 48;

/** The pitch that `count` ports spread to over a side of n. */
export function spreadOf(n: PNode, count: number): number {
  return Math.min(SPREAD_MAX, Math.floor((n.w - 2 * ROUTE.portInset) / Math.max(1, count) / 4) * 4);
}

/**
 * Ports along one side, in order. They spread evenly over the side first, up to
 * SPREAD_MAX apart, so that its edges never read as one bundle (specs/decisions, "Edges meet any side"); then the
 * preferred pitch and corner inset; when those would bend an edge that could run
 * straight, the ports that do not keep an edge straight may come closer to the
 * corner, and then closer to each other. A port keeps clear of the edges on the
 * far boundary of its gutter.
 */
function portPositions(
  desired: number[],
  weights: number[],
  n: PNode,
  allowed: (i: number, x: number, radius: number) => boolean,
): number[] {
  const spread = spreadOf(n, desired.length);
  const tiers =
    desired.length > 1 && spread > ROUTE.portPitch
      ? [{ pitch: spread, inset: ROUTE.portInset, clear: CLEAR }, ...PORT_TIERS]
      : PORT_TIERS;
  // Arrowheads need the least port pitch: below it, a side is crowded, and only
  // fitting counts.
  let first: number[] | undefined;
  for (const t of tiers) {
    const xs = onGrid(desired, weights, n.x + t.inset, n.x + n.w - t.inset, t.pitch, (i, x) =>
      allowed(i, x, t.clear),
    );
    if (xs === undefined) continue;
    if (t.pitch < ROUTE.portMin) return first ?? xs;
    first ??= xs;
    const bent = xs.some((x, i) => (weights[i] ?? 1) > 1 && x !== desired[i]);
    if (!bent) return xs;
  }
  if (first !== undefined) return first;
  // A side this crowded sits half a grid step off the far boundary's grid, so
  // that no two lines of its gutter share an x.
  return (
    onGrid(desired, weights, n.x + 2, n.x + n.w - 2, 4, (i, x) => allowed(i, x, 1), 2) ??
    onGrid(desired, weights, n.x + 2, n.x + n.w - 2, 4, (i, x) => allowed(i, x, 1)) ??
    evenly(desired.length, n.x + 2, n.x + n.w - 2)
  );
}

export function evenly(count: number, lo: number, hi: number): number[] {
  if (count === 1) return [(lo + hi) / 2];
  return Array.from({ length: count }, (_, i) => lo + ((hi - lo) * i) / (count - 1));
}

/**
 * Positions on the 4 px grid, shifted by `offset`, inside [lo, hi], in the given
 * order, each at least `pitch` after the one before and each where `ok` allows
 * it, as close as possible to `want` in weighted squares. Undefined when they do
 * not fit.
 */
export function onGrid(
  want: number[],
  weights: number[],
  lo: number,
  hi: number,
  pitch: number,
  ok: (i: number, x: number) => boolean,
  offset = 0,
): number[] | undefined {
  const n = want.length;
  if (n === 0) return [];
  const g0 = Math.ceil((lo - offset) / 4 - EPS);
  const g1 = Math.floor((hi - offset) / 4 + EPS);
  const size = g1 - g0 + 1;
  const stride = Math.max(1, Math.ceil(pitch / 4 - EPS));
  if (size <= 0 || (n - 1) * stride > size - 1) return undefined;
  let prev = new Float64Array(size);
  const back: Int32Array[] = [];
  for (let i = 0; i < n; i++) {
    const cur = new Float64Array(size).fill(Number.POSITIVE_INFINITY);
    const arg = new Int32Array(size).fill(-1);
    let best = i === 0 ? 0 : Number.POSITIVE_INFINITY;
    let bestJ = -1;
    const w = weights[i] ?? 1;
    const d = want[i] ?? 0;
    for (let j = 0; j < size; j++) {
      if (i > 0) {
        const jp = j - stride;
        const pv = jp >= 0 ? (prev[jp] ?? Number.POSITIVE_INFINITY) : Number.POSITIVE_INFINITY;
        if (pv < best) {
          best = pv;
          bestJ = jp;
        }
      }
      if (best === Number.POSITIVE_INFINITY) continue;
      const x = (g0 + j) * 4 + offset;
      if (!ok(i, x)) continue;
      cur[j] = best + w * (x - d) * (x - d);
      arg[j] = bestJ;
    }
    back.push(arg);
    prev = cur;
  }
  let bj = -1;
  let bv = Number.POSITIVE_INFINITY;
  for (let j = 0; j < size; j++) {
    const v = prev[j] ?? Number.POSITIVE_INFINITY;
    if (v < bv) {
      bv = v;
      bj = j;
    }
  }
  if (bj < 0) return undefined;
  const out: number[] = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    out[i] = (g0 + bj) * 4 + offset;
    bj = back[i]?.[bj] ?? -1;
  }
  return out;
}
