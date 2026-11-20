// Step 2b: edges between layers join their two ends into one column, best edge first,
// so that the edge becomes one straight vertical edge. An edge that skips layers also
// reserves its column in the layers it passes. A join must not widen the grid.

import type { Diagram } from "../../../model/objects/diagram.ts";
import { type GridNodes, idOf, rowOf } from "./nodes.ts";
import { reserveRows } from "./reserve.ts";
import { type Cand, cmp, FIRST, SLACK } from "./shared.ts";
import type { Classes } from "./state.ts";

/** An edge between two layers, by its ends and its id. */
export interface EdgePair {
  u: number;
  v: number;
  key: string;
}

/** The score of a join along an edge that spans one layer. */
const ADJACENT_SCORE = 10;
/** A longer edge scores this less its span, and at least 1: the longer, the less it gains from a straight run. */
const SPAN_SCORE = 6;
/** What an end earns when the other end is its only partner in that layer. */
const ONLY_PARTNER_BONUS = 4;
/** What an end earns when the other end is the median of its partners in that layer. */
const MEDIAN_PARTNER_BONUS = 2;
/** What a join earns for each end that continues a straight edge already joined. */
const STRAIGHT_RUN_BONUS = 3;

/** The partners of node a in layer r: the nodes there it shares an edge with. */
type Partners = Map<string, number[]>;
const partnerKey = (a: number, r: number) => `${a}:${r}`;

/** The edges between two layers, in id order, and the partners of each node in each layer. */
export function edgePairs(d: Diagram, nodes: GridNodes): { pairs: EdgePair[]; partners: Partners } {
  const partners: Partners = new Map();
  const pairs: EdgePair[] = [];
  for (const e of [...d.edges].sort((x, y) => cmp(x.id, y.id))) {
    const u = nodes.index.get(e.from);
    const v = nodes.index.get(e.to);
    if (u === undefined || v === undefined || u === v || nodes.row[u] === nodes.row[v]) continue;
    pairs.push({ u, v, key: e.id });
    for (const [a, b] of [
      [u, v],
      [v, u],
    ] as const) {
      const k = partnerKey(a, rowOf(nodes, b));
      const list = partners.get(k);
      if (list === undefined) partners.set(k, [b]);
      else if (!list.includes(b)) list.push(b);
    }
  }
  return { pairs, partners };
}

/** What end a earns for the join with b: more when b is its only or its median partner in b's layer. */
function endScore(nodes: GridNodes, partners: Partners, a: number, b: number): number {
  const list = [...(partners.get(partnerKey(a, rowOf(nodes, b))) ?? [])].sort(
    (x, y) => (nodes.ord[x] as number) - (nodes.ord[y] as number),
  );
  let score = 0;
  if (list.length === 1) score += ONLY_PARTNER_BONUS;
  if (list[Math.floor((list.length - 1) / 2)] === b) score += MEDIAN_PARTNER_BONUS;
  return score;
}

/**
 * The edges whose ends may join, each with its score. An edge stated straight takes its column before any other
 * (specs/decisions, "An edge is steered by facts and never by coordinates"). A shared node joins no edge's column.
 */
export function candidates(
  d: Diagram,
  nodes: GridNodes,
  pairs: EdgePair[],
  partners: Partners,
  shared: Uint8Array,
) {
  const first = new Set(
    d.edges
      .filter((e) => e.straight === true)
      .flatMap((e) => [`${e.from}|${e.to}`, `${e.to}|${e.from}`]),
  );
  const joinable = pairs.filter(({ u, v }) => shared[u] === 0 && shared[v] === 0);
  return joinable.map(({ u, v, key }): Cand => {
    const span = Math.abs(rowOf(nodes, u) - rowOf(nodes, v));
    let score = span === 1 ? ADJACENT_SCORE : Math.max(1, SPAN_SCORE - span);
    score += endScore(nodes, partners, u, v) + endScore(nodes, partners, v, u);
    if (first.has(`${idOf(nodes, u)}|${idOf(nodes, v)}`)) score += FIRST;
    return { u, v, score, key };
  });
}

/** The ends of an edge, the upper first. */
const ends = (nodes: GridNodes, c: Cand): [number, number] =>
  rowOf(nodes, c.u) < rowOf(nodes, c.v) ? [c.u, c.v] : [c.v, c.u];

/** Takes the best candidate out of live: its score, and more for each end that continues a straight edge. */
function takeBest(nodes: GridNodes, live: Cand[], up: Uint8Array, down: Uint8Array): Cand {
  let best = -1;
  let bestScore = Number.NEGATIVE_INFINITY;
  live.forEach((c, k) => {
    const [hi, lo] = ends(nodes, c);
    const s = c.score + (up[hi] ? STRAIGHT_RUN_BONUS : 0) + (down[lo] ? STRAIGHT_RUN_BONUS : 0);
    if (s > bestScore) {
      best = k;
      bestScore = s;
    }
  });
  return live.splice(best, 1)[0] as Cand;
}

/** Joins the ends of an edge into one column, its passed layers kept empty, unless that clashes or widens the grid. */
function joinEdge(nodes: GridNodes, s: Classes, hi: number, lo: number, limit: number): boolean {
  const reserve: number[] = [];
  for (let r = rowOf(nodes, hi) + 1; r < rowOf(nodes, lo); r++) reserve.push(r);
  const saved = s.snapshot();
  const added: [number, number][] = [];
  const res = s.join(hi, lo);
  if (res === "clash" || (res === "same" && reserve.length === 0)) return false;
  const held = reserve.length === 0 || reserveRows(nodes, s, hi, reserve, added);
  if (held && s.pack().columns <= limit) return true;
  s.restore(saved);
  s.drop(added);
  return false;
}

/** Joins the candidates' ends best first, so long as the grid grows no wider than its widest layer. */
export function joinEdges(nodes: GridNodes, s: Classes, cands: Cand[]): void {
  const maxRow = Math.max(0, ...nodes.rows.map((l) => l.length));
  const limit = Math.max(maxRow, s.pack().columns) + SLACK;
  // A node with a straight edge above it (up) or below it (down).
  const up = new Uint8Array(s.n);
  const down = new Uint8Array(s.n);
  const live = [...cands];
  while (live.length > 0) {
    const [hi, lo] = ends(nodes, takeBest(nodes, live, up, down));
    if (!joinEdge(nodes, s, hi, lo, limit)) continue;
    down[hi] = 1;
    up[lo] = 1;
  }
}
