import type { Point, Rect } from "../../core/geometry.ts";
import { segmentCrossesRect, segmentsOf } from "../../core/geometry.ts";
import { edgeWidth, hasHead, strokeLook } from "../../theme/paint.ts";
import { alignedIn, placeLine, placeLines } from "../base/lines.ts";
import { overlaps, segmentHits } from "../base/rects.ts";
import { ROUTE, STEP } from "../base/sizes.ts";
import { stepPlace } from "../labels/badge.ts";
import { besideRoute } from "../labels/beside.ts";
import { centred, ontoEdge } from "../labels/edge-label.ts";
import { numberBadge } from "../labels/note.ts";
import type { AssembledLabel } from "../route/index.ts";
import type { SceneEdge } from "../scene.ts";
import type { Thing } from "../things.ts";
import { clearOf } from "./drawn.ts";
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

/** What the edges stage works with as it goes. */
export interface EdgeWork {
  c: Noded;
  /** Everything drawn before the edges: what a label keeps clear of besides the edges. */
  room: Thing[];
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

/** The layer at row `r`; "-" when there is none. */
const layerAt = (c: Noded, r: number): string => c.layers[r]?.id ?? "-";

/** Gutters as a refusal names them: the layers above and below each. */
export const gutterNames = (c: Noded, gs: number[]) => [
  ...new Set(gs.map((g) => `${layerAt(c, g)}/${layerAt(c, g + 1)}`)),
];

/**
 * Whether a label of edge id may lie at r: clear of everything drawn before the edges, a frame's border with it unless
 * `frames` leaves that to the caller, and off other labels and edges.
 */
const labelClear =
  (w: EdgeWork, id: string, frames: "frames" | "not frames" = "frames") =>
  (r: Rect) => {
    const wide = widen(r, ROUTE.labelClear / 2);
    const room = w.room.filter((t) => frames === "frames" || t.what !== "frame");
    return clearOf(wide, room) && offLabels(w, id, wide) && offEdges(w, id, wide);
  };

/**
 * What the slot of a label of edge id may not lie on: everything drawn before the edges, but a wall's space its edge
 * runs through, which lets the label in. A label that moves moves into no wall.
 */
function roomFor(w: EdgeWork, id: string): Thing[] {
  const runs = segmentsOf(w.routes.get(id) ?? []);
  return w.room.filter(
    (t) => t.what !== "space" || !runs.some((s) => segmentCrossesRect(s, t.rect)),
  );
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
 * Where an edge's label is seated: beside what is left of a cut route, or of a route whose slot lies on what was drawn
 * before it, then on its line where nothing is near.
 * `drawn` says where the text lies for a slot.
 */
function seatLabel(w: EdgeWork, job: LabelJob, drawn: (r: Rect) => Rect): AssembledLabel {
  const { c } = w;
  const { e, edge, slot, points } = job;
  const seated = c.labels.get(e.id)?.seat !== undefined;
  // A slot whose text lies on what was drawn before the edges, as a wall's space, moves as a cut route's does.
  const lies = !seated && !clearOf(drawn(slot), roomFor(w, e.id));
  const at = points !== job.routed || lies ? besideCut(w, job, drawn) : slot;
  return e.number === undefined && !seated ? onLine(w, e.id, points, at) : at;
}

/** A label moved beside what is left of its route, or blocked across what is in its way where no place is clear. */
function besideCut(w: EdgeWork, job: LabelJob, drawn: (r: Rect) => Rect): AssembledLabel {
  const { e, edge, slot, points } = job;
  // Clear of every frame's border, the containers' it was cut at among them; failing that, across one.
  const frames = w.room.filter((t) => t.what === "frame").map((t) => t.rect);
  const moved = besideRoute(points, slot, frames, labelClear(w, e.id, "not frames"), drawn);
  // No place beside what is left of the edge holds it: the write is refused.
  if (!moved.clear) edge.blocked ??= gutterNames(w.c, w.planOf.get(e.id)?.gutters ?? []);
  return moved.at;
}

/**
 * A label without a step or a seat of the agent's sits on its line, clear of what is near as a label in a gutter is,
 * with room around it. Step badges look for their places once every label has its seat, so a picture with steps keeps
 * the seats the gutters left them room around.
 */
function onLine(w: EdgeWork, id: string, points: Point[], at: AssembledLabel): AssembledLabel {
  const { c } = w;
  const clearHere = labelClear(w, id);
  const open = (r: Rect) => clearHere(widen(r, ON_LINE_ROOM));
  const numbered = c.d.edges.some((x) => x.number !== undefined);
  return centred(points, numbered ? at : ontoEdge(points, at, open), open);
}
