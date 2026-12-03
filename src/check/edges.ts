// The edges drawn wrong: through a wall that does not allow them, overlapping another edge, or bent between
// neighbouring layers where one straight run would join them. Pure.

import type { Facts } from "../core/errors.ts";
import type { Rect } from "../core/geometry.ts";
import {
  collinearOverlap,
  length,
  pointNearRect,
  type Segment,
  segmentCrossesRect,
  segmentsOf,
} from "../core/geometry.ts";
import { LANE, ROUTE } from "../layout/base/sizes.ts";
import { bendsOf } from "../layout/index.ts";
import type { Scene, SceneEdge } from "../layout/scene.ts";
import { type Thing, thingsOf } from "../layout/things.ts";
import type { Diagram } from "../objects/diagram.ts";
import { wallAllows } from "../operations/checks/walls.ts";
import { lineOf, type Paint } from "../theme/paint.ts";
import { PAINT } from "../theme/themes.ts";
import type { Found } from "./found.ts";
import { PORT_TOLERANCE } from "./nodes.ts";
import { neighbourEnds, portUse } from "./scene-facts.ts";

/** Two edges must share at least this much length to count as overlapping. */
export const MIN_SHARED_LENGTH = 8;

/**
 * No edge passes through a wall's space unless the wall allows it (specs/decisions, "Walls as space"). An edge
 * between the two sides is refused before layout; this finds the others.
 */
export function checkWalls(diagram: Diagram, scene: Scene, out: Found[]): void {
  const edges = new Map(diagram.edges.map((e) => [e.id, e]));
  for (const sw of scene.walls ?? []) {
    const wall = diagram.walls?.find((w) => w.id === sw.id);
    if (wall === undefined) continue;
    for (const e of scene.edges) {
      const fact = edges.get(e.id);
      if (fact === undefined || wallAllows(diagram, wall, fact)) continue;
      if (!segmentsOf(e.points).some((s) => segmentCrossesRect(s, sw.rect))) continue;
      out.push({
        code: "wall-crossed",
        elements: [e.id, sw.id],
        facts: {},
      });
    }
  }
}

function sharedEndpoints(a: SceneEdge, b: SceneEdge): string[] {
  return [a.from, a.to].filter((id) => id === b.from || id === b.to);
}

/**
 * The router draws a fan-out of unlabelled edges of one line from one node as a
 * bundle: one trunk that branches (specs/decisions, "Our own gap router"). Its members share runs on purpose, and
 * a reader loses nothing, since they carry no label and look the same.
 */
function isBus(a: SceneEdge, b: SceneEdge, scene: Scene, P: Paint): boolean {
  const line = (e: SceneEdge) => lineOf(P, scene.types, e.type);
  return a.from === b.from && line(a) === line(b) && !a.label && !b.label;
}

/** The longest run two edges share, of at least MIN_SHARED_LENGTH, that does not end near a node they share. */
function worstShared(a: SceneEdge, b: SceneEdge, shared: Rect[]): Segment | undefined {
  let worst: Segment | undefined;
  for (const s of segmentsOf(a.points)) {
    for (const t of segmentsOf(b.points)) {
      const o = collinearOverlap(s, t);
      if (!o || length(o) < MIN_SHARED_LENGTH) continue;
      const nearShared = shared.some(
        (r) => pointNearRect(o.a, r, PORT_TOLERANCE) || pointNearRect(o.b, r, PORT_TOLERANCE),
      );
      if (!nearShared && (!worst || length(o) > length(worst))) worst = o;
    }
  }
  return worst;
}

/** How long the stretch from a to b and the one from c to d share. */
const common = (a: number, b: number, c: number, d: number) =>
  Math.min(Math.max(a, b), Math.max(c, d)) - Math.max(Math.min(a, b), Math.min(c, d));

