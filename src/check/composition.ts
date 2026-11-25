// How the edges sit against each other and against the nodes, as three separate counts (specs/decisions, "Composition
// counts"). Each is a count of places, never a score: grafical adds nothing up and judges nothing.

import type { Point, Rect } from "../core/geometry.ts";
import { EPS, type Segment, segmentCrossesRect, segmentsOf } from "../core/geometry.ts";
import type { Scene, SceneEdge } from "../layout/scene.ts";
import { rectsOf } from "./boxes.ts";

/** Two runs of different edges closer than this, for longer than TIGHT_OVER, are tight: a track is 12 px. */
export const TRACK = 12;
const TIGHT_OVER = 100;
/** A label with less room than this on two or more sides is crowded. */
export const ROOM = 8;

export interface Tight {
  a: string;
  b: string;
  /** Where the two runs lie: the cross-axis position of the first, and the stretch they share along the axis. */
  at: number;
  lo: number;
  hi: number;
  vertical: boolean;
}

export interface Composition {
  /** The edges that cross the box of a group that holds neither of their ends, in id order, with those groups. */
  across: { id: string; groups: string[] }[];
  tight: Tight[];
  /** The edges whose label is crowded, with the label's box. */
  crowded: { id: string; rect: Rect }[];
}

const horizontal = (s: Segment) => Math.abs(s.a.y - s.b.y) < EPS;

/** The four sides of a box as runs, clockwise from its top-left corner. */
function edgesOf(r: Rect): Segment[] {
  const { x, y, w, h } = r;
  const p = [
    { x, y },
    { x: x + w, y },
    { x: x + w, y: y + h },
    { x, y: y + h },
  ];
  return p.map((a, i) => ({ a, b: p[(i + 1) % p.length] as { x: number; y: number } }));
}

/** True when a group holds an edge's end: the end is the group or a member, or lies inside its frame. */
function holds(
  rects: Map<string, Rect>,
  g: { id: string; rect: Rect; members: string[] },
  end: string,
): boolean {
  if (end === g.id || g.members.includes(end)) return true;
  const r = rects.get(end);
  return (
    r !== undefined &&
    r.x >= g.rect.x - EPS &&
    r.y >= g.rect.y - EPS &&
    r.x + r.w <= g.rect.x + g.rect.w + EPS &&
    r.y + r.h <= g.rect.y + g.rect.h + EPS
  );
}

/** The order of two things by their ids. */
function byId(a: { id: string }, b: { id: string }): number {
  if (a.id < b.id) return -1;
  if (a.id > b.id) return 1;
  return 0;
}

/** The edges that cross a group's border without either end in it, in id order, each with those groups. */
function acrossOf(scene: Scene): Composition["across"] {
  const rects = rectsOf(scene);
  const out: Composition["across"] = [];
  for (const e of scene.edges) {
    const segs = segmentsOf(e.points);
    const groups = (scene.groups ?? []).filter(
      (g) =>
        !holds(rects, g, e.from) &&
        !holds(rects, g, e.to) &&
        segs.some((s) => segmentCrossesRect(s, g.rect)),
    );
    if (groups.length > 0) out.push({ id: e.id, groups: groups.map((g) => g.id) });
  }
  return out.sort(byId);
}

/** A run of an edge. */
interface Run {
  id: string;
  s: Segment;
}

/** Two runs of different edges as a tight pair, when they lie side by side closer than a track for more than 100 px. */
function tightPair(p: Run, q: Run): Tight | undefined {
  const h = horizontal(p.s);
  if (h !== horizontal(q.s)) return undefined;
  const [pa, pb] = h ? [p.s.a.x, p.s.b.x] : [p.s.a.y, p.s.b.y];
  const [qa, qb] = h ? [q.s.a.x, q.s.b.x] : [q.s.a.y, q.s.b.y];
  const lo = Math.max(Math.min(pa, pb), Math.min(qa, qb));
  const hi = Math.min(Math.max(pa, pb), Math.max(qa, qb));
  const at = h ? p.s.a.y : p.s.a.x;
  const gap = Math.abs(at - (h ? q.s.a.y : q.s.a.x));
  if (hi - lo <= TIGHT_OVER || gap >= TRACK) return undefined;
  const [a, b] = p.id < q.id ? [p.id, q.id] : [q.id, p.id];
  return { a, b, at, lo, hi, vertical: !h };
}

/** Runs of two different edges, not of one bundle, that lie side by side closer than a track for more than 100 px. */
function tightOf(edges: SceneEdge[], sameBundle: (a: string, b: string) => boolean): Tight[] {
  const runs: Run[] = edges.flatMap((e) => segmentsOf(e.points).map((s) => ({ id: e.id, s })));
  const out: Tight[] = [];
  for (let i = 0; i < runs.length; i++) {
    const p = runs[i] as Run;
    for (let j = i + 1; j < runs.length; j++) {
      const q = runs[j] as Run;
      if (p.id === q.id || sameBundle(p.id, q.id)) continue;
      const pair = tightPair(p, q);
      if (pair !== undefined) out.push(pair);
    }
  }
  return out;
}

