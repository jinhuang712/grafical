import type { Point, Rect, SceneBand, SceneEdge } from "../../scene.ts";
import { ROUTE, STEP, WALL } from "../../theme/geometry.ts";
import { edgeWidth, hasHead, strokeLook } from "../../theme/paint.ts";
import { besideRoute, centred, ontoEdge, overlaps, segmentHits } from "../compose.ts";
import { cutRoute, straightIntoBand } from "../ends.ts";
import { stepPlace } from "../seat/badge.ts";
import { numberBadge } from "../seat/note.ts";
import { lookOf } from "../space.ts";
import { alignedIn, placeLine, placeLines } from "../text.ts";
import type { nodes } from "./scene.ts";

/**
 * The bars among the bands. A bar is one thing across the picture, as a node is: no label lies on it, though an edge
 * may pass it (specs/decisions, "A layer with no node as one bar").
 */
const barRects = (bands: SceneBand[]): Rect[] =>
  bands.filter((b) => b.bar === true).map((b) => b.rect);

/** The scene's edges, their labels and badges. */
export function edges(c: ReturnType<typeof nodes>) {
  const {
    theme,
    T,
    ends,
    d,
    labelStyle,
    labelMetrics,
    layers,
    routing,
    wallsAt,
    wallTops,
    sceneTexts,
    assembled,
    sceneGroups,
    sceneBands,
    sceneLanes,
    sceneHeadings,
    boxOf,
    factsById,
    sceneNodes,
    facts,
    m,
    withText,
  } = c;
  // What a label moved off a cut route must keep clear of: nodes, edges, other labels and text.
  const labelAt = new Map<string, Rect>();
  for (const [id, a] of assembled) if (a.label !== undefined) labelAt.set(id, a.label);
  const captions: Rect[] = [
    ...sceneGroups.flatMap((g) => [g.label.bbox, ...(g.sublabel ? [g.sublabel.bbox] : [])]),
    ...sceneBands.flatMap((b) => (b.label === undefined ? [] : [b.label.bbox])),
    ...sceneLanes.map((x) => x.head),
    ...sceneHeadings.map((h) => h.label.bbox),
    ...sceneTexts.map((x) => x.rect),
  ];
  const solid: Rect[] = [...sceneNodes.map((n) => n.rect), ...barRects(sceneBands), ...captions];
  const clearOf = (id: string) => (r: Rect) => {
    const pad = ROUTE.labelClear / 2;
    const wide = { x: r.x - pad, y: r.y - pad, w: r.w + 2 * pad, h: r.h + 2 * pad };
    if (solid.some((s) => overlaps(wide, s))) return false;
    // The border of a group or a band is an edge: the label lies wholly inside the box or
    // wholly outside it.
    const within = (b: Rect) =>
      wide.x >= b.x &&
      wide.x + wide.w <= b.x + b.w &&
      wide.y >= b.y &&
      wide.y + wide.h <= b.y + b.h;
    const borders = [...sceneGroups, ...sceneBands].map((x) => x.rect);
    if (borders.some((b) => overlaps(wide, b) && !within(b))) return false;
    for (const [other, l] of labelAt) if (other !== id && overlaps(wide, l)) return false;
    // A label still to come stands where the gutter seated it.
    for (const [other, a] of assembled) {
      if (other === id || labelAt.has(other) || a.label === undefined) continue;
      if (overlaps(wide, a.label)) return false;
    }
    // Clear of every other edge as routed, and as drawn: an edge that meets a band may
    // since run straight on into it.
    for (const [other, a] of assembled) {
      if (other === id) continue;
      for (const pts of [a.points, routes.get(other) ?? []]) {
        for (let i = 1; i < pts.length; i++) {
          if (segmentHits(pts[i - 1] as Point, pts[i] as Point, wide)) return false;
        }
      }
    }
    return true;
  };

  // A container end's route stops at its box.
  const routes = new Map<string, Point[]>();
  for (const e of d.edges) {
    const a = assembled.get(e.id);
    if (a === undefined) continue;
    let points = a.points;
    const plan = ends.ends.get(e.id);
    const toBox = plan?.to === undefined ? undefined : boxOf.get(plan.to.id);
    const fromBox = plan?.from === undefined ? undefined : boxOf.get(plan.from.id);
    if (toBox !== undefined) points = cutRoute(points, toBox, "end");
    if (fromBox !== undefined) points = cutRoute(points, fromBox, "start");
    routes.set(e.id, points);
  }
  // An edge that meets a band across layers runs straight into it where it can: clear of
  // every node and text, of the router's label slots, and of every other edge.
  const edgeClear = (id: string) => (a: Point, b: Point) => {
    const pad = (r: Rect, p: number) => ({
      x: r.x - p,
      y: r.y - p,
      w: r.w + 2 * p,
      h: r.h + 2 * p,
    });
    // The edge starts at its own end node; every other node and text is in its way.
    const real = factsById.get(id);
    const own = new Set([real?.from, real?.to]);
    const inWay = [...sceneNodes.filter((n) => !own.has(n.id)).map((n) => n.rect), ...captions];
    if (inWay.some((r) => segmentHits(a, b, pad(r, ROUTE.labelClear)))) return false;
    for (const [other, o] of assembled) {
      if (
        other !== id &&
        o.label !== undefined &&
        segmentHits(a, b, pad(o.label, ROUTE.labelClear))
      )
        return false;
    }
    const y0 = Math.min(a.y, b.y);
    const y1 = Math.max(a.y, b.y);
    for (const [other, pts] of routes) {
      if (other === id) continue;
      for (let i = 1; i < pts.length; i++) {
        const p = pts[i - 1] as Point;
        const q = pts[i] as Point;
        if (p.y === q.y) {
          const across = a.x > Math.min(p.x, q.x) - 1 && a.x < Math.max(p.x, q.x) + 1;
          if (across && p.y > y0 - 1 && p.y < y1 + 1) return false;
        } else if (Math.abs(p.x - a.x) < ROUTE.runSeparation) {
          if (Math.min(Math.max(p.y, q.y), y1) - Math.max(Math.min(p.y, q.y), y0) > 0) return false;
        }
      }
    }
    return true;
  };
  for (const e of d.edges) {
    const plan = ends.ends.get(e.id);
    let points = routes.get(e.id);
    if (plan === undefined || points === undefined) continue;
    for (const [end, at] of [
      [plan.to, "end"],
      [plan.from, "start"],
    ] as const) {
      const band = end?.kind === "layer" && end.across ? boxOf.get(end.id) : undefined;
      if (band !== undefined) points = straightIntoBand(points, band, at, edgeClear(e.id));
    }
    routes.set(e.id, points);
  }

  // Which ends of an edge meet a group, a layer or a lane it ends at (specs/decisions, "Step badges ride the edge").
  const insideOf = (id: string) => {
    const plan = ends.ends.get(id);
    return { start: plan?.from !== undefined, end: plan?.to !== undefined };
  };
  /** Gutters as a refusal names them: the layers above and below each. */
  const gutterNames = (gs: number[]) =>
    gs.map((g) => `${layers[g]?.id ?? "-"}/${layers[g + 1]?.id ?? "-"}`);
  const planOf = new Map(routing.plans.map((p) => [p.edge.id, p]));
  const holds = (b: Rect, r: Rect) =>
    r.x >= b.x && r.x + r.w <= b.x + b.w && r.y >= b.y && r.y + r.h <= b.y + b.h;
  const inWall = (r: Rect) =>
    [...wallTops].some(([g, y]) => r.y < y + wallsAt(g) * WALL.space && r.y + r.h > y);
  const sceneEdges: SceneEdge[] = [];
  for (const e of d.edges) {
    const a = assembled.get(e.id);
    const points = routes.get(e.id);
    if (a === undefined || points === undefined) continue;
    // The scene names the edge's real ends.
    const real = factsById.get(e.id) ?? e;
    const plan = ends.ends.get(e.id);
    const toBox = plan?.to === undefined ? undefined : boxOf.get(plan.to.id);
    const fromBox = plan?.from === undefined ? undefined : boxOf.get(plan.from.id);
    const edge: SceneEdge = { id: e.id, from: real.from, to: real.to, kind: e.kind, points };
    const edgeLook = lookOf(d, real, facts.edges);
    if (edgeLook !== undefined) edge.look = edgeLook;
    const labelLook = lookOf(
      d,
      e.labelStyle === undefined && e.labelLook === undefined
        ? undefined
        : {
            id: e.id,
            ...e.labelLook,
            ...(e.labelStyle === undefined ? {} : { style: e.labelStyle }),
          },
    );
    if (labelLook !== undefined) edge.labelLook = labelLook;
    if (e.both === true) edge.both = true;
    const routed = planOf.get(e.id);
    const unmet = [
      ...(routed !== undefined && e.out !== undefined && e.out !== routed.srcSide
        ? [{ end: "out" as const, stated: e.out, drawn: routed.srcSide }]
        : []),
      ...(routed !== undefined && e.in !== undefined && e.in !== routed.dstSide
        ? [{ end: "in" as const, stated: e.in, drawn: routed.dstSide }]
        : []),
    ];
    if (unmet.length > 0) edge.unmet = unmet;
    const blocked = routing.blocked.get(e.id);
    if (blocked !== undefined) edge.blocked = gutterNames(blocked);
    const width = edgeWidth(e, theme.paint);
    if (width !== undefined && width !== theme.paint.edge.strokeWidth) edge.width = width;
    const text = e.label === "" ? undefined : e.label;
    if (a.label !== undefined && (text !== undefined || e.step !== undefined) && withText) {
      // The text takes the slot, or stands off the step's badge in it (specs/decisions, "Step badges ride the edge").
      const ink = labelMetrics.ascent + labelMetrics.descent;
      const lines =
        text !== undefined && (a.label.lines > 1 || text.includes("\n"))
          ? m.wrap(text, labelStyle, a.label.maxWidth)
          : [];
      const th = lines.length > 1 ? (lines.length - 1) * labelMetrics.lineHeight + ink : ink;
      const tw = e.step === undefined ? a.label.w : text === undefined ? 0 : a.label.w - STEP.r;
      const head = strokeLook(width, theme.paint).arrow.length;
      const heads = { start: e.both === true ? head : 0, end: hasHead(e.kind) ? head : 0 };
      const stepIn = (slot: Rect) =>
        stepPlace(points, slot, { w: tw, h: th }, heads, insideOf(e.id));
      const drawn = (slot: Rect): Rect => {
        if (e.step === undefined || tw === 0) return slot;
        const { text: p } = stepIn(slot);
        return { x: p.x, y: p.y, w: tw, h: th };
      };
      // A lane's border is kept clear of as the container's is.
      const cutAt = [toBox, fromBox, ...sceneLanes.map((x) => x.rect)].filter(
        (b): b is Rect => b !== undefined,
      );
      let at = a.label;
      if (points !== a.points) {
        const moved = besideRoute(points, a.label, cutAt, clearOf(e.id), drawn);
        at = moved.at;
        // No place beside what is left of the edge holds it: the write is refused.
        if (!moved.clear) edge.blocked ??= gutterNames(planOf.get(e.id)?.gutters ?? []);
      }
      if (e.step === undefined && e.seat === undefined) {
        // Clear of what is near as a label in a gutter is, and of a lane's border and a wall.
        const clearHere = clearOf(e.id);
        const open = (r: Rect) => {
          const wide = { x: r.x - 2, y: r.y - 2, w: r.w + 4, h: r.h + 4 };
          const cut = sceneLanes.some((l) => overlaps(wide, l.rect) && !holds(l.rect, wide));
          return !cut && !inWall(wide) && clearHere(wide);
        };
        // Step badges look for their places once every label has its seat, so a picture
        // with steps keeps the seats the gutters left them room around.
        const numbered = d.edges.some((x) => x.step !== undefined);
        at = centred(points, numbered ? at : ontoEdge(points, at, open), open);
      }
      labelAt.set(e.id, at);
      let top = { x: at.x, y: at.y };
      if (e.step !== undefined) {
        const place = stepIn(at);
        edge.step = numberBadge(e.step, place.at.x, place.at.y, STEP.r, m, T);
        top = place.text;
      }
      if (lines.length > 1) {
        // A wrapped label: its lines centred on each other, its ink box at its place.
        const lead = (labelMetrics.lineHeight - ink) / 2;
        const place = alignedIn(e.labelAlign, top.x, tw);
        edge.label = placeLines("edge-label", lines, place.x, top.y - lead, place.align, m, T);
      } else if (text !== undefined) {
        edge.label = placeLine("edge-label", text, top.x, top.y, m, T);
      }
    }
    sceneEdges.push(edge);
  }

  return { ...c, captions, solid, insideOf, sceneEdges };
}
