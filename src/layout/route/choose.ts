import { GROUP, ROUTE } from "../../theme/geometry.ts";
import { portInset } from "../../theme/shapes/index.ts";
import { centreX, type PNode } from "../place.ts";
import { capacity, freeParts, gapKey } from "./gaps.ts";
import { trackKey } from "./tracks.ts";
import { type Box, CLEAR, CROSS, EPS, type Gap, JOG, type Plan } from "./types.ts";
import { clamp, dist, step } from "./util.ts";

function certainCrossings(plans: Plan[], pl: Plan, x: number): number {
  const first = pl.gutters[0];
  const last = pl.gutters[pl.gutters.length - 1];
  const xs = centreX(pl.u);
  const xt = centreX(pl.v);
  const inside = (t: number, a: number, b: number) =>
    t > Math.min(a, b) + EPS && t < Math.max(a, b) - EPS;
  let n = 0;
  for (const o of plans) {
    if (o === pl) continue;
    if (o.kind === "neighbour") {
      const [l, r] = o.u.x < o.v.x ? [o.u, o.v] : [o.v, o.u];
      if (pl.between.includes(o.u.layer) && inside(x, l.x + l.w, r.x)) n++;
      continue;
    }
    // Only edges whose way through every gutter is known: placement's, or chosen.
    if (o.ideal.length !== o.gutters.length + 1) continue;
    const lo = Math.max(o.u.x, o.v.x);
    const hi = Math.min(o.u.x + o.u.w, o.v.x + o.v.w);
    o.gutters.forEach((g, j) => {
      const a = o.ideal[j] ?? 0;
      const b = o.ideal[j + 1] ?? 0;
      // An edge between neighbouring layers that overlap runs straight.
      const up =
        o.between.length === 0 && o.u !== o.v && hi > lo
          ? clamp((a + b) / 2, lo, hi)
          : Math.abs(a - b) < EPS
            ? a
            : undefined;
      if (g === first && up !== undefined && inside(up, xs, x)) n++;
      else if (g === last && up !== undefined && inside(up, x, xt)) n++;
      else if (g !== first && g !== last && pl.gutters.includes(g) && up === undefined) {
        if (inside(x, a, b)) n++;
      }
    });
  }
  return n;
}

/** A node holds neither end of the edge: the edge is a stranger to it. */
function foreign(b: Box, pl: Plan): boolean {
  return !b.members.has(pl.u.id) && !b.members.has(pl.v.id);
}

/**
 * Where an edge keeps out of in a layer: the margin and the border of every group node
 * that spans the layer and holds neither of its ends, from a padding inside the border
 * to a clearance outside it.
 */
export function margins(boxes: Box[], pl: Plan, layer: number): [number, number][] {
  return boxes
    .filter((b) => b.top <= layer && b.bottom >= layer && foreign(b, pl))
    .flatMap((b): [number, number][] => [
      [b.x0 - CLEAR, b.x0 + GROUP.pad],
      [b.x1 - GROUP.pad, b.x1 + CLEAR],
    ]);
}

/** The group nodes an edge would pass through at x that hold neither of its ends. */
/** The x span of a node or a group, by its ID. */
function spanOf(id: string, nodes: Map<string, PNode>, boxes: Box[]): [number, number] | undefined {
  const n = nodes.get(id);
  if (n !== undefined) return [n.x, n.x + n.w];
  const b = boxes.find((x) => x.id === id);
  return b === undefined ? undefined : [b.x0, b.x1];
}

function foreignBoxes(boxes: Box[], pl: Plan, x: number): number {
  return boxes.filter(
    (b) =>
      x > b.x0 && x < b.x1 && pl.between.some((m) => b.top <= m && b.bottom >= m) && foreign(b, pl),
  ).length;
}

