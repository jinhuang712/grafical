import { ROUTE } from "../../theme/geometry.ts";
import { portInset } from "../../theme/shapes/index.ts";
import { centreX, type PLayer, type PNode } from "../place.ts";
import { sidePitch } from "../side.ts";
import { nearestFree, spreadOf } from "./assign.ts";
import { inSpans } from "./gaps.ts";
import { direct, mayEnter, mayExit, sideways, statedFirst } from "./traits.ts";
import { EPS, type Plan, type Side, TRACK_MIN } from "./types.ts";

// Pass 2a': side exits ------------------------------------------------------

/**
 * Whether an edge other than pl runs across x in gutter g, judged from where the
 * placement puts its ends and gaps. A side exit or side entry runs down the whole
 * gutter at x, so such an edge would cross it.
 */
function runsAcross(plans: Plan[], pl: Plan, g: number, x: number): boolean {
  return plans.some((o) => {
    if (o === pl || o.turn !== undefined || o.turnIn !== undefined) return false;
    const j = o.gutters.indexOf(g);
    if (j < 0) return false;
    const a = o.ideal[j] ?? x;
    const b = o.ideal[j + 1] ?? x;
    return Math.min(a, b) < x - EPS && Math.max(a, b) > x + EPS;
  });
}

/**
 * The runs of side turns along the middle of a layer, by gap (`${row}:${k}`). A gap may hold
 * several, so long as their runs keep apart: then no two run along one line, and no
 * turn's vertical part crosses another's run.
 */
type GapRuns = Map<string, [number, number][]>;
function runFits(runs: GapRuns, gap: string, a: number, b: number): boolean {
  return (runs.get(gap) ?? []).every(([lo, hi]) => b + TRACK_MIN <= lo || a - TRACK_MIN >= hi);
}
function addRun(runs: GapRuns, gap: string, a: number, b: number): void {
  runs.set(gap, [...(runs.get(gap) ?? []), [Math.min(a, b), Math.max(a, b)]]);
}

/**
 * An edge into the next layer up or down, to a node wholly on one side of its
 * source, leaves from that side of the source and turns once into the target: an
 * L with one bend, where leaving from the bottom takes a Z with two. It needs the
 * source's layer clear between the two: no node and no gap track, and room for the
 * turn beside the next node, and no other edge may run across the gutter at the
 * turn. Fan-outs and fan-ins keep their shared port, a node side takes one side
 * exit at most, and a side with an edge to a neighbour takes none. The turn goes
 * into the target's centre where it can, past band labels. An edge that skips
 * layers leaves by a side where its corridor lies in the open beside its source, and
 * turns into the corridor.
 */
