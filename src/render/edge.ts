import type { Point, Rect } from "../core/geometry.ts";
import type { Scene, SceneEdge, SceneNode } from "../layout/scene.ts";
import { thingsOf } from "../layout/things.ts";
import { dashAttr, num } from "../shapes/draw.ts";
import { SHAPES } from "../shapes/index.ts";
import { edgePaint, hasHead, type OwnTypes, type Paint, strokeLook } from "../theme/paint.ts";
import type { Behind } from "./behind.ts";
import { drawEdgeLabel } from "./label.ts";

/** The head is a small filled triangle with its tip at `tip`, pointing along `dir`. */
export function arrowHead(
  tip: Point,
  from: Point,
  fill: string,
  size: { length: number; halfWidth: number },
): { d: string; base: Point } | undefined {
  const dx = tip.x - from.x;
  const dy = tip.y - from.y;
  const len = Math.hypot(dx, dy);
  if (len === 0) return undefined;
  const ux = dx / len;
  const uy = dy / len;
  const l = Math.min(size.length, len);
  const bx = tip.x - ux * l;
  const by = tip.y - uy * l;
  const h = size.halfWidth;
  return {
    d:
      `<path d="M${num(tip.x)} ${num(tip.y)}L${num(bx - uy * h)} ${num(by + ux * h)}` +
      `L${num(bx + uy * h)} ${num(by - ux * h)}Z" fill="${fill}"/>`,
    base: { x: bx, y: by },
  };
}

/** Drops repeated points and points in the middle of a straight run. */
function simplify(points: Point[]): Point[] {
  const out: Point[] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (last && last.x === p.x && last.y === p.y) continue;
    out.push({ x: p.x, y: p.y });
  }
  for (let i = out.length - 2; i > 0; i--) {
    const a = out[i - 1] as Point;
    const b = out[i] as Point;
    const c = out[i + 1] as Point;
    if ((a.x === b.x && b.x === c.x) || (a.y === b.y && b.y === c.y)) out.splice(i, 1);
  }
  return out;
}

/** Radius of the hop an edge makes over another where the two cross (specs/decisions, "Edges meet any side"). */
const HOP = 4;

/** The x where one horizontal stretch of an edge, at y, crosses another edge's vertical stretch. */
interface Hop {
  y: number;
  xs: number[];
}

/**
 * Where each edge's horizontal stretches cross another edge's vertical one (specs/decisions, "Edges meet any side").
 * The horizontal edge hops there, so that a crossing never reads as a join.
 */
function hopsOf(edges: SceneEdge[]): Map<string, Hop[]> {
  const across: { id: string; y: number; lo: number; hi: number }[] = [];
  const down: { id: string; x: number; lo: number; hi: number }[] = [];
  for (const e of edges) {
    const pts = simplify(e.points);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1] as Point;
      const b = pts[i] as Point;
      if (a.x === b.x)
        down.push({ id: e.id, x: a.x, lo: Math.min(a.y, b.y), hi: Math.max(a.y, b.y) });
      else if (a.y === b.y)
        across.push({ id: e.id, y: a.y, lo: Math.min(a.x, b.x), hi: Math.max(a.x, b.x) });
    }
  }
  const out = new Map<string, Hop[]>();
  for (const h of across) {
    const xs = down
      .filter((v) => v.id !== h.id && v.x > h.lo && v.x < h.hi && h.y > v.lo && h.y < v.hi)
      .map((v) => v.x);
    if (xs.length === 0) continue;
    const list = out.get(h.id) ?? [];
    list.push({ y: h.y, xs: [...new Set(xs)].sort((a, b) => a - b) });
    out.set(h.id, list);
  }
  return out;
}

/**
 * A straight run of a route, hopping over the crossings on it. Crossings closer
 * than a hop share one wider hop, and a crossing too near the run's ends for a
 * hop is drawn plain.
 */