/** The longest stretch a run shares with a side of the frame it lies along, nearer than a frame's side keeps its tracks; 0 for none. */
function alongSides(s: Segment, r: Rect): number {
  const near = (u: number, v: number) => Math.abs(u - v) < LANE.lineClear;
  if (s.a.x === s.b.x) {
    const up = [r.x, r.x + r.w].some((x) => near(s.a.x, x));
    return up ? common(s.a.y, s.b.y, r.y, r.y + r.h) : 0;
  }
  if (s.a.y === s.b.y) {
    const across = [r.y, r.y + r.h].some((y) => near(s.a.y, y));
    return across ? common(s.a.x, s.b.x, r.x, r.x + r.w) : 0;
  }
  return 0;
}

/** The fact that names a frame: a group, a band's layer or a lane. */
function frameFact(t: Thing): Facts {
  if (t.sort === "group") return { group: t.id };
  if (t.sort === "band") return { layer: t.id };
  return { lane: t.id };
}

/**
 * Each edge that runs along a frame's side, 8 px or more: an edge may cross a frame, a group's, a band's or a lane's,
 * but never runs along its outline, where a reader cannot tell the edge from the frame.
 */
function checkAlongFrames(scene: Scene, out: Found[]): void {
  const frames = thingsOf(scene).filter((t) => t.what === "frame");
  for (const e of scene.edges) {
    for (const f of frames) {
      const along = Math.max(0, ...segmentsOf(e.points).map((s) => alongSides(s, f.rect)));
      if (along < MIN_SHARED_LENGTH) continue;
      out.push({
        code: "edge-overlap",
        elements: [e.id, f.id],
        facts: { edge: e.id, ...frameFact(f), shared: Math.round(along) },
      });
    }
  }
}

/**
 * Each pair of edges, other than a bundle, that share a run a reader cannot tell apart; and each edge that runs along
 * a frame's side.
 */
export function checkEdgeOverlap(scene: Scene, out: Found[]): void {
  checkAlongFrames(scene, out);
  const rects = new Map(scene.nodes.map((n) => [n.id, n.rect]));
  const edges = scene.edges;
  const P = scene.paint ?? PAINT;
  for (let i = 0; i < edges.length; i++) {
    for (let j = i + 1; j < edges.length; j++) {
      const a = edges[i] as SceneEdge;
      const b = edges[j] as SceneEdge;
      if (isBus(a, b, scene, P)) continue;
      const shared = sharedEndpoints(a, b)
        .map((id) => rects.get(id))
        .filter((r): r is Rect => !!r);
      const worst = worstShared(a, b, shared);
      if (worst) {
        out.push({
          code: "edge-overlap",
          elements: [a.id, b.id].sort(),
          facts: { shared: Math.round(length(worst)) },
        });
      }
    }
  }
}

/**
 * An edge between nodes in neighbouring layers, from the upper one's bottom into the lower
 * one's top, that bends although each of its ports lies within the other node's side:
 * one x would have served both ends (specs/decisions, "Who chose is punished"). The edges of a bundle share a port and bend
 * where they part, by design.
 */
export function checkNeedlessBend(scene: Scene, out: Found[]): void {
  const layerAt = new Map(scene.layers.map((l, i) => [l.id, i]));
  const nodes = new Map(scene.nodes.map((n) => [n.id, n]));
  const shared = portUse(scene);
  const inset = ROUTE.portMin / 2 + 2;
  const within = (x: number, r: Rect) => x >= r.x + inset - 1 && x <= r.x + r.w - inset + 1;
  for (const e of scene.edges) {
    const ends = neighbourEnds(e, nodes, layerAt, shared);
    if (ends === undefined) continue;
    const [up, low] = ends;
    const upRect = up.node.rect;
    const lowRect = low.node.rect;
    if (Math.abs(up.port.y - (upRect.y + upRect.h)) > 2 || Math.abs(low.port.y - lowRect.y) > 2)
      continue;
    if (!within(up.port.x, lowRect) || !within(low.port.x, upRect)) continue;
    const bends = bendsOf(e.points);
    if (bends === 0) continue;
    out.push({ code: "needless-bend", elements: [e.id], facts: { count: bends } });
  }
}
