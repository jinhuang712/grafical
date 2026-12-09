// The texts that touch what they must not, each asked by which of the five things it meets: a text on something solid, another text or a wall's space, across a line or
// across a frame's border, and a line across a text. Each text keeps clear of what was settled before it, so a pair is
// found once, by the later of the two. Pure.

import type { Rect } from "../core/geometry.ts";
import {
  inset,
  rectsOverlap,
  type Segment,
  segmentCrossesRect,
  segmentsOf,
} from "../core/geometry.ts";
import type { Scene } from "../layout/scene/scene.ts";
import { type Thing, TITLE_SORTS, thingsOf, together } from "../layout/scene/things.ts";
import { lineCrosses, once, pairIds } from "./boxes.ts";
import type { Found } from "./found.ts";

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
 * Whether a space lets a text in: the text rides a line, an edge's label or badge on its edge, and that line runs
 * through the space, as an edge a wall allows does. A wall's line breaks around such a text.
 */
export function letsIn(space: Thing, text: Thing, lines: ReadonlyMap<string, Thing>): boolean {
  const line = text.on === undefined ? undefined : lines.get(text.on);
  return line !== undefined && (line.runs ?? []).some((r) => segmentCrossesRect(r, space.rect));
}

/** The lines among the things, by id. */
export function linesOf(things: Thing[]): Map<string, Thing> {
  const out = new Map<string, Thing>();
  for (const t of things) if (t.what === "line" && !out.has(t.id)) out.set(t.id, t);
  return out;
}

/** Whether a frame's border runs through a text: the text lies neither wholly inside nor wholly outside it. */
export function acrossBorder(frame: Rect, text: Rect): boolean {
  const box = inset(text, TEXT_TOLERANCE);
  return frameSides(frame).some((s) => segmentCrossesRect(s, box));
}

/**
 * Whose defect a meeting is, when it is another check's: an edge near a group's title or a column's heading is the
 * agent's title-blocked, and a bar over a group's title is the agent's bar-in-group.
 */
function ownedElsewhere(t: Thing, o: Thing): boolean {
  const groupTitle = TITLE_SORTS.includes(t.sort);
  const title = groupTitle || t.sort === "heading";
  return (title && o.sort === "edge") || (groupTitle && o.across === true);
}

/** What a text's meetings are read against: the things across the picture, and the lines by id. */
interface Ground {
  over: Set<string>;
  lines: ReadonlyMap<string, Thing>;
}

/** Whether a text is let off a thing: one sits on the other, another check owns the meeting, or a wall lets it in. */
function letOff(t: Thing, o: Thing, ground: Ground): boolean {
  if (together(t, o) || ownedElsewhere(t, o)) return true;
  return o.what === "space" && letsIn(o, t, ground.lines);
}

/**
 * Whether a frame's border runs through a text. A text that sits on something across the picture lies over the
 * regions it crosses, as that does, so no frame's border runs through it.
 */
function acrossFrame(t: Thing, o: Thing, ground: Ground): boolean {
  if (t.on !== undefined && ground.over.has(t.on)) return false;
  return acrossBorder(o.rect, t.rect);
}

/** What one text meets of a thing settled before it. */
function meets(t: Thing, o: Thing, ground: Ground): Found | undefined {
  if (letOff(t, o, ground)) return undefined;
  if (o.what === "frame") {
    if (!acrossFrame(t, o, ground)) return undefined;
    return { code: "text-crossing", elements: [o.id, t.id], facts: { is: t.sort } };
  }
  const on = o.what === "line" ? lineCrosses(o, t.rect) : rectsOverlap(t.rect, o.rect);
  if (!on) return undefined;
  return { code: "label-collision", elements: pairIds(t, o), facts: { is: o.sort } };
}

/**
 * Each text the layout placed that lies on something solid, another text or a wall's space, across a line, or
 * across the border of a frame it is not wholly inside or outside, of what was settled before it. A step's badge and
 * a mark have checks of their own; a text with no clear place is the agent's, label-blocked.
 */
export function checkLabelCollision(scene: Scene, out: Found[]): void {
  const all = thingsOf(scene);
  const ground: Ground = {
    over: new Set(all.filter((x) => x.across === true).map((x) => x.id)),
    lines: linesOf(all),
  };
  const seen = new Set<string>();
  all.forEach((t, i) => {
    if (t.what !== "text" || t.blocked === true || t.sort === "step" || t.sort === "mark") return;
    for (const o of all.slice(0, i)) {
      const found = meets(t, o, ground);
      if (found !== undefined) once(out, seen, found);
    }
  });
}

/**
 * No line crosses a text settled before it: an edge crosses no mark, side text, band or lane label or picture's own
 * words, and a wall's or a note's line no text at all. A text settled after a line keeps off it itself, and a text with
 * no clear place is the agent's, label-blocked.
 */
export function checkTextCrossing(scene: Scene, out: Found[]): void {
  const all = thingsOf(scene);
  const seen = new Set<string>();
  all.forEach((l, i) => {
    if (l.what !== "line" || l.blocked === true) return;
    for (const t of all.slice(0, i)) {
      if (t.what !== "text" || t.blocked === true || together(l, t)) continue;
      if (!lineCrosses(l, inset(t.rect, TEXT_TOLERANCE))) continue;
      once(out, seen, { code: "text-crossing", elements: [l.id, t.id], facts: { is: t.sort } });
    }
  });
}
