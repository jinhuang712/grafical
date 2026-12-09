import { ROUTE } from "../base/sizes.ts";
import { evenly, onGrid } from "./arrange.ts";
import { margins } from "./corridors.ts";
import { gapKey, trunkKey } from "./keys.ts";
import { inSpans, wallSpans } from "./spans.ts";
import {
  type Box,
  CLEAR,
  EPS,
  type Gap,
  type Plan,
  type RouteExtra,
  STRAIGHT,
  TRACK_MIN,
  type WallRoom,
} from "./types.ts";
import { clamp, cmp } from "./util.ts";

// Pass 2a: gap tracks -------------------------------------------------------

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

/** A track placed in a gap, with the edges that take it. */
interface Placed {
  x: number;
  plans: Plan[];
}

/** The ways tracks may sit in a gap, best first: out of foreign groups' margins, clear of the tracks above, at a pitch. */
const TRACK_TIERS = [true, false].flatMap((outside) =>
  [CLEAR, CLEAR / 2].flatMap((radius) =>
    [ROUTE.portPitch, ROUTE.gapPitch, TRACK_MIN].map((pitch) => ({ outside, radius, pitch })),
  ),
);

/** The new track of pl through its gap j, shared by the bundle members of key `trunk` when it has one. */
function newTrack(pl: Plan, j: number, gap: Gap, trunk: string | undefined): Track {
  return {
    gap,
    key: trunk ?? pl.edge.id,
    members: [{ pl, j }],
    ideal: pl.ideal[j + 1] ?? 0,
    from: pl.ideal[j] ?? 0,
    parting: parting(pl, j),
    weight: pl.ideal[j + 1] === pl.ideal[j] ? STRAIGHT : 1,
  };
}

/** Every track of every gap, by gap: an edge's own, or one the members of a bundle share. */
function tracksByGap(plans: Plan[]): Map<string, Track[]> {
  const gaps = new Map<string, Track[]>();
  for (const pl of plans) {
    pl.gaps.forEach((gap, j) => {
      const k = gapKey(gap);
      const trunk = trunkKey(pl, j + 1);
      const list = gaps.get(k) ?? [];
      gaps.set(k, list);
      const shared = trunk === undefined ? undefined : list.find((t) => t.key === trunk);
      if (shared !== undefined) shared.members.push({ pl, j });
      else list.push(newTrack(pl, j, gap, trunk));
    });
  }
  return gaps;
}

/** Gap keys from the top layer down, and from left to right in a layer. */
function byGapKey(a: string, b: string): number {
  const [la, ka] = a.split(":").map(Number);
  const [lb, kb] = b.split(":").map(Number);
  return (la ?? 0) - (lb ?? 0) || (ka ?? 0) - (kb ?? 0);
}

/** The order of the tracks of one gap, from left to right. */
function byTrack(a: Track, b: Track): number {
  return (
    a.ideal - b.ideal || a.from - b.from || byParting(a.parting, b.parting) || cmp(a.key, b.key)
  );
}

/** An edge that came straight down through the layer above keeps going straight where this gap allows it. */
function followAbove(list: Track[], above: Placed[], gap: Gap): void {
  for (const t of list) {
    const prev = above.find((f) => t.members.some((m) => f.plans.includes(m.pl)));
    if (prev === undefined) continue;
    t.ideal = clamp(prev.x, gap.lo, gap.hi);
    if (t.ideal === prev.x) t.weight = STRAIGHT;
  }
}

/** The part of a gap its tracks may use: an outer gap is open on one side, so it is bounded near its tracks, past any label and margin. */
function reachOf(want: number[], gap: Gap, away: [number, number][][]): { lo: number; hi: number } {
  const blocked = [...gap.forbid, ...away.flat()].reduce((s, [a, b]) => s + Math.max(0, b - a), 0);
  const reach = (want.length + 1) * ROUTE.portPitch + blocked;
  return {
    lo: Math.max(gap.lo, Math.min(...want) - reach),
    hi: Math.min(gap.hi, Math.max(...want) + reach),
  };
}

/** What the tracks of a gap keep out of beyond the gap's own spans: groups' margins, the walls across, and the texts along each gutter. */
interface Keep {
  boxes: Box[];
  walls: WallRoom[];
  texts: [number, number][][];
}

