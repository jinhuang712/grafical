// The labels that touch what they must not: a label on a node, a text, a bar, an edge or another label, a column's
// heading on another text, and an edge across a text or a label across a border. Pure.

import type { Rect } from "../core/geometry.ts";
import {
  inset,
  rectsOverlap,
  type Segment,
  segmentCrossesRect,
  segmentsOf,
} from "../core/geometry.ts";
import type { Scene } from "../layout/scene.ts";
import {
  bordersOf,
  crossingTargets,
  headingObstacles,
  type Labelled,
  labelObstacles,
  type Owned,
  placedLabels,
} from "./boxes.ts";
import type { Found } from "./found.ts";

/** What one placed label lies on: a node, a text or a bar, or another edge's run. */
function checkLabelOn(scene: Scene, e: Labelled, solids: Owned[], out: Found[]): void {
  const box = e.label.bbox;
  for (const o of solids) {
    if (rectsOverlap(box, o.rect))
      out.push({ code: "label-collision", elements: [e.id, o.id], facts: { is: o.is } });
  }
  for (const o of scene.edges) {
    if (o.id !== e.id && segmentsOf(o.points).some((s) => segmentCrossesRect(s, box)))
      out.push({ code: "label-collision", elements: [e.id, o.id], facts: { is: "edge" } });
  }
}

/**
 * Each placed edge label that lies on a node, a text, a bar, another edge or another label, and each heading that
 * lies on another text.
 */
export function checkLabelCollision(scene: Scene, out: Found[]): void {
  // A label no gutter could hold is the agent's: label-blocked.
  const labelled = placedLabels(scene);
  const solids = labelObstacles(scene);
  for (const e of labelled) checkLabelOn(scene, e, solids, out);
  checkHeadingCollision(scene, out);
  for (let i = 0; i < labelled.length; i++) {
    for (let j = i + 1; j < labelled.length; j++) {
      const a = labelled[i] as Labelled;
      const b = labelled[j] as Labelled;
      if (rectsOverlap(a.label.bbox, b.label.bbox)) {
        out.push({
          code: "label-collision",
          elements: [a.id, b.id].sort(),
          facts: { is: "label" },
        });
      }
    }
  }
}

/**
 * A column's heading lies on no node, no other text, no note's card or badge and no lane's head
 * (specs/decisions, "Columns beside layers"). The layout keeps every text it seats later clear of
 * headings, so one that lies on another is the engine's. Edges near a heading are title-blocked.
 */
function checkHeadingCollision(scene: Scene, out: Found[]): void {
  const headings = scene.headings ?? [];
  if (headings.length === 0) return;
  const others = headingObstacles(scene);
  headings.forEach((h, i) => {
    for (const o of others) {
      if (rectsOverlap(h.label.bbox, o.rect)) {
        out.push({ code: "label-collision", elements: [h.id, o.id], facts: { is: "heading" } });
      }
    }
    for (const k of headings.slice(i + 1)) {
      if (rectsOverlap(h.label.bbox, k.label.bbox)) {
        out.push({
          code: "label-collision",
          elements: [h.id, k.id].sort(),
          facts: { is: "heading" },
        });
      }
    }
  });
}

/** An edge may graze a text box by this much before it counts as crossing it. */
export const TEXT_TOLERANCE = 2;

/** The four sides of a frame, as runs. */
export function frameSides(r: Rect): Segment[] {
  const { x, y, w, h } = r;
  return segmentsOf([
    { x, y },
    { x: x + w, y },
    { x: x + w, y: y + h },
    { x, y: y + h },
    { x, y },
  ]);
}

/**
 * No edge run crosses any text: node labels, other edges' labels, group
 * labels, subtitle, note, title or legend. An edge's own label is exempt,
 * because its runs run next to it by design.
 */
export function checkTextCrossing(scene: Scene, out: Found[]): void {
  const targets = crossingTargets(scene);
  for (const e of scene.edges) {
    const segs = segmentsOf(e.points);
    for (const t of targets) {
      if (t.owner === e.id) continue;
      const box = inset(t.text.bbox, TEXT_TOLERANCE);
      if (segs.some((s) => segmentCrossesRect(s, box))) {
        out.push({
          code: "text-crossing",
          elements: [e.id, t.id],
          facts: { is: t.is },
        });
      }
    }
  }
  checkLabelsOnBorders(scene, out);
}

/** The border of a group, a band or a lane is an edge too: no edge's placed label lies across it. */
function checkLabelsOnBorders(scene: Scene, out: Found[]): void {
  for (const g of bordersOf(scene)) {
    const sides = frameSides(g.rect);
    for (const e of scene.edges) {
      if (!e.label || e.blocked !== undefined) continue;
      const box = inset(e.label.bbox, TEXT_TOLERANCE);
      if (sides.some((s) => segmentCrossesRect(s, box))) {
        out.push({ code: "text-crossing", elements: [g.id, e.id], facts: { is: "edge" } });
      }
    }
  }
}
