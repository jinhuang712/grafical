// The edges of a picture: each as a path with its arrowheads and its label, and the dots where edges merge.

import type { Point } from "../core/geometry.ts";
import type { Scene, SceneEdge, SceneNode } from "../layout/scene/scene.ts";
import { thingsOf } from "../layout/scene/things.ts";
import { dashAttr, num } from "../shapes/draw.ts";
import { SHAPES } from "../shapes/index.ts";
import { edgePaint, hasHead, type OwnTypes, type Paint, strokeLook } from "../theme/paint.ts";
import type { Behind } from "./behind.ts";
import { type Room, sameStretch } from "./edge-curve.ts";
import { type Hop, hopsOf, roundedPath, simplify } from "./edge-path.ts";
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
 * such as the branch of a trunk, which a dot marks (DECISIONS.md, "Edges meet any side").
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

/** Moves a route's end from its node's side onto the drawn outline (DECISIONS.md, "Every layered diagram type"). */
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
 * says the kind has one, and a two-way edge gets a second head at its start (DECISIONS.md, "Edges meet any side").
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

/** The edge stops at the arrowhead's base, if its kind has one (DESIGNS.md, "Looks are free, while shape and dash follow the type", DECISIONS.md, "Edges meet any side"). */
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
