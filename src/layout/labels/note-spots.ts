// The places a note may take beside its target, in the order they are tried (specs/labels.md, "Notes"): a card's
// places beside a node, a group or an edge, and a footnote's number's places on one. Pure.

import type { Point, Rect } from "../../core/geometry.ts";
import { NOTE } from "../base/sizes.ts";
import type { SceneGroup } from "../scene/scene.ts";

/** A straight part of an edge, from one point to the next. */
export type Seg = [Point, Point];

/** A card's place, with its dotted line from the card to its target. */
export interface Spot {
  card: Rect;
  link: Seg;
}

/** How far in from a card's corner its dotted line meets the card, at the least: as far as the corner is round. */
const LINK_INSET = NOTE.corner;
/** The middle of a part, as a fraction of the way along it. */
const MIDDLE = 0.5;
/** A card's other places along an edge's longest part: a quarter of the way from either end. */
const QUARTER = 0.25;
/** Where along an edge's longest part a card tries: its middle, then a quarter and three quarters along. */
const CARD_ALONG = [MIDDLE, QUARTER, 1 - QUARTER];
/** How far inside a footnote's number a node's corner lies, so that the digits stand just outside the node. */
const CORNER_IN = 2;
/** How far a footnote's number stands off an edge past its radius, tried first, in px. The code and its history give no reason for 4. */
const NUMBER_OFF_NEAR = 4;
/** How far a footnote's number stands off an edge past its radius, tried next, in px. The code and its history give no reason for 10. */
const NUMBER_OFF_FAR = 10;
/**
 * The fraction of the way from either end of a part that a footnote's number tries after the middle. The code and
 * its history give no reason for 0.3.
 */
const NUMBER_NEAR_END = 0.3;
/**
 * The fraction of the way from either end of a part that a footnote's number tries last. The code and its history
 * give no reason for 0.15.
 */
const NUMBER_FAR_END = 0.15;
/** Where along each part of an edge a footnote's number tries, from the middle outward. */
const NUMBER_ALONG = [
  MIDDLE,
  NUMBER_NEAR_END,
  1 - NUMBER_NEAR_END,
  NUMBER_FAR_END,
  1 - NUMBER_FAR_END,
];

/** The length of a part, along x and y together. */
function lengthOf([a, b]: Seg): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

