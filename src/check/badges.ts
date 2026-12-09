// The step badges that touch anything settled before them, asked by which of the five things it is: something solid,
// a text, a line, a wall's space, a frame's border, another badge, or their own arrowheads. Pure.

import { toBorder, toRect, toSegment } from "../core/geometry.ts";
import { arrowheads } from "../layout/labels/ride.ts";
import type { Scene, SceneEdge } from "../layout/scene/scene.ts";
import { type Thing, thingsOf, together } from "../layout/scene/things.ts";
import { hasHead, strokeLook } from "../theme/paint.ts";
import { PAINT } from "../theme/themes.ts";
import type { Found } from "./found.ts";
import { letsIn, linesOf } from "./labels.ts";

/** How near a step's badge may come to anything else before it touches it (DECISIONS.md, "Step badges ride the edge"). */
export const STEP_CLEAR = 1;

/** True when a badge touches its own edge's arrowheads: from the tip of each back along the edge. */
function badgeOnArrow(e: SceneEdge, b: { x: number; y: number; r: number }, scene: Scene): boolean {
  const P = scene.paint ?? PAINT;
  const head = strokeLook(e.width, P).arrow.length;
  const heads = {
    start: e.both === true ? head : 0,
    end: hasHead(P, scene.types, e.type) ? head : 0,
  };
  return arrowheads(e.points, heads).some((s) => toSegment(b, s) < b.r + STEP_CLEAR);
}

/**
 * Whether a badge touches a thing settled before it. An edge that ends at a group, a band or a lane meets its border
 * there, so a badge keeps clear of the frames of every region but its own edge's ends; a wall's space lets in the badge
 * of an edge that runs through it.
 */
function touches(b: Thing, o: Thing, ends: string[], lines: ReadonlyMap<string, Thing>): boolean {
  const c = b.ring as { x: number; y: number; r: number };
  const near = c.r + STEP_CLEAR;
  if (o.ring !== undefined) return Math.hypot(o.ring.x - c.x, o.ring.y - c.y) < near + o.ring.r;
  if (o.what === "line") return (o.runs ?? []).some((s) => toSegment(c, s) < near);
  if (o.what === "frame") return !ends.includes(o.id) && toBorder(c, o.rect) < near;
  if (o.what === "space" && letsIn(o, b, lines)) return false;
  return toRect(c, o.rect) < near;
}

/**
 * A step's badge sits on its own edge, clear of everything settled before it, as a label keeps clear of it: what is
 * solid, every text, every other line and badge, a wall's space and the border of every region its edge does not end
 * at (DECISIONS.md, "Step badges ride the edge"). It never covers an arrowhead of its own edge. A badge no gutter
 * could hold is the agent's: label-blocked.
 */
export function checkSteps(scene: Scene, out: Found[]): void {
  const all = thingsOf(scene);
  const edges = new Map(scene.edges.map((e) => [e.id, e]));
  const lines = linesOf(all);
  all.forEach((b, i) => {
    const e = edges.get(b.id);
    if (b.sort !== "step" || b.blocked === true || b.ring === undefined || e === undefined) return;
    const found = new Set<string>();
    for (const o of all.slice(0, i)) {
      if (together(b, o) || !touches(b, o, [e.from, e.to], lines)) continue;
      const key = `${o.id}\u0000${o.sort}`;
      if (found.has(key)) continue;
      found.add(key);
      out.push({ code: "step-collision", elements: [e.id, o.id], facts: { is: o.sort } });
    }
    if (badgeOnArrow(e, b.ring, scene)) {
      out.push({ code: "step-collision", elements: [e.id, e.id], facts: { is: "arrow" } });
    }
  });
}