/** What a label's room is measured to: the sides of nodes, groups and bands, and the runs and labels of other edges. */
function obstaclesOf(own: string, scene: Scene): Segment[] {
  const obstacles: Segment[] = [];
  for (const n of scene.nodes) obstacles.push(...edgesOf(n.rect));
  for (const g of scene.groups ?? []) obstacles.push(...edgesOf(g.rect));
  for (const b of scene.bands ?? []) obstacles.push(...edgesOf(b.rect));
  for (const e of scene.edges) {
    if (e.id === own) continue;
    obstacles.push(...segmentsOf(e.points));
    if (e.label !== undefined) obstacles.push(...edgesOf(e.label.bbox));
  }
  return obstacles;
}

/** The room on each side of a label. */
interface Room {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** Narrows the room above and below a label to a horizontal run that faces it; a run through it leaves none. */
function narrowAcross(room: Room, label: Rect, s: Segment): void {
  const x0 = Math.min(s.a.x, s.b.x);
  const x1 = Math.max(s.a.x, s.b.x);
  const by = label.y + label.h;
  if (x1 <= label.x + EPS || x0 >= label.x + label.w - EPS) return;
  const y = s.a.y;
  if (y <= label.y + EPS) room.top = Math.min(room.top, label.y - y);
  else if (y >= by - EPS) room.bottom = Math.min(room.bottom, y - by);
  else {
    room.top = 0;
    room.bottom = 0;
  }
}

/** Narrows the room left and right of a label to a vertical run that faces it; a run through it leaves none. */
function narrowAlong(room: Room, label: Rect, s: Segment): void {
  const y0 = Math.min(s.a.y, s.b.y);
  const y1 = Math.max(s.a.y, s.b.y);
  const bx = label.x + label.w;
  if (y1 <= label.y + EPS || y0 >= label.y + label.h - EPS) return;
  const x = s.a.x;
  if (x <= label.x + EPS) room.left = Math.min(room.left, label.x - x);
  else if (x >= bx - EPS) room.right = Math.min(room.right, x - bx);
  else {
    room.left = 0;
    room.right = 0;
  }
}

/** The room on each side of a label: the distance to the nearest facing edge, node, group or band border, or label. */
function roomsOf(label: Rect, own: string, scene: Scene): number[] {
  const far = Number.POSITIVE_INFINITY;
  const room: Room = { top: far, bottom: far, left: far, right: far };
  for (const s of obstaclesOf(own, scene)) {
    if (horizontal(s)) narrowAcross(room, label, s);
    else narrowAlong(room, label, s);
  }
  return [room.top, room.bottom, room.left, room.right];
}

export interface Gutter {
  above: string;
  below: string;
  /** Edges that run in the gutter, even only through it. */
  edges: number;
  crossings: number;
  tight: number;
  crowded: number;
}

/**
 * What lies between two neighbouring layers, from the bottom of the nodes above to the top of the nodes below
 * (specs/decisions, "Composition counts"): the edges with a run in it, the crossings, the tight pairs and the crowded
 * labels. An edge's run that only passes through counts.
 */
export function gutterOf(
  [y0, y1]: [number, number],
  scene: Scene,
  comp: Composition,
  crossings: Point[],
): Omit<Gutter, "above" | "below"> {
  const inside = (lo: number, hi: number) => hi > y0 + EPS && lo < y1 - EPS;
  const edgeCount = scene.edges.filter((e) =>
    segmentsOf(e.points).some((s) => inside(Math.min(s.a.y, s.b.y), Math.max(s.a.y, s.b.y))),
  ).length;
  return {
    edges: edgeCount,
    crossings: crossings.filter((p) => p.y > y0 + EPS && p.y < y1 - EPS).length,
    tight: comp.tight.filter((t) => (t.vertical ? inside(t.lo, t.hi) : inside(t.at, t.at))).length,
    crowded: comp.crowded.filter(
      (c) => c.rect.y + c.rect.h / 2 > y0 && c.rect.y + c.rect.h / 2 < y1,
    ).length,
  };
}

/**
 * The places behind the three composition counts: the edges across a group's border, the tight pairs of runs, and the
 * crowded labels, those with under ROOM of room on two or more sides. `sameBundle` tells the edges of one bundle.
 */
export function composition(
  scene: Scene,
  sameBundle: (a: string, b: string) => boolean,
): Composition {
  const crowded: Composition["crowded"] = [];
  for (const e of scene.edges) {
    if (e.label === undefined) continue;
    const rect = e.label.bbox;
    if (roomsOf(rect, e.id, scene).filter((r) => r < ROOM).length >= 2)
      crowded.push({ id: e.id, rect });
  }
  return { across: acrossOf(scene), tight: tightOf(scene.edges, sameBundle), crowded };
}
