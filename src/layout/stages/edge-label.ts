import type { Point, Rect } from "../../core/geometry.ts";
import { addedLayer } from "../../objects/cells/place-steps.ts";
import { edgeWidth, hasHead, strokeLook } from "../../theme/paint.ts";
import { alignedIn, placeLine, placeLines } from "../base/lines.ts";
import { overlaps, segmentHits } from "../base/rects.ts";
import { ROUTE, STEP, WALL } from "../base/sizes.ts";
import { stepPlace } from "../labels/badge.ts";
import { besideRoute } from "../labels/beside.ts";
import { centred, ontoEdge } from "../labels/edge-label.ts";
import { numberBadge } from "../labels/note.ts";
import type { AssembledLabel } from "../route/index.ts";
import type { SceneEdge } from "../scene.ts";
import type { nodes } from "./nodes.ts";

export type Noded = ReturnType<typeof nodes>;
export type Edge = Noded["d"]["edges"][number];
export type Plan = Noded["routing"]["plans"][number];

/**
 * How far a label sitting on its line must have open room around it, on every side. The code and its history give no
 * reason for 2 px.
 */
const ON_LINE_ROOM = 2;

/** A rectangle grown by p on every side. */
export const widen = (r: Rect, p: number): Rect => ({
  x: r.x - p,
  y: r.y - p,
  w: r.w + 2 * p,
  h: r.h + 2 * p,
});

/** Whether box b holds rectangle r wholly. */
const holds = (b: Rect, r: Rect) =>
  r.x >= b.x && r.x + r.w <= b.x + b.w && r.y >= b.y && r.y + r.h <= b.y + b.h;

/** What the edges stage works with as it goes. */
export interface EdgeWork {
  c: Noded;
  /** The texts of the regions: group, band and lane labels, headings and texts. */
  captions: Rect[];
  /** What no label lies on: the nodes, the bars and the captions. */
  solid: Rect[];
  /** Where each edge's label lies: its slot in the gutter, then its seat once the edge is drawn. */
  labelAt: Map<string, Rect>;
  /** Each edge's route as drawn. */
  routes: Map<string, Point[]>;
  /** The router's plan of each edge, by its id. */
  planOf: Map<string, Plan>;
}

/** The boxes of the group, layer or lane each end of an edge meets, if it ends at one. */
export function endBoxes(c: Noded, id: string): { to?: Rect; from?: Rect } {
  const plan = c.ends.ends.get(id);
  const to = plan?.to === undefined ? undefined : c.boxOf.get(plan.to.id);
  const from = plan?.from === undefined ? undefined : c.boxOf.get(plan.from.id);
  return { ...(to === undefined ? {} : { to }), ...(from === undefined ? {} : { from }) };
}

/** Which ends of an edge meet a group, a layer or a lane it ends at (specs/decisions, "Step badges ride the edge"). */
export function insideOf(c: Noded, id: string) {
  const plan = c.ends.ends.get(id);
  return { start: plan?.from !== undefined, end: plan?.to !== undefined };
}

/** The agent's layer nearest row `from`, going by `step`, past the rows the engine adds; "-" when there is none. */
function agentLayer(c: Noded, from: number, step: number): string {
  for (let r = from; r >= 0 && r < c.layers.length; r += step) {
    const id = c.layers[r]?.id;
    if (id !== undefined && !addedLayer(id)) return id;
  }
  return "-";
}

/**
 * Gutters as a refusal names them: the agent's layers above and below each, past any row the engine adds, so that a
 * gutter on either side of such a row is named once.
 */
export const gutterNames = (c: Noded, gs: number[]) => [
  ...new Set(gs.map((g) => `${agentLayer(c, g, -1)}/${agentLayer(c, g + 1, 1)}`)),
];

/** Whether a label of edge id may lie at r: off what is solid, wholly inside or outside each box, off other labels and edges. */
const labelClear = (w: EdgeWork, id: string) => (r: Rect) => {
  const wide = widen(r, ROUTE.labelClear / 2);
  return offBoxes(w, wide) && offLabels(w, id, wide) && offEdges(w, id, wide);
};

/**
 * Whether a widened label lies off what is solid. The border of a group or a band is an edge: the label lies wholly
 * inside the box or wholly outside it.
 */
function offBoxes(w: EdgeWork, wide: Rect): boolean {
  if (w.solid.some((s) => overlaps(wide, s))) return false;
  const borders = [...w.c.sceneGroups, ...w.c.sceneBands].map((x) => x.rect);
  return !borders.some((b) => overlaps(wide, b) && !holds(b, wide));
}

/** Whether a widened label of edge id lies off every other label, seated or, still to come, where the gutter seated it. */
function offLabels(w: EdgeWork, id: string, wide: Rect): boolean {
  for (const [other, l] of w.labelAt) if (other !== id && overlaps(wide, l)) return false;
  for (const [other, a] of w.c.assembled) {
    if (other === id || w.labelAt.has(other) || a.label === undefined) continue;
    if (overlaps(wide, a.label)) return false;
  }
  return true;
}

/**
 * Whether a widened label of edge id lies clear of every other edge as routed, and as drawn: an edge that meets a
 * band may since run straight on into it.
 */