/** The x spans free in every one of these layers, given each layer's gaps. */
function corridors(between: number[], gapsByLayer: Gap[][]): [number, number][] {
  let spans: [number, number][] = [[Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY]];
  for (const m of between) {
    const next: [number, number][] = [];
    for (const [a, b] of spans) {
      for (const g of gapsByLayer[m] ?? []) {
        if (g.hi < g.lo) continue;
        for (const [p, q] of freeParts(g.lo, g.hi, g.forbid)) {
          const lo = Math.max(a, p);
          const hi = Math.min(b, q);
          if (hi >= lo) next.push([lo, hi]);
        }
      }
    }
    spans = next;
  }
  return spans;
}

/**
 * The gaps each path takes through the layers it crosses. A path that skips layers
 * takes one corridor: an x span that is free in every layer it passes, the one
 * closest to its way, so that it passes them all as one straight edge.
 * Only when every corridor is full does it pick a gap per layer, each the one
 * closest to its way. Edges choose in id order. The outer gaps are never full, so
 * every path finds one.
 */
export function chooseGaps(
  plans: Plan[],
  nodes: Map<string, PNode>,
  gapsByLayer: Gap[][],
  forbidTop: Map<number, [number, number][]>,
  boxes: Box[],
  bandEnds: Map<string, { from: boolean; to: boolean }>,
): void {
  const load = new Map<string, Set<string>>();
  const take = (pl: Plan, gap: Gap) => {
    const key = trackKey(pl, [...pl.gaps, gap]);
    pl.gaps.push(gap);
    const k = gapKey(gap);
    const used = load.get(k);
    if (used === undefined) load.set(k, new Set([key]));
    else used.add(key);
  };
  const room = (pl: Plan, gaps: Gap[], gap: Gap) => {
    const key = trackKey(pl, [...gaps, gap]);
    const used = load.get(gapKey(gap));
    return used === undefined || used.has(key) || used.size < capacity(gap);
  };
  // The unlabelled edges that leave one node side past the same layers choose one
  // corridor together, so that they pass those layers side by side, or as one trunk,
  // and part near their ends. A labelled edge finds its own, where its label has room.
  const mateKey = (pl: Plan) =>
    pl.label === undefined ? `${pl.u.id}:${pl.srcSide}|${pl.between.join(",")}` : undefined;
  const mates = new Map<string, Plan[]>();
  for (const pl of plans) {
    const k = mateKey(pl);
    if (k === undefined || pl.between.length === 0) continue;
    const list = mates.get(k);
    if (list === undefined) mates.set(k, [pl]);
    else list.push(pl);
  }
  const chosen = new Map<string, number>();
  for (const pl of plans) {
    if (pl.between.length === 0) continue;
    // A band spans the content, so an end that meets one lies straight past the other
    // end, and every corridor reaches it (specs/decisions, "Edges that end at containers").
    const band = bandEnds.get(pl.edge.id);
    const toBand = (m: Plan) => bandEnds.get(m.edge.id)?.to === true;
    const xs = band?.from === true && band.to !== true ? centreX(pl.v) : centreX(pl.u);
    const xt = band?.to === true && band.from !== true ? centreX(pl.u) : centreX(pl.v);
    const k = mateKey(pl);
    const team = (k === undefined ? undefined : mates.get(k)) ?? [pl];
    // A corridor that one end's ports can reach straight saves that end a jog:
    // two bends at most instead of four.
    const reach = (n: PNode, lo: number, hi: number) =>
      hi >= n.x + portInset(n.w) && lo <= n.x + n.w - portInset(n.w);
    // The edge goes on into the lower end's top side, past any band label there.
    const lower = forbidTop.get(Math.max(pl.u.layer, pl.v.layer)) ?? [];
    const taken = k === undefined ? undefined : chosen.get(k);
    // An edge stated to pass an object takes a corridor on that side of it.
    const via = pl.edge.via;
    const beyond = via === undefined ? undefined : spanOf(via.object, nodes, boxes);
    const onSide = ([lo, hi]: [number, number]): [number, number] =>
      via === undefined || beyond === undefined
        ? [lo, hi]
        : via.side === "left"
          ? [lo, Math.min(hi, beyond[0])]
          : [Math.max(lo, beyond[1]), hi];
    const spans = corridors(pl.between, gapsByLayer)
      .map(onSide)
      .filter(([lo, hi]) => hi > lo)
      .flatMap(([lo, hi]) => freeParts(lo, hi, lower))
      .map(([lo, hi]) => ({
        lo,
        hi,
        travel:
          dist(xs, lo, hi) +
          (band?.from === true || reach(pl.u, lo, hi) ? 0 : JOG) +
          team.reduce(
            (s, m) =>
              s +
              dist(toBand(m) ? centreX(m.u) : centreX(m.v), lo, hi) +
              (toBand(m) || reach(m.v, lo, hi) ? 0 : JOG) +
              CROSS * certainCrossings(plans, m, clamp(xs, lo, hi)) +
              CROSS * foreignBoxes(boxes, m, clamp(xs, lo, hi)),
            0,
          ),
        move: dist(xs, lo, hi),
      }))
      .sort(
        (a, b) =>
          Number(b.lo === taken) - Number(a.lo === taken) ||
          a.travel - b.travel ||
          a.move - b.move ||
          a.lo - b.lo,
      );
    let done = false;
    for (const s of spans) {
      const gaps: Gap[] = [];
      for (const m of pl.between) {
        const gap = (gapsByLayer[m] ?? []).find((g) => g.lo <= s.lo + EPS && g.hi >= s.hi - EPS);
        if (gap === undefined || !room(pl, gaps, gap)) break;
        gaps.push(gap);
      }
      if (gaps.length !== pl.between.length) continue;
      for (const gap of gaps) take(pl, gap);
      if (k !== undefined) chosen.set(k, s.lo);
      // The edge runs where an end's ports can meet it straight, if one can, and
      // keeps ROUTE.passClear from the nodes it passes where the corridor has room.
      const extra = ROUTE.passClear - ROUTE.gapPad;
      let clo = Number.isFinite(s.lo) ? s.lo + extra : s.lo;
      let chi = Number.isFinite(s.hi) ? s.hi - extra : s.hi;
      if (chi < clo) {
        clo = (s.lo + s.hi) / 2;
        chi = clo;
      }
      const meet = (n: PNode, x: number, lo: number, hi: number) =>
        clamp(x, Math.max(lo, n.x + portInset(n.w)), Math.min(hi, n.x + n.w - portInset(n.w)));
      const straight = (lo: number, hi: number) =>
        reach(pl.u, lo, hi)
          ? meet(pl.u, xs, lo, hi)
          : reach(pl.v, lo, hi)
            ? meet(pl.v, xt, lo, hi)
            : undefined;
      const at = straight(clo, chi) ?? straight(s.lo, s.hi) ?? step(xs, clo, chi);
      pl.ideal = [xs, ...gaps.map(() => at), xt];
      done = true;
      break;
    }
    if (done) continue;
    const ideal = [xs];
    let cur = xs;
    for (const m of pl.between) {
      let best: Gap | undefined;
      let bestCost = Number.POSITIVE_INFINITY;
      let bestMove = Number.POSITIVE_INFINITY;
      for (const gap of gapsByLayer[m] ?? []) {
        if (gap.hi < gap.lo || !room(pl, pl.gaps, gap)) continue;
        const travel = dist(cur, gap.lo, gap.hi) + dist(xt, gap.lo, gap.hi);
        const move = dist(cur, gap.lo, gap.hi);
        if (travel < bestCost - EPS || (Math.abs(travel - bestCost) <= EPS && move < bestMove)) {
          best = gap;
          bestCost = travel;
          bestMove = move;
        }
      }
      if (best === undefined) continue;
      take(pl, best);
      cur = step(cur, best.lo, best.hi);
      ideal.push(cur);
    }
    ideal.push(xt);
    pl.ideal = ideal;
  }
}