/**
 * Where the tracks of one gap sit, in their order. Each track keeps out of the margins of
 * the groups its edge is a stranger to, and clear of the tracks of the layer above, which
 * face it across one gutter; no track passes a label in this gap or a band label above it,
 * nor a wall across in the gutter above or below that does not let its edges through, and
 * its run along the gutter above, from where its edge came, crosses no text that lies there.
 * The port pitch where the gap has room, so that edges from neighbouring ports pass
 * through it straight; closer where it has less.
 */
function trackXs(list: Track[], gap: Gap, keep: Keep, facing: Placed[]): number[] {
  const want = list.map((t) => t.ideal);
  const weights = list.map((t) => t.weight);
  const away = list.map((t) =>
    t.members[0] === undefined ? [] : margins(keep.boxes, t.members[0].pl, gap.layer),
  );
  const walled = list.map((t) =>
    t.members.flatMap((m) => wallSpans(keep.walls, m.pl, [gap.layer - 1, gap.layer])),
  );
  const { lo, hi } = reachOf(want, gap, away);
  const clear = (i: number, x: number, radius: number) => {
    const own = list[i]?.members.map((m) => m.pl) ?? [];
    return facing.every((f) => Math.abs(f.x - x) >= radius || f.plans.some((p) => own.includes(p)));
  };
  const came = list.map(
    (t) => facing.find((f) => t.members.some((m) => f.plans.includes(m.pl)))?.x ?? t.from,
  );
  const texts = keep.texts[gap.layer - 1] ?? [];
  const runsOver = (i: number, x: number) => {
    const [a, b] = [Math.min(x, came[i] ?? x), Math.max(x, came[i] ?? x)];
    return texts.some(([p, q]) => p < b && q > a);
  };
  const free = (i: number, x: number) =>
    !inSpans(x, gap.forbid) && !inSpans(x, walled[i] ?? []) && !runsOver(i, x);
  const atPitch = (pitch: number, ok: (i: number, x: number) => boolean, offset = 0) =>
    onGrid({ want, weights }, { lo, hi, pitch, offset }, ok);
  for (const t of TRACK_TIERS) {
    const outside = (i: number, x: number) => !(t.outside && inSpans(x, away[i] ?? []));
    const xs = atPitch(t.pitch, (i, x) => free(i, x) && clear(i, x, t.radius) && outside(i, x));
    if (xs !== undefined) return xs;
  }
  // A full gap sits half a grid step off the tracks above it.
  return (
    atPitch(TRACK_MIN, (i, x) => free(i, x) && clear(i, x, 1), 2) ??
    atPitch(TRACK_MIN, (i, x) => free(i, x)) ??
    atPitch(TRACK_MIN, () => true) ??
    evenly(list.length, lo, hi)
  );
}

/** Places the tracks of one gap and adds them to its layer's. */
function placeGap(list: Track[], keep: Keep, placed: Map<number, Placed[]>): void {
  const gap = list[0]?.gap;
  if (gap === undefined) return;
  const facing = placed.get(gap.layer - 1) ?? [];
  followAbove(list, facing, gap);
  list.sort(byTrack);
  const xs = trackXs(list, gap, keep, facing);
  const mine = placed.get(gap.layer) ?? [];
  placed.set(gap.layer, mine);
  list.forEach((t, i) => {
    const x = xs[i] ?? t.ideal;
    for (const m of t.members) m.pl.gapX[m.j] = x;
    mine.push({ x, plans: t.members.map((m) => m.pl) });
  });
}

/**
 * Places the vertical track of every edge in every gap it passes. Layer by layer from the
 * top, so that the tracks of a layer keep clear of the tracks of the layer above, which
 * face them across one gutter.
 */
export function assignGapTracks(plans: Plan[], extra: RouteExtra): void {
  const gaps = tracksByGap(plans);
  const placed = new Map<number, Placed[]>();
  const keep: Keep = { boxes: extra.boxes, walls: extra.walls, texts: extra.gutterTexts };
  for (const k of [...gaps.keys()].sort(byGapKey)) placeGap(gaps.get(k) ?? [], keep, placed);
}
