// Whether a line an edge is steered to is clear (DECISIONS.md, "An edge is steered by facts and never by
// coordinates"): of everything solid but its ends, of every text and label, of the runs of other edges, and of the canvas's edge.

import type { Point, Rect } from "../../core/geometry.ts";
import type { Edge } from "../../objects/edges/edge.ts";
import type { SceneEdge } from "../scene/scene.ts";

/** What edges are steered among: the drawn edges, their facts, what is solid by id, the texts, and every box by id. */
export interface World {
  edges: SceneEdge[];
  facts: Map<string, Edge>;
  /** What is solid and an edge goes round, by id: nodes and texts in cells. */
  nodes: Map<string, Rect>;
  /** The texts drawn but the edges' own, which an edge does not cross. */
  texts: Rect[];
  /** What an edge may pass or end at, by id, for what an edge passes. */
  objects: Map<string, Rect>;
}

/** What one edge is steered through: the world, the edge, and the edges whose runs it may lie on. */
export interface Steering {
  w: World;
  e: SceneEdge;
  kin: ReadonlySet<string>;
}

/** The distance below which two coordinates count as the same. */
export const EPS = 0.01;
/** How far apart two runs of one axis stay, one track pitch. */
const CLEAR = 12;
/** How near a steered run may come to the canvas's top and left edges. The code and its history give no reason for 8 px. */
const CANVAS_CLEAR = 8;
/** Whether the run a-b is horizontal. */
export const flat = (a: Point, b: Point) => Math.abs(a.y - b.y) < EPS;

function hitsRect(a: Point, b: Point, r: Rect): boolean {
  const x0 = Math.min(a.x, b.x);
  const x1 = Math.max(a.x, b.x);
  const y0 = Math.min(a.y, b.y);
  const y1 = Math.max(a.y, b.y);
  return x1 > r.x && x0 < r.x + r.w && y1 > r.y && y0 < r.y + r.h;
}

/** Two runs of one axis that lie on each other. */
function overlaps(a: Point, b: Point, c: Point, d: Point): boolean {
  if (flat(a, b) !== flat(c, d)) return false;
  const along = flat(a, b) ? "x" : "y";
  const across = flat(a, b) ? "y" : "x";
  if (Math.abs(a[across] - c[across]) >= CLEAR) return false;
  const lo = Math.max(Math.min(a[along], b[along]), Math.min(c[along], d[along]));
  const hi = Math.min(Math.max(a[along], b[along]), Math.max(c[along], d[along]));
  return hi - lo > EPS;
}

/** Whether the run a-b crosses a node or a text: any node but the edge's ends, or the inside of an end. */
function hitsNode({ w, e }: Steering, a: Point, b: Point): boolean {
  for (const [id, r] of w.nodes) {
    const end = id === e.from || id === e.to;
    const box = end ? { x: r.x + 1, y: r.y + 1, w: r.w - 2, h: r.h - 2 } : r;
    if (hitsRect(a, b, box)) return true;
  }
  return w.texts.some((r) => hitsRect(a, b, r));
}

/** Whether the run a-b crosses another edge's label, or lies on a run of another edge that is not its kin. */
function hitsEdge({ w, e, kin }: Steering, a: Point, b: Point): boolean {
  for (const o of w.edges) {
    if (o.label !== undefined && hitsRect(a, b, o.label.bbox) && o.id !== e.id) return true;
    if (o.id === e.id || kin.has(o.id)) continue;
    for (let k = 1; k < o.points.length; k++) {
      if (overlaps(a, b, o.points[k - 1] as Point, o.points[k] as Point)) return true;
    }
  }
  return false;
}

/** An edge clear of every node but its ends, every other edge but its kin, every label, and the canvas's edge. */
export function clear(s: Steering, points: Point[]): boolean {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1] as Point;
    const b = points[i] as Point;
    if (Math.min(a.x, b.x) < CANVAS_CLEAR || Math.min(a.y, b.y) < CANVAS_CLEAR) return false;
    if (hitsNode(s, a, b) || hitsEdge(s, a, b)) return false;
  }
  return true;
}