export function chooseSideExits(
  plans: Plan[],
  layers: PLayer[],
  forbidTop: Map<number, [number, number][]>,
  noSideExit: Set<string>,
): void {
  const taken = new Set<string>();
  for (const pl of plans) {
    if (pl.kind !== "neighbour") continue;
    taken.add(`${pl.u.id}:${pl.srcSide}`);
    taken.add(`${pl.v.id}:${pl.dstSide}`);
  }
  const pad = ROUTE.corridorPad;
  const gapRuns: GapRuns = new Map();
  for (const pl of statedFirst(plans)) {
    const { u, v } = pl;
    if (pl.kind !== "down" && pl.kind !== "up") continue;
    if (pl.bundle !== undefined || pl.fanIn !== undefined) continue;
    if (noSideExit.has(pl.edge.id)) continue;
    if (!mayExit(pl)) continue;
    // An edge that skips layers turns into its corridor at its first gap track; any
    // other turns above or below its target.
    const corridor = pl.between.length > 0 ? pl.gapX[0] : undefined;
    if (pl.between.length > 0 && corridor === undefined) continue;
    let left = corridor !== undefined ? corridor < u.x : v.x + v.w <= u.x;
    let right = corridor !== undefined ? corridor > u.x + u.w : v.x >= u.x + u.w;
    const out = pl.edge.out;
    const away = sideways(out) && corridor === undefined && !(out === "left" ? left : right);
    if (away) {
      left = out === "left";
      right = !left;
    }
    if (!left && !right) continue;
    const side: Side = left ? "left" : "right";
    if (taken.has(`${u.id}:${side}`)) continue;
    if (pl.edge.out !== undefined && pl.edge.out !== side) continue;
    const layerNodes = layers[u.layer]?.nodes ?? [];
    const k = layerNodes.indexOf(u);
    const next = layerNodes[left ? k - 1 : k + 1];
    const lo = left
      ? next === undefined
        ? Number.NEGATIVE_INFINITY
        : next.x + next.w + pad
      : u.x + u.w + pad;
    const hi = left ? u.x - pad : next === undefined ? Number.POSITIVE_INFINITY : next.x - pad;
    let x: number;
    if (corridor !== undefined) {
      // The corridor's track must lie in the open beside the source, and an edge that
      // goes up passes the labels at the top of the source's layer.
      if (corridor < lo - EPS || corridor > hi + EPS) continue;
      if (pl.kind === "up" && inSpans(corridor, forbidTop.get(u.layer) ?? [])) continue;
      x = corridor;
    } else if (away) {
      if (hi < lo) continue;
      x = left ? hi : lo;
    } else {
      const plo = Math.max(lo, v.x + portInset(v.w));
      const phi = Math.min(hi, v.x + v.w - portInset(v.w));
      if (phi < plo) continue;
      // The vertical part passes the band labels above the lower of the two layers.
      const spans = forbidTop.get(Math.max(u.layer, v.layer)) ?? [];
      x = nearestFree(centreX(v), plo, phi, spans);
      if (x < plo - EPS || x > phi + EPS || inSpans(x, spans)) continue;
    }
    // No edge runs up or down through the source's layer between it and the turn.
    const gk = left ? k : k + 1;
    const edge = left ? u.x : u.x + u.w;
    if (!runFits(gapRuns, `${u.layer}:${gk}`, Math.min(x, edge), Math.max(x, edge))) continue;
    const a = Math.min(x, edge) - TRACK_MIN;
    const b = Math.max(x, edge) + TRACK_MIN;
    const crossed = plans.some((o) =>
      o.gaps.some((g, j) => {
        const gx = o.gapX[j];
        return g.layer === u.layer && g.k === gk && gx !== undefined && gx > a && gx < b;
      }),
    );
    if (crossed) continue;
    if (runsAcross(plans, pl, pl.gutters[0] ?? u.layer, x)) continue;
    pl.srcSide = side;
    pl.turn = x;
    if (away) pl.away = true;
    taken.add(`${u.id}:${side}`);
    addRun(gapRuns, `${u.layer}:${gk}`, x, edge);
  }
}

/**
 * Side entries (specs/decisions, "Edges meet any side"), for edges that could not leave by a side: an edge between
 * neighbouring layers whose target lies wholly left or right of its source runs
 * straight out of the source's top or bottom, beside the target, and turns into the
 * target's facing side at the middle of its layer: one bend, where a route through the
 * gutter takes two. The target's side must hold no side exit or edge to a neighbour;
 * several entries share it, each at its own height (assemble), as many as fit at the
 * side's pitch. The vertical part must run in the open beside the target, clear of
 * its neighbour, of every edge through that gap and of every other edge's run across
 * the gutter, and an edge that would have joined a fan-in leaves it. The turn starts below the source's centre, or moves
 * toward the target until it keeps clear of the other turns. An edge that skips
 * layers enters by a side where its corridor lies in the open beside its target, and
 * turns out of the corridor.
 */
