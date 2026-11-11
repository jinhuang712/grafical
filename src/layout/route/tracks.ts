import { ROUTE } from "../../theme/geometry.ts";
import { evenly, onGrid } from "./assign.ts";
import { margins } from "./choose.ts";
import { gapKey, inSpans } from "./gaps.ts";
import { type Box, CLEAR, EPS, type Gap, type Plan, STRAIGHT, TRACK_MIN } from "./types.ts";
import { clamp, cmp } from "./util.ts";

/** The track a path takes through the last of `gaps`: shared by bundle members with the same way so far. */
export function trackKey(pl: Plan, gaps: Gap[]): string {
  if (pl.bundle === undefined) return pl.edge.id;
  return `${pl.bundle.id}|${gaps.map(gapKey).join(",")}`;
}

// Pass 2a: gap tracks -------------------------------------------------------

/**
 * The members of one bundle that have passed the same gaps before gutter j share the
 * run in gutter j, and the trunk through the next gap they share.
 */
export function trunkKey(pl: Plan, j: number): string | undefined {
  if (pl.bundle === undefined) return undefined;
  const passed = pl.gaps.slice(0, j).map(gapKey);
  return `${pl.bundle.id}|${passed.join(",")}`;
}

interface Track {
  gap: Gap;
  key: string;
  members: { pl: Plan; j: number }[];
  ideal: number;
  /** Where the edge comes from: its waypoint before this gap. */
  from: number;
  parting: [number, number, number];
  /** A track that continues the edge above or below it straight weighs more. */
  weight: number;
}

/**
 * Where an edge leaves the corridor it takes through gap j: -1 to the left, 1 to
 * the right, 0 on to its end; then at which waypoint, and toward which x. Of the
 * edges that share a corridor, one that leaves it to the left must run left of
 * those that go on, and one that leaves it sooner further out, or they cross.
 */
function parting(pl: Plan, j: number): [number, number, number] {
  const at = pl.ideal[j + 1] ?? 0;
  for (let i = j + 2; i < pl.ideal.length; i++) {
    const x = pl.ideal[i] ?? at;
    if (Math.abs(x - at) > EPS) return [Math.sign(x - at), i, x];
  }
  return [0, pl.ideal.length, at];
}

function byParting(a: [number, number, number], b: [number, number, number]): number {
  const [sa, ia, xa] = a;
  const [sb, ib, xb] = b;
  return sa - sb || (sa < 0 ? ia - ib : ib - ia) || xa - xb;
}

export function assignGapTracks(plans: Plan[], boxes: Box[]): void {
  const gaps = new Map<string, Track[]>();
  for (const pl of plans) {
    pl.gaps.forEach((gap, j) => {
      const k = gapKey(gap);
      const trunk = trunkKey(pl, j + 1);
      let list = gaps.get(k);
      if (list === undefined) {
        list = [];
        gaps.set(k, list);
      }
      const shared = trunk === undefined ? undefined : list.find((t) => t.key === trunk);
      if (shared !== undefined) {
        shared.members.push({ pl, j });
        return;
      }
      list.push({
        gap,
        key: trunk ?? pl.edge.id,
        members: [{ pl, j }],
        ideal: pl.ideal[j + 1] ?? 0,
        from: pl.ideal[j] ?? 0,
        parting: parting(pl, j),
        weight: pl.ideal[j + 1] === pl.ideal[j] ? STRAIGHT : 1,
      });
    });
  }
  // Layer by layer from the top, so that the tracks of a layer keep clear of the
  // tracks of the layer above, which face them across one gutter.
  const placed = new Map<number, { x: number; plans: Plan[] }[]>();
  const keys = [...gaps.keys()].sort((a, b) => {
    const [la, ka] = a.split(":").map(Number);
    const [lb, kb] = b.split(":").map(Number);
    return (la ?? 0) - (lb ?? 0) || (ka ?? 0) - (kb ?? 0);
  });
  for (const k of keys) {
    const list = gaps.get(k) ?? [];
    const head = list[0];
    if (head === undefined) continue;
    // An edge that came straight down through the layer above keeps going straight
    // where this gap allows it.
    const above = placed.get(head.gap.layer - 1) ?? [];
    for (const t of list) {
      const prev = above.find((f) => t.members.some((m) => f.plans.includes(m.pl)));
      if (prev === undefined) continue;
      t.ideal = clamp(prev.x, head.gap.lo, head.gap.hi);
      if (t.ideal === prev.x) t.weight = STRAIGHT;
    }
    list.sort(
      (a, b) =>
        a.ideal - b.ideal ||
        a.from - b.from ||
        byParting(a.parting, b.parting) ||
        cmp(a.key, b.key),
    );
    const first = list[0];
    if (first === undefined) continue;
    const want = list.map((t) => t.ideal);
    const weights = list.map((t) => t.weight);
    let { lo, hi } = first.gap;
    // Each track keeps out of the margins of the groups its edge is a stranger to.
    const away = list.map((t) =>
      t.members[0] === undefined ? [] : margins(boxes, t.members[0].pl, first.gap.layer),
    );
    // An outer gap is open on one side: bound it near its tracks, past any label and margin.
    const blocked = [...first.gap.forbid, ...away.flat()].reduce(
      (s, [a, b]) => s + Math.max(0, b - a),
      0,
    );
    const reach = (list.length + 1) * ROUTE.portPitch + blocked;
    lo = Math.max(lo, Math.min(...want) - reach);
    hi = Math.min(hi, Math.max(...want) + reach);
    const facing = placed.get(first.gap.layer - 1) ?? [];
    const clear = (i: number, x: number, radius: number) => {
      const own = list[i]?.members.map((m) => m.pl) ?? [];
      return facing.every(
        (f) => Math.abs(f.x - x) >= radius || f.plans.some((p) => own.includes(p)),
      );
    };
    // No track passes a label in this gap or a band label above it.
    const free = (x: number) => !inSpans(x, first.gap.forbid);
    // The port pitch where the gap has room, so that edges from neighbouring ports
    // pass through it straight; closer where it has less.
    let xs: number[] | undefined;
    for (const outside of [true, false]) {
      for (const radius of [CLEAR, CLEAR / 2]) {
        for (const pitch of [ROUTE.portPitch, ROUTE.gapPitch, TRACK_MIN]) {
          xs = onGrid(
            want,
            weights,
            lo,
            hi,
            pitch,
            (i, x) => free(x) && clear(i, x, radius) && !(outside && inSpans(x, away[i] ?? [])),
          );
          if (xs !== undefined) break;
        }
        if (xs !== undefined) break;
      }
      if (xs !== undefined) break;
    }
    // A full gap sits half a grid step off the tracks above it.
    xs ??= onGrid(want, weights, lo, hi, TRACK_MIN, (i, x) => free(x) && clear(i, x, 1), 2);
    xs ??= onGrid(want, weights, lo, hi, TRACK_MIN, (_, x) => free(x));
    xs ??= onGrid(want, weights, lo, hi, TRACK_MIN, () => true);
    xs ??= evenly(list.length, lo, hi);
    const mine = placed.get(first.gap.layer) ?? [];
    placed.set(first.gap.layer, mine);
    list.forEach((t, i) => {
      const x = xs[i] ?? t.ideal;
      for (const m of t.members) m.pl.gapX[m.j] = x;
      mine.push({ x, plans: t.members.map((m) => m.pl) });
    });
  }
}
