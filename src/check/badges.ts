// The step badges that touch anything: a node, an edge or its badge, a text, a line, a border or their own
// arrowheads. Pure.

import { segmentsOf, toBorder, toRect, toSegment } from "../core/geometry.ts";
import { arrowheads } from "../layout/labels/ride.ts";
import type { Scene } from "../layout/scene.ts";
import { hasHead, strokeLook } from "../theme/paint.ts";
import { PAINT } from "../theme/themes.ts";
import { type Badged, type BadgeRoom, badgeTexts, otherLines, regionFrames } from "./boxes.ts";
import type { Found } from "./found.ts";

/** How near a step's badge may come to anything else before it touches it (specs/decisions, "Step badges ride the edge"). */
export const STEP_CLEAR = 1;

/** The other edges a badge touches, by a run or by their own badge. */
function badgeOnEdges(scene: Scene, e: Badged, hit: (id: string, is: string) => void): void {
  const b = e.step;
  const c = { x: b.x, y: b.y };
  const near = b.r + STEP_CLEAR;
  for (const o of scene.edges) {
    if (o.id === e.id) continue;
    if (segmentsOf(o.points).some((s) => toSegment(c, s) < near)) hit(o.id, "edge");
    if (o.step && Math.hypot(o.step.x - b.x, o.step.y - b.y) < b.r + o.step.r + STEP_CLEAR) {
      hit(o.id, "step");
    }
  }
}

/** True when a badge touches its own edge's arrowheads: from the tip of each back along the edge. */
function badgeOnArrow(e: Badged, scene: Scene, P: typeof PAINT): boolean {
  const b = e.step;
  const head = strokeLook(e.width, P).arrow.length;
  const heads = {
    start: e.both === true ? head : 0,
    end: hasHead(P, scene.types, e.type) ? head : 0,
  };
  return arrowheads(e.points, heads).some((s) => toSegment(b, s) < b.r + STEP_CLEAR);
}

/** Each element a badge touches, once for each sort it touches it as, with that sort. */
function badgeHits(scene: Scene, e: Badged, room: BadgeRoom, P: typeof PAINT): [string, string][] {
  const b = e.step;
  const c = { x: b.x, y: b.y };
  const near = b.r + STEP_CLEAR;
  const found = new Map<string, [string, string]>();
  const hit = (id: string, is: string) => {
    if (!found.has(`${id}\u0000${is}`)) found.set(`${id}\u0000${is}`, [id, is]);
  };
  for (const n of scene.nodes) if (toRect(c, n.rect) < near) hit(n.id, "node");
  badgeOnEdges(scene, e, hit);
  badgeInRoom(e, room, hit);
  if (badgeOnArrow(e, scene, P)) hit(e.id, "arrow");
  return [...found.values()];
}

/** The texts, the lines that are not edges and the frames a badge touches. */
function badgeInRoom(e: Badged, room: BadgeRoom, hit: (id: string, is: string) => void): void {
  const b = e.step;
  const near = b.r + STEP_CLEAR;
  for (const t of room.texts) if (toRect(b, t.rect) < near) hit(t.id, t.is);
  for (const o of room.lines) if (toSegment(b, o.s) < near) hit(o.id, o.is);
  // An edge that ends at a group or a band meets its border there.
  for (const x of room.frames) {
    if (x.id !== e.from && x.id !== e.to && toBorder(b, x.rect) < near) hit(x.id, x.is);
  }
}

/**
 * A step's badge sits on its own edge, clear of every node, every other edge and its
 * hops, every text, every other badge, and the borders of groups and bands, as a label
 * keeps clear of them (specs/decisions, "Step badges ride the edge"). It never covers an arrowhead of its own edge. A lane's
 * divider may run under it, as under a label.
 */
export function checkSteps(scene: Scene, out: Found[]): void {
  const P = scene.paint ?? PAINT;
  // A badge or label no gutter could hold is the agent's: label-blocked.
  const badges = scene.edges.filter((e): e is Badged => !!e.step && e.blocked === undefined);
  if (badges.length === 0) return;
  const room = { texts: badgeTexts(scene), lines: otherLines(scene), frames: regionFrames(scene) };
  for (const e of badges) {
    for (const [id, is] of badgeHits(scene, e, room, P)) {
      out.push({ code: "step-collision", elements: [e.id, id], facts: { is } });
    }
  }
}