export function chooseSideEntries(
  plans: Plan[],
  layers: PLayer[],
  forbidTop: Map<number, [number, number][]>,
  noSideExit: Set<string>,
): void {
  const taken = new Set<string>();
  const gapRuns: GapRuns = new Map();
  // Entries by target side, and their runs by gap: entries into one side run at heights
  // of their own, so only the runs of other sides' turns must keep apart from them.
  const entering = new Map<string, Plan[]>();
  const entryRuns = new Map<string, { side: string; lo: number; hi: number }[]>();
  const gapOf = (n: PNode, side: Side) => {
    const layerNodes = layers[n.layer]?.nodes ?? [];
    const k = layerNodes.indexOf(n);
    return `${n.layer}:${side === "left" ? k : k + 1}`;
  };
  for (const pl of plans) {
    if (pl.kind === "neighbour") {
      taken.add(`${pl.u.id}:${pl.srcSide}`);
      taken.add(`${pl.v.id}:${pl.dstSide}`);
    }
    if (pl.turn !== undefined) {
      taken.add(`${pl.u.id}:${pl.srcSide}`);
      addRun(
        gapRuns,
        gapOf(pl.u, pl.srcSide),
        pl.turn,
        pl.srcSide === "left" ? pl.u.x : pl.u.x + pl.u.w,
      );
    }
  }
  // Ports that must sit where a turn is, by node side: they keep the side's spread apart.
  const fixed = new Map<string, number[]>();
  const fix = (n: PNode, side: Side, x: number) => {
    const k = `${n.id}:${side}`;
    fixed.set(k, [...(fixed.get(k) ?? []), x]);
  };
  for (const pl of plans) {
    if (pl.turn !== undefined && direct(pl)) fix(pl.v, pl.dstSide, pl.turn);
  }
  const endsOn = (n: PNode, side: Side) =>
    plans.filter((o) => (o.u === n && o.srcSide === side) || (o.v === n && o.dstSide === side))
      .length;
  const pad = ROUTE.corridorPad;
  // An edge's run across the gutter can stop another's turn until that edge enters by a
  // side too, so the pass repeats while it adds an entry.
  for (let added = true; added; ) {
    added = false;
    for (const pl of statedFirst(plans)) {
      const { u, v } = pl;
      if (pl.turnIn !== undefined || !mayEnter(pl)) continue;
      if (pl.kind !== "down" && pl.kind !== "up") continue;
      if (pl.bundle !== undefined) continue;
      // An edge between neighbouring layers turns once: by a side exit or a side entry.
      if (pl.between.length === 0 && pl.turn !== undefined) continue;
      // Only between two nodes: a container end is cut at the container's node (specs/decisions, "Edges that end at containers").
      if (pl.edge.from !== u.id || pl.edge.to !== v.id || noSideExit.has(pl.edge.id)) continue;
      // An edge that skips layers turns out of its corridor at its last gap track.
      const corridor = pl.between.length > 0 ? pl.gapX[pl.gapX.length - 1] : undefined;
      if (pl.between.length > 0 && corridor === undefined) continue;
      let left = corridor !== undefined ? corridor > v.x + v.w : u.x >= v.x + v.w;
      let right = corridor !== undefined ? corridor < v.x : u.x + u.w <= v.x;
      const into = pl.edge.in;
      const away = sideways(into) && corridor === undefined && !(into === "right" ? left : right);
      if (away) {
        left = into === "right";
        right = !left;
      }
      if (!left && !right) continue;
      // The side of the target that faces the source.
      const side: Side = left ? "right" : "left";
      const sideKey = `${v.id}:${side}`;
      if (taken.has(sideKey)) continue;
      if (pl.edge.in !== undefined && pl.edge.in !== side) continue;
      const already = entering.get(sideKey) ?? [];
      if (already.length > 0 && sidePitch(already.length + 1, v.h) === undefined) continue;
      const gap = gapOf(v, side);
      const layerNodes = layers[v.layer]?.nodes ?? [];
      const k = layerNodes.indexOf(v);
      const next = layerNodes[side === "right" ? k + 1 : k - 1];
      const lo =
        side === "right" ? v.x + v.w + pad : next === undefined ? -Infinity : next.x + next.w + pad;
      const hi = side === "right" ? (next === undefined ? Infinity : next.x - pad) : v.x - pad;
      // No edge runs up or down through the target's layer between it and the turn.
      const gk = side === "right" ? k + 1 : k;
      const edge = side === "right" ? v.x + v.w : v.x;
      const fits = (x: number) => {
        const a = Math.min(x, edge);
        const b = Math.max(x, edge);
        return (
          runFits(gapRuns, gap, a, b) &&
          (entryRuns.get(gap) ?? []).every(
            (r) => r.side === sideKey || b + TRACK_MIN <= r.lo || a - TRACK_MIN >= r.hi,
          ) &&
          already.every((o) => Math.abs((o.turnIn ?? 0) - x) >= TRACK_MIN - EPS)
        );
      };
      let x: number;
      if (corridor !== undefined) {
        // The corridor's track must lie in the open beside the target, and an edge that
        // comes down passes the labels at the top of the target's layer.
        if (corridor < lo - EPS || corridor > hi + EPS) continue;
        if (pl.kind === "down" && inSpans(corridor, forbidTop.get(v.layer) ?? [])) continue;
        x = corridor;
      } else if (away) {
        if (hi < lo) continue;
        x = side === "right" ? lo : hi;
      } else {
        const plo = Math.max(lo, u.x + portInset(u.w));
        const phi = Math.min(hi, u.x + u.w - portInset(u.w));
        if (phi < plo) continue;
        // A port on the source's top keeps clear of band labels there, and the edge into
        // a lower layer passes the band labels above it.
        const spans = forbidTop.get(pl.kind === "up" ? u.layer : v.layer) ?? [];
        // A turn beside another turn's run in the gap, or by another turn's port on the
        // source's side, moves toward its target until it keeps clear of both.
        const ports = fixed.get(`${u.id}:${pl.srcSide}`) ?? [];
        const pitch = Math.max(ROUTE.portPitch, spreadOf(u, endsOn(u, pl.srcSide)));
        const clear = (c: number) =>
          !inSpans(c, spans) && fits(c) && ports.every((p) => Math.abs(p - c) >= pitch - EPS);
        x = nearestFree(centreX(u), plo, phi, spans);
        const dir = edge > x ? 4 : -4;
        while (x >= plo - EPS && x <= phi + EPS && !clear(x)) x += dir;
        if (x < plo - EPS || x > phi + EPS) continue;
      }
      if (!fits(x)) continue;
      const a = Math.min(x, edge) - TRACK_MIN;
      const b = Math.max(x, edge) + TRACK_MIN;
      const crossed = plans.some((o) =>
        o.gaps.some((g, j) => {
          const gx = o.gapX[j];
          return g.layer === v.layer && g.k === gk && gx !== undefined && gx > a && gx < b;
        }),
      );
      if (crossed) continue;
      if (runsAcross(plans, pl, pl.gutters[pl.gutters.length - 1] ?? v.layer, x)) continue;
      const fan = pl.fanIn;
      if (fan !== undefined) {
        fan.members = fan.members.filter((m) => m !== pl);
        if (fan.members.length < ROUTE.bundleMin) for (const m of fan.members) m.fanIn = undefined;
        pl.fanIn = undefined;
      }
      pl.dstSide = side;
      pl.turnIn = x;
      if (away) pl.away = true;
      entering.set(sideKey, [...already, pl]);
      entryRuns.set(gap, [
        ...(entryRuns.get(gap) ?? []),
        { side: sideKey, lo: Math.min(x, edge), hi: Math.max(x, edge) },
      ]);
      if (direct(pl)) fix(u, pl.srcSide, x);
      added = true;
    }
  }
}