/** The point a fraction t along a part. */
function along([a, b]: Seg, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** The parts of an edge, in order. */
export function partsOf(points: Point[]): Seg[] {
  return points.slice(1).map((b, j): Seg => [points[j] as Point, b]);
}

/** The longest part of an edge, where a note on it is anchored. */
export function longest(points: Point[]): Seg {
  let best: Seg = [points[0] as Point, (points[1] ?? points[0]) as Point];
  let len = -1;
  for (let i = 1; i < points.length; i++) {
    const part: Seg = [points[i - 1] as Point, points[i] as Point];
    const l = lengthOf(part);
    if (l > len) {
      len = l;
      best = part;
    }
  }
  return best;
}

/** The middle of a part. */
export function midpoint([a, b]: Seg): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/** A card's places right and left of a box, at its top y, joined at the box's side. */
function besideSides(r: Rect, w: number, h: number, gap: number): Spot[] {
  const spots: Spot[] = [];
  const cy = r.y + r.h / 2;
  for (const y of [cy - h / 2, r.y, r.y + r.h - h]) {
    const ly = Math.min(Math.max(cy, y + LINK_INSET), y + h - LINK_INSET);
    if (ly < r.y || ly > r.y + r.h) continue;
    const right = r.x + r.w + gap;
    spots.push({
      card: { x: right, y, w, h },
      link: [
        { x: right, y: ly },
        { x: r.x + r.w, y: ly },
      ],
    });
    const left = r.x - gap - w;
    spots.push({
      card: { x: left, y, w, h },
      link: [
        { x: left + w, y: ly },
        { x: r.x, y: ly },
      ],
    });
  }
  return spots;
}

/** A card's places below and above a box, at its left x, joined at the box's bottom or top. */
function besideEnds(r: Rect, w: number, h: number, gap: number): Spot[] {
  const spots: Spot[] = [];
  const cx = r.x + r.w / 2;
  for (const x of [cx - w / 2, r.x, r.x + r.w - w]) {
    const lx = Math.min(Math.max(cx, x + LINK_INSET), x + w - LINK_INSET);
    if (lx < r.x || lx > r.x + r.w) continue;
    const below = r.y + r.h + gap;
    spots.push({
      card: { x, y: below, w, h },
      link: [
        { x: lx, y: below },
        { x: lx, y: r.y + r.h },
      ],
    });
    const above = r.y - gap - h;
    spots.push({
      card: { x, y: above, w, h },
      link: [
        { x: lx, y: above + h },
        { x: lx, y: r.y },
      ],
    });
  }
  return spots;
}

/** Card places beside a node: right, left, below, above, each near and then farther. */
export function besideBox(r: Rect, w: number, h: number): Spot[] {
  return NOTE.gaps.flatMap((gap) => [...besideSides(r, w, h, gap), ...besideEnds(r, w, h, gap)]);
}

/** Card places beside an edge's longest part, at its middle and its quarters. */
export function besideLine(part: Seg, w: number, h: number): Spot[] {
  const [a, b] = part;
  const spots: Spot[] = [];
  for (const gap of NOTE.gaps) {
    for (const t of CARD_ALONG) {
      const p = along(part, t);
      if (a.y === b.y) {
        spots.push({
          card: { x: p.x - w / 2, y: p.y + gap, w, h },
          link: [{ x: p.x, y: p.y + gap }, p],
        });
        spots.push({
          card: { x: p.x - w / 2, y: p.y - gap - h, w, h },
          link: [{ x: p.x, y: p.y - gap }, p],
        });
      } else {
        spots.push({
          card: { x: p.x + gap, y: p.y - h / 2, w, h },
          link: [{ x: p.x + gap, y: p.y }, p],
        });
        spots.push({
          card: { x: p.x - gap - w, y: p.y - h / 2, w, h },
          link: [{ x: p.x - gap, y: p.y }, p],
        });
      }
    }
  }
  return spots;
}

/** A footnote's number's places on a node: on a corner, its digits just outside the node, so that they read as the number's. */
export function cornerSpots(node: Rect): Point[] {
  const { x, y: top, w, h } = node;
  const out = NOTE.badge - CORNER_IN;
  return [
    { x: x + w + out, y: top },
    { x: x - out, y: top },
    { x: x + w + out, y: top + h },
    { x: x - out, y: top + h },
  ];
}

/** A footnote's number's place on a group: after its label, or its sublabel. */
export function titleSpot(group: SceneGroup): Point {
  const after = group.sublabel?.bbox ?? group.label.bbox;
  const r = NOTE.badge;
  return { x: after.x + after.w + NOTE.keyGap + r, y: group.label.bbox.y + group.label.bbox.h / 2 };
}

/** A footnote's number's places beside each part of an edge, longest first, at its middle and then further out. */
export function besideParts(points: Point[]): Point[] {
  const parts = partsOf(points).sort((u, v) => lengthOf(v) - lengthOf(u));
  const spots: Point[] = [];
  for (const part of parts) {
    const across = part[0].y === part[1].y;
    for (const off of [NOTE.badge + NUMBER_OFF_NEAR, NOTE.badge + NUMBER_OFF_FAR]) {
      for (const t of NUMBER_ALONG) {
        const p = along(part, t);
        spots.push(
          across ? { x: p.x, y: p.y - off } : { x: p.x + off, y: p.y },
          across ? { x: p.x, y: p.y + off } : { x: p.x - off, y: p.y },
        );
      }
    }
  }
  return spots;
}