function straight(from: Point, to: Point, hops: Hop[]): string {
  const end = `L${num(to.x)} ${num(to.y)}`;
  const on = from.y === to.y ? hops.find((h) => h.y === from.y) : undefined;
  if (on === undefined) return end;
  const dir = Math.sign(to.x - from.x);
  const xs = on.xs
    .filter((x) => (x - from.x) * dir > HOP + 1 && (to.x - x) * dir > HOP + 1)
    .sort((a, b) => (a - b) * dir);
  let d = "";
  for (let k = 0; k < xs.length; ) {
    let last = k;
    while (
      last + 1 < xs.length &&
      Math.abs((xs[last + 1] as number) - (xs[last] as number)) < 2 * HOP + 2
    )
      last++;
    const a = (xs[k] as number) - dir * HOP;
    const b = (xs[last] as number) + dir * HOP;
    // Over the top: clockwise when running right, anticlockwise when running left.
    d += `L${num(a)} ${num(from.y)}A${num(Math.abs(b - a) / 2)} ${num(HOP)} 0 0 ${dir > 0 ? 1 : 0} ${num(b)} ${num(from.y)}`;
    k = last + 1;
  }
  return d + end;
}

/** What a curved corner keeps clear of: what is solid, the texts, and every line. */
interface Room {
  boxes: Rect[];
  edges: { id: string; a: Point; b: Point }[];
}

/** Least distance a curved corner keeps from a node, a label or another edge (specs/decisions, "Edges meet any side"). */
const CURVE_CLEAR = 4;

/** The least length two stretches must run side by side, in px, before they count as running along each other. */
const MIN_OVERLAP = 0.5;

/** Whether the stretch a-b runs along the stretch c-d for some length. */
function sameStretch(a: Point, b: Point, c: Point, d: Point): boolean {
  if (a.x === b.x && c.x === d.x && a.x === c.x)
    return (
      Math.min(Math.max(a.y, b.y), Math.max(c.y, d.y)) -
        Math.max(Math.min(a.y, b.y), Math.min(c.y, d.y)) >
      MIN_OVERLAP
    );
  if (a.y === b.y && c.y === d.y && a.y === c.y)
    return (
      Math.min(Math.max(a.x, b.x), Math.max(c.x, d.x)) -
        Math.max(Math.min(a.x, b.x), Math.min(c.x, d.x)) >
      MIN_OVERLAP
    );
  return false;
}

/** The corner of a route that is being rounded: the edge it belongs to, the point and the points before and after it. */
interface Corner {
  id: string;
  prev: Point;
  p: Point;
  next: Point;
}

/** How many equal parts the curve of a corner is cut into, to check the points between them against what lies near. */
const CURVE_STEPS = 4;

/** The point at fraction t along the quadratic curve from a to b with control point p. */
function curveAt(a: Point, p: Point, b: Point, t: number): Point {
  const u = 1 - t;
  return {
    x: u * u * a.x + 2 * u * t * p.x + t * t * b.x,
    y: u * u * a.y + 2 * u * t * p.y + t * t * b.y,
  };
}

/** Whether a point lies within the clearance of a box, or inside it. */
function nearBox(q: Point, r: Rect): boolean {
  return (
    q.x > r.x - CURVE_CLEAR &&
    q.x < r.x + r.w + CURVE_CLEAR &&
    q.y > r.y - CURVE_CLEAR &&
    q.y < r.y + r.h + CURVE_CLEAR
  );
}

/** Whether a point lies within the clearance of a straight stretch. */
function nearStretch(q: Point, l: { a: Point; b: Point }): boolean {
  const x = Math.min(Math.max(q.x, Math.min(l.a.x, l.b.x)), Math.max(l.a.x, l.b.x));
  const y = Math.min(Math.max(q.y, Math.min(l.a.y, l.b.y)), Math.max(l.a.y, l.b.y));
  return Math.hypot(q.x - x, q.y - y) < CURVE_CLEAR;
}

/**
 * Whether the corner rounded from a to b keeps clear of every node, label and
 * edge, except the edges that run along its own two stretches, such as a trunk's.
 */
function clearCorner(corner: Corner, a: Point, b: Point, room: Room): boolean {
  const { id, prev, p, next } = corner;
  const own = (l: { a: Point; b: Point }) =>
    sameStretch(l.a, l.b, prev, p) || sameStretch(l.a, l.b, p, next);
  for (let k = 1; k < CURVE_STEPS; k++) {
    const q = curveAt(a, p, b, k / CURVE_STEPS);
    if (room.boxes.some((r) => nearBox(q, r))) return false;
    if (room.edges.some((l) => l.id !== id && !own(l) && nearStretch(q, l))) return false;
  }
  return true;
}

