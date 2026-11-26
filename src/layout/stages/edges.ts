import type { Point, Rect } from "../../core/geometry.ts";
import { copyOwn } from "../../objects/file/style-attributes.ts";
import { builtInType } from "../../objects/type.ts";
import { type Looking, lookOf } from "../../theme/look.ts";
import { edgeWidth } from "../../theme/paint.ts";
import { segmentHits } from "../base/rects.ts";
import { ROUTE } from "../base/sizes.ts";
import { cutRoute, straightIntoBand } from "../route/ends.ts";
import type { SceneBand, SceneEdge } from "../scene.ts";
import {
  type Edge,
  type EdgeWork,
  endBoxes,
  gutterNames,
  insideOf,
  labelEdge,
  type Noded,
  type Plan,
  widen,
} from "./edge-label.ts";

/**
 * How near a run across may pass the end of a straight line into a band, and still count as in its way. The code
 * and its history give no reason for 1 px.
 */
const RUN_TOUCH = 1;

/**
 * The bars among the bands. A bar is one thing across the picture, as a node is: no label lies on it, though an edge
 * may pass it (specs/decisions, "A layer with no node as one bar").
 */
const barRects = (bands: SceneBand[]): Rect[] =>
  bands.filter((b) => b.bar === true).map((b) => b.rect);

/** The scene's edges, their labels and badges. */
export function edges(c: Noded) {
  // What a label moved off a cut route must keep clear of: nodes, edges, other labels and text.
  const labelAt = new Map<string, Rect>();
  for (const [id, a] of c.assembled) if (a.label !== undefined) labelAt.set(id, a.label);
  const captions: Rect[] = [
    ...c.sceneGroups.flatMap((g) => [g.label.bbox, ...(g.sublabel ? [g.sublabel.bbox] : [])]),
    ...c.sceneBands.flatMap((b) => (b.label === undefined ? [] : [b.label.bbox])),
    ...c.sceneLanes.map((x) => x.head),
    ...c.sceneHeadings.map((h) => h.label.bbox),
    ...c.sceneTexts.map((x) => x.rect),
  ];
  const solid: Rect[] = [
    ...c.sceneNodes.map((n) => n.rect),
    ...barRects(c.sceneBands),
    ...captions,
  ];
  const w: EdgeWork = {
    c,
    captions,
    solid,
    labelAt,
    routes: cutRoutes(c),
    planOf: new Map(c.routing.plans.map((p) => [p.edge.id, p])),
  };
  intoBands(w);
  const sceneEdges: SceneEdge[] = c.d.edges.flatMap((e) => sceneEdge(w, e) ?? []);
  return { ...c, captions, solid, insideOf: (id: string) => insideOf(c, id), sceneEdges };
}

/** Each edge's route, stopped at the box of a container it ends at. */
function cutRoutes(c: Noded): Map<string, Point[]> {
  const routes = new Map<string, Point[]>();
  for (const e of c.d.edges) {
    const a = c.assembled.get(e.id);
    if (a === undefined) continue;
    let points = a.points;
    const { to, from } = endBoxes(c, e.id);
    if (to !== undefined) points = cutRoute(points, to, "end");
    if (from !== undefined) points = cutRoute(points, from, "start");
    routes.set(e.id, points);
  }
  return routes;
}

/** An edge that meets a band across layers runs straight into it where it can. */
function intoBands(w: EdgeWork): void {
  const { c, routes } = w;
  for (const e of c.d.edges) {
    const plan = c.ends.ends.get(e.id);
    let points = routes.get(e.id);
    if (plan === undefined || points === undefined) continue;
    for (const [end, at] of [
      [plan.to, "end"],
      [plan.from, "start"],
    ] as const) {
      const band = end?.kind === "layer" && end.across ? c.boxOf.get(end.id) : undefined;
      if (band !== undefined) points = straightIntoBand(points, band, at, runClear(w, e.id));
    }
    routes.set(e.id, points);
  }
}

/**
 * Whether a straight run from a to b of edge id is clear: of every node and text, of the router's label slots, and of
 * every other edge.
 */
const runClear = (w: EdgeWork, id: string) => (a: Point, b: Point) =>
  !inTheWay(w, id, a, b) &&
  ![...w.routes].some(([other, pts]) => other !== id && runsNear(pts, a, b));

