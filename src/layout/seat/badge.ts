// Step badges (specs/decisions, "Step badges ride the edge"): an edge's number sits in a small ring centred on the edge,
// under the start of its label's text, which stands off the edge past it. The router
// gives the slot room for both, as it does for any label, and keeps the badge's end of
// the slot over a straight part of the edge. A badge that the slot still leaves
// touching something slides along its edge to the nearest clear place. Where none is
// clear and one other edge's label alone stands in the way, that label slides along its run.

import type { Point, Rect } from "../../core/geometry.ts";
import type { SceneBadge, SceneEdge } from "../../scene/index.ts";
import { STEP } from "../../theme/geometry.ts";
import {
  besideAt,
  intoContainer,
  levelWithText,
  nearestCorner,
  nearestToLead,
  nearestWhole,
  type Size,
  type StepPlace,
  underText,
} from "./badge-place.ts";
import { type BadgeRoom, makeWay, slideAlone, slideInPairs } from "./badge-settle.ts";
import type { Heads, Inside } from "./ride.ts";

/** The square a badge takes. */
export function badgeRect(b: SceneBadge): Rect {
  return { x: b.x - b.r, y: b.y - b.r, w: 2 * b.r, h: 2 * b.r };
}

/**
 * Where a step's badge goes on its edge, and where its label's text then goes. `slot` is
 * the label's box as the router placed it, the badge's room included; `text` the
 * text's size, 0 wide for none. Along a run the badge sits under the start of the text,
 * or under its end where the start is off the run, and the text stands off the edge
 * past it; beside an edge up or down, the badge sits on the edge level with the text.
 */
export function stepPlace(
  points: Point[],
  slot: Rect,
  text: Size,
  heads: Heads,
  inside: Inside,
): StepPlace {
  const placed = underText(points, slot, text, heads) ?? levelWithText(points, slot, text, heads);
  if (placed !== undefined) return placed;
  const lead = { x: slot.x + STEP.r, y: slot.y + slot.h / 2 };
  const at =
    nearestCorner(points, slot, heads) ??
    nearestWhole(points, lead, heads) ??
    intoContainer(points, heads, inside) ??
    nearestToLead(points, lead);
  return besideAt(at, slot, text);
}

/**
 * Moves each badge that touches something along its own edge, to the clear place
 * nearest to where its label's slot put it. Where no place is clear and the label of
 * one other edge alone is in the way, that label slides along its run to the nearest
 * place clear of the badge, and the badge takes the place. A badge with no clear place stays.
 */
export function settleBadges(edges: SceneEdge[], room: BadgeRoom): void {
  const s = { edges, room };
  const stuck = slideAlone(s);
  slideInPairs(s, stuck);
  makeWay(s, stuck);
}