/**
 * A route as a path with corners rounded by a quadratic curve, hopping over
 * crossings. In the curved style a corner is as round as half of each of its two
 * stretches, halved while it would come near a node, a label or another edge, and
 * never less round than the orthogonal style (specs/decisions, "Edges meet any side").
 */
function roundedPath(pts: Point[], P: Paint, hops: Hop[] = [], room?: Room, id = ""): string {
  const first = pts[0] as Point;
  let d = `M${num(first.x)} ${num(first.y)}`;
  let at = first;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i] as Point;
    const prev = pts[i - 1] as Point;
    const next = pts[i + 1];
    if (!next) {
      d += straight(at, p, hops);
      break;
    }
    const inLen = Math.hypot(p.x - prev.x, p.y - prev.y);
    const outLen = Math.hypot(next.x - p.x, next.y - p.y);
    const ends = (r: number): [Point, Point] => [
      { x: p.x - ((p.x - prev.x) / inLen) * r, y: p.y - ((p.y - prev.y) / inLen) * r },
      { x: p.x + ((next.x - p.x) / outLen) * r, y: p.y + ((next.y - p.y) / outLen) * r },
    ];
    let r = Math.min(P.edge.cornerRadius, inLen / 2, outLen / 2);
    if (room !== undefined) {
      let round = Math.min(inLen / 2, outLen / 2);
      while (round > r && !clearCorner({ id, prev, p, next }, ...ends(round), room)) round /= 2;
      if (round > r) r = round;
    }
    const [{ x: ax, y: ay }, { x: bx, y: by }] = ends(r);
    d += `${straight(at, { x: ax, y: ay }, hops)}Q${num(p.x)} ${num(p.y)} ${num(bx)} ${num(by)}`;
    at = { x: bx, y: by };
  }
  return d;
}

/** Whether p lies on the route. */
function onRoute(pts: Point[], p: Point): boolean {
  return pts.some((a, i) => {
    const b = pts[i + 1];
    if (b === undefined) return false;
    if (a.x === b.x) return p.x === a.x && p.y >= Math.min(a.y, b.y) && p.y <= Math.max(a.y, b.y);
    return p.y === a.y && p.x >= Math.min(a.x, b.x) && p.x <= Math.max(a.x, b.x);
  });
}

/** Whether the straight stretch s-t runs along the route for some length. */
function alongRoute(pts: Point[], s: Point, t: Point): boolean {
  return pts.some((a, i) => {
    const b = pts[i + 1];
    return b !== undefined && sameStretch(a, b, s, t);
  });
}

/**
 * Where an edge leaves another it ran along, or joins one: a merge on purpose,
 * such as the branch of a trunk, which a dot marks (specs/decisions, "Edges meet any side").
 */
function joinsOf(edges: SceneEdge[]): { at: Point; edge: SceneEdge }[] {
  const routes = edges.map((e) => ({ e, pts: simplify(e.points) }));
  const out = new Map<string, { at: Point; edge: SceneEdge }>();
  for (const b of routes) {
    for (let i = 1; i < b.pts.length - 1; i++) {
      const p = b.pts[i] as Point;
      const before = b.pts[i - 1] as Point;
      const after = b.pts[i + 1] as Point;
      for (const a of routes) {
        if (a === b || !onRoute(a.pts, p)) continue;
        if (alongRoute(a.pts, before, p) !== alongRoute(a.pts, p, after))
          out.set(`${p.x},${p.y}`, { at: p, edge: b.e });
      }
    }
  }
  return [...out.values()];
}

/** Moves a route's end from its node's side onto the drawn outline (specs/decisions, "Every layered diagram type"). */
function ontoOutline(end: Point, next: Point, n: SceneNode | undefined): Point {
  return n === undefined ? end : SHAPES[n.shape].meet(n.rect, end, next);
}

/** The stroke and dash an edge is drawn in: its type's, with the colour of its own look where it has one. */
function kindLook(e: SceneEdge, types: OwnTypes, P: Paint): { stroke: string; dash?: string } {
  const base: { stroke: string; dash?: string } = edgePaint(P, types, e.type);
  return e.look?.color === undefined ? base : { ...base, stroke: e.look.color };
}