function offEdges(w: EdgeWork, id: string, wide: Rect): boolean {
  for (const [other, a] of w.c.assembled) {
    if (other === id) continue;
    for (const pts of [a.points, w.routes.get(other) ?? []]) {
      for (let i = 1; i < pts.length; i++) {
        if (segmentHits(pts[i - 1] as Point, pts[i] as Point, wide)) return false;
      }
    }
  }
  return true;
}

/** Whether a rectangle lies across a wall's space in a gutter. */
const inWall = (c: Noded, r: Rect) =>
  [...c.wallTops].some(([g, y]) => r.y < y + c.wallsAt(g) * WALL.space && r.y + r.h > y);

/** An edge being labelled: the edge, its scene edge, its slot in the gutter, its route as routed and as drawn, its text. */
export interface LabelJob {
  e: Edge;
  edge: SceneEdge;
  slot: AssembledLabel;
  routed: Point[];
  points: Point[];
  text: string | undefined;
}

/** How wide a label's text is in its slot: the slot, or what the step's badge leaves of it. */
function textWidth(e: Edge, slotW: number, text: string | undefined): number {
  if (e.number === undefined) return slotW;
  if (text === undefined) return 0;
  return slotW - STEP.r;
}

/** Where an edge's step badge and its text go for a slot: the badge on the edge, the text standing off it. */
function stepper(w: EdgeWork, job: LabelJob, size: { w: number; h: number }) {
  const { e, points } = job;
  const head = strokeLook(edgeWidth(e, w.c.theme.paint), w.c.theme.paint).arrow.length;
  const heads = {
    start: e.both === true ? head : 0,
    end: hasHead(w.c.theme.paint, w.c.d.types, e.type) ? head : 0,
  };
  return (slot: Rect) => stepPlace(points, slot, size, heads, insideOf(w.c, e.id));
}

/**
 * Labels an edge: the text takes the slot, or stands off the step's badge in it (specs/decisions, "Step badges ride
 * the edge").
 */
export function labelEdge(w: EdgeWork, job: LabelJob): void {
  const { c } = w;
  const { e, edge, slot, text } = job;
  const { labelMetrics, m, T } = c;
  const ink = labelMetrics.ascent + labelMetrics.descent;
  const lines =
    text !== undefined && (slot.lines > 1 || text.includes("\n"))
      ? m.wrap(text, c.labelStyle, slot.maxWidth)
      : [];
  const th = lines.length > 1 ? (lines.length - 1) * labelMetrics.lineHeight + ink : ink;
  const tw = textWidth(e, slot.w, text);
  const stepIn = stepper(w, job, { w: tw, h: th });
  const at = seatLabel(w, job, (s: Rect): Rect => {
    if (e.number === undefined || tw === 0) return s;
    const { text: p } = stepIn(s);
    return { x: p.x, y: p.y, w: tw, h: th };
  });
  w.labelAt.set(e.id, at);
  let top = { x: at.x, y: at.y };
  if (e.number !== undefined) {
    const place = stepIn(at);
    edge.step = numberBadge(e.number, { x: place.at.x, y: place.at.y }, STEP.r, m, T);
    top = place.text;
  }
  if (lines.length > 1) {
    // A wrapped label: its lines centred on each other, its ink box at its place.
    const lead = (labelMetrics.lineHeight - ink) / 2;
    const place = alignedIn(c.labels.get(e.id)?.align, top.x, tw);
    edge.label = placeLines("edge-label", lines, { ...place, top: top.y - lead }, m, T);
  } else if (text !== undefined) {
    edge.label = placeLine("edge-label", text, { x: top.x, top: top.y }, m, T);
  }
}

/**
 * Where an edge's label is seated: beside what is left of a cut route, then on its line where nothing is near.
 * `drawn` says where the text lies for a slot.
 */
function seatLabel(w: EdgeWork, job: LabelJob, drawn: (r: Rect) => Rect): AssembledLabel {
  const { c } = w;
  const { e, edge, slot, points } = job;
  let at = slot;
  if (points !== job.routed) {
    const { to, from } = endBoxes(c, e.id);
    // A lane's border is kept clear of as the container's is.
    const cutAt = [to, from, ...c.sceneLanes.map((x) => x.rect)].filter(
      (b): b is Rect => b !== undefined,
    );
    const moved = besideRoute(points, slot, cutAt, labelClear(w, e.id), drawn);
    at = moved.at;
    // No place beside what is left of the edge holds it: the write is refused.
    if (!moved.clear) edge.blocked ??= gutterNames(c, w.planOf.get(e.id)?.gutters ?? []);
  }
  if (e.number === undefined && c.labels.get(e.id)?.seat === undefined)
    at = onLine(w, e.id, points, at);
  return at;
}

/**
 * A label without a step or a seat of the agent's sits on its line, clear of what is near as a label in a gutter is,
 * and of a lane's border and a wall. Step badges look for their places once every label has its seat, so a picture
 * with steps keeps the seats the gutters left them room around.
 */
function onLine(w: EdgeWork, id: string, points: Point[], at: AssembledLabel): AssembledLabel {
  const { c } = w;
  const clearHere = labelClear(w, id);
  const open = (r: Rect) => {
    const wide = widen(r, ON_LINE_ROOM);
    const cut = c.sceneLanes.some((l) => overlaps(wide, l.rect) && !holds(l.rect, wide));
    return !cut && !inWall(c, wide) && clearHere(wide);
  };
  const numbered = c.d.edges.some((x) => x.number !== undefined);
  return centred(points, numbered ? at : ontoEdge(points, at, open), open);
}