/** Whether a node, a text or another edge's label slot lies in the way of the run from a to b of edge id. */
function inTheWay(w: EdgeWork, id: string, a: Point, b: Point): boolean {
  const { c } = w;
  // The edge starts at its own end node; every other node and text is in its way.
  const real = c.factsById.get(id);
  const own = new Set([real?.from, real?.to]);
  const inWay = [...c.sceneNodes.filter((n) => !own.has(n.id)).map((n) => n.rect), ...w.captions];
  if (inWay.some((r) => segmentHits(a, b, widen(r, ROUTE.labelClear)))) return true;
  for (const [other, o] of c.assembled) {
    if (
      other !== id &&
      o.label !== undefined &&
      segmentHits(a, b, widen(o.label, ROUTE.labelClear))
    ) {
      return true;
    }
  }
  return false;
}

/** Whether a route crosses the run up or down from a to b, or runs beside it nearer than routes keep apart. */
function runsNear(pts: Point[], a: Point, b: Point): boolean {
  const y0 = Math.min(a.y, b.y);
  const y1 = Math.max(a.y, b.y);
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1] as Point;
    const q = pts[i] as Point;
    if (p.y === q.y) {
      const across = a.x > Math.min(p.x, q.x) - RUN_TOUCH && a.x < Math.max(p.x, q.x) + RUN_TOUCH;
      if (across && p.y > y0 - RUN_TOUCH && p.y < y1 + RUN_TOUCH) return true;
    } else if (Math.abs(p.x - a.x) < ROUTE.runSeparation) {
      if (Math.min(Math.max(p.y, q.y), y1) - Math.max(Math.min(p.y, q.y), y0) > 0) return true;
    }
  }
  return false;
}

/** The look of an edge's label: its own style and look, over the paint every label has. */
function labelLookOf(c: Noded, e: Edge) {
  const label = c.labels.get(e.id);
  if (label === undefined) return lookOf(c.d, undefined);
  const held: Looking = { id: e.id };
  copyOwn("label", label, held);
  if (label.style !== undefined) held.style = [...label.style];
  return lookOf(c.d, held);
}

/** The sides the agent stated for an edge's ends that the router could not keep. */
function unmetSides(e: Edge, routed: Plan | undefined): NonNullable<SceneEdge["unmet"]> {
  if (routed === undefined) return [];
  return [
    ...(e.out !== undefined && e.out !== routed.srcSide
      ? [{ end: "out" as const, stated: e.out, drawn: routed.srcSide }]
      : []),
    ...(e.in !== undefined && e.in !== routed.dstSide
      ? [{ end: "in" as const, stated: e.in, drawn: routed.dstSide }]
      : []),
  ];
}

/** An edge as drawn, before its label: its real ends, its route and its looks. */
function drawnEdge(c: Noded, e: Edge, points: Point[]): SceneEdge {
  // The scene names the edge's real ends.
  const real = c.factsById.get(e.id) ?? e;
  const edge: SceneEdge = {
    id: e.id,
    from: real.from,
    to: real.to,
    kind: builtInType(c.d.types, e.type),
    points,
  };
  const edgeLook = lookOf(c.d, real, c.facts.edges);
  if (edgeLook !== undefined) edge.look = edgeLook;
  const labelLook = labelLookOf(c, e);
  if (labelLook !== undefined) edge.labelLook = labelLook;
  if (e.both === true) edge.both = true;
  return edge;
}

/** Marks on an edge the sides it could not keep, the gutters too full for its label, and a width of its own. */
function markTrouble(w: EdgeWork, e: Edge, edge: SceneEdge): void {
  const { c } = w;
  const unmet = unmetSides(e, w.planOf.get(e.id));
  if (unmet.length > 0) edge.unmet = unmet;
  const blocked = c.routing.blocked.get(e.id);
  if (blocked !== undefined) edge.blocked = gutterNames(c, blocked);
  const width = edgeWidth(e, c.theme.paint);
  if (width !== undefined && width !== c.theme.paint.edge.strokeWidth) edge.width = width;
}

/** One edge of the scene, with its look, what it could not keep, and its label and badge. */
function sceneEdge(w: EdgeWork, e: Edge): SceneEdge | undefined {
  const { c } = w;
  const a = c.assembled.get(e.id);
  const points = w.routes.get(e.id);
  if (a === undefined || points === undefined) return undefined;
  const edge = drawnEdge(c, e, points);
  markTrouble(w, e, edge);
  const label = c.labels.get(e.id)?.text;
  const text = label === "" ? undefined : label;
  if (a.label !== undefined && (text !== undefined || e.number !== undefined) && c.withText) {
    labelEdge(w, { e, edge, slot: a.label, routed: a.points, points, text });
  }
  return edge;
}