/**
 * The arrowheads of a route, and the route cut back to their bases: its end takes the head of its kind where `drawn`
 * says the kind has one, and a two-way edge gets a second head at its start (specs/decisions, "Edges meet any side").
 */
function arrowHeads(
  e: SceneEdge & { drawn: boolean },
  pts: Point[],
  stroke: string,
  size: { length: number; halfWidth: number },
): { head?: { d: string }; tail?: { d: string } } {
  const head = e.drawn
    ? arrowHead(pts[pts.length - 1] as Point, pts[pts.length - 2] as Point, stroke, size)
    : undefined;
  if (head) pts[pts.length - 1] = head.base;
  const tail =
    e.both === true && e.drawn
      ? arrowHead(pts[0] as Point, pts[1] as Point, stroke, size)
      : undefined;
  if (tail) pts[0] = tail.base;
  return { ...(head ? { head } : {}), ...(tail ? { tail } : {}) };
}

/** The edge stops at the arrowhead's base, if its kind has one (DESIGNS.md, "Looks are free, while shape and dash follow the type", specs/decisions, "Edges meet any side"). */
function edgeShapes(
  e: SceneEdge,
  scene: { nodes: Map<string, SceneNode>; types: OwnTypes },
  P: Paint,
  hops: Hop[] = [],
  room?: Room,
): string[] {
  const { nodes, types } = scene;
  const kind = kindLook(e, types, P);
  const look = strokeLook(e.width, P);
  const pts = simplify(e.points);
  if (pts.length < 2) return [];
  pts[0] = ontoOutline(pts[0] as Point, pts[1] as Point, nodes.get(e.from));
  const last = pts.length - 1;
  pts[last] = ontoOutline(pts[last] as Point, pts[last - 1] as Point, nodes.get(e.to));
  const drawn = hasHead(P, types, e.type);
  const { head, tail } = arrowHeads({ ...e, drawn }, pts, kind.stroke, look.arrow);
  const out = [
    `<path d="${roundedPath(pts, P, hops, room, e.id)}" fill="none" stroke="${kind.stroke}" stroke-width="${num(look.strokeWidth)}"${dashAttr(kind.dash)}/>`,
  ];
  if (head) out.push(head.d);
  if (tail) out.push(tail.d);
  return out;
}

/**
 * What the curved corners of the scene's edges keep clear of, by which of the five things each is: everything solid,
 * every text, and every line. A frame's border and a wall's space are crossed by the edges themselves.
 */
function roomOf(scene: Scene): Room {
  const all = thingsOf(scene);
  return {
    boxes: all.filter((t) => t.what === "solid" || t.what === "text").map((t) => t.rect),
    edges: all.flatMap((t) =>
      (t.pieces ?? []).flatMap((piece) => {
        const pts = simplify(piece);
        return pts.slice(1).map((b, i) => ({ id: t.id, a: pts[i] as Point, b }));
      }),
    ),
  };
}

/** The edges, each with its label, over what lies behind them. */
export function drawEdges(scene: Scene, P: Paint, behindAt: Behind): string[] {
  const out: string[] = [];
  const byId = new Map(scene.nodes.map((n) => [n.id, n]));
  const hops = hopsOf(scene.edges);
  const room = scene.lines === "round" ? roomOf(scene) : undefined;
  for (const e of scene.edges) {
    const drawn = { nodes: byId, types: scene.types };
    out.push(...edgeShapes(e, drawn, P, hops.get(e.id), room), ...drawEdgeLabel(e, P, behindAt));
  }
  return out;
}

/** What a merge dot's radius adds to the stroke width of the edge that joins, in px, so that the dot stands out from the line. */
const JOIN_DOT_EXTRA = 1.5;

/** The dots where edges merge. */
export function drawJoins(scene: Scene, P: Paint): string[] {
  const out: string[] = [];
  for (const j of joinsOf(scene.edges)) {
    const r = strokeLook(j.edge.width, P).strokeWidth + JOIN_DOT_EXTRA;
    out.push(
      `<circle cx="${num(j.at.x)}" cy="${num(j.at.y)}" r="${num(r)}" fill="${edgePaint(P, scene.types, j.edge.type).stroke}"/>`,
    );
  }
  return out;
}
