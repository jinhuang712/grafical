// Where a note keeps clear (DECISIONS.md, "Notes as callouts or footnotes"): what a note is seated against, and whether
// a card, its dotted line or a footnote's number keeps clear of every node, edge, text and other card, and lies wholly
// inside or outside each frame. Pure.

import type { Point, Rect } from "../../core/geometry.ts";
import type { Measurer } from "../../text/types.ts";
import type { TypeRamp } from "../../theme/themes.ts";
import { lineHeight } from "../base/lines.ts";
import { NOTE, STEP } from "../base/sizes.ts";
import type { SceneEdge, SceneGroup, SceneNode } from "../scene/scene.ts";
import type { Thing } from "../scene/things.ts";
import type { Seg } from "./note-spots.ts";

/** What a card keeps clear of, and where it and the footnotes may go. */
export interface NoteRoom {
  /** The targets a note may be on: nodes, groups and edges. */
  nodes: SceneNode[];
  groups: SceneGroup[];
  edges: SceneEdge[];
  /** Everything drawn: what is solid, a text or a space a card keeps off, the lines, the frames it lies wholly inside or outside. */
  things: Thing[];
  /** Where a card may lie. */
  bounds: Rect;
  /** The footnote list: its left edge, its top and its width. */
  list: { x: number; y: number; w: number };
}

const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const contains = (a: Rect, b: Rect) =>
  b.x >= a.x && b.y >= a.y && b.x + b.w <= a.x + a.w && b.y + b.h <= a.y + a.h;
const grow = (r: Rect, c: number): Rect => ({
  x: r.x - c,
  y: r.y - c,
  w: r.w + 2 * c,
  h: r.h + 2 * c,
});

/** Does the axis-parallel run a-b pass through the inside of r? */
function hits(a: Point, b: Point, r: Rect): boolean {
  const lo = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y) };
  const hi = { x: Math.max(a.x, b.x), y: Math.max(a.y, b.y) };
  return lo.x < r.x + r.w && hi.x > r.x && lo.y < r.y + r.h && hi.y > r.y;
}

/** Do two axis-parallel runs cross or touch? */
function meets(a: Point, b: Point, c: Point, d: Point): boolean {
  const [ax0, ax1] = [Math.min(a.x, b.x), Math.max(a.x, b.x)];
  const [ay0, ay1] = [Math.min(a.y, b.y), Math.max(a.y, b.y)];
  const [cx0, cx1] = [Math.min(c.x, d.x), Math.max(c.x, d.x)];
  const [cy0, cy1] = [Math.min(c.y, d.y), Math.max(c.y, d.y)];
  return ax0 <= cx1 && cx0 <= ax1 && ay0 <= cy1 && cy0 <= ay1;
}

/** A part of a line, with the element it belongs to. */
type EdgeSeg = Seg & { edge?: string };

/** What every note is seated against: the room, the edges' parts, the targets by id, and what notes already took. */
export interface Seating {
  room: NoteRoom;
  segs: EdgeSeg[];
  nodeRect: Map<string, Rect>;
  groupRect: Map<string, SceneGroup>;
  edgeOf: Map<string, SceneEdge>;
  /** The cards and numbers placed so far. */
  taken: Rect[];
  m: Measurer;
  T: TypeRamp;
  /** The height of a line of a note. */
  lh: number;
}

/** The seating for the notes of a picture, with nothing taken yet. */
export function seatingOf(room: NoteRoom, m: Measurer, T: TypeRamp): Seating {
  const segs = room.things.flatMap((t) =>
    (t.runs ?? []).map((r): EdgeSeg => {
      const s = [r.a, r.b] as EdgeSeg;
      s.edge = t.id;
      return s;
    }),
  );
  return {
    room,
    segs,
    nodeRect: new Map(room.nodes.map((n) => [n.id, n.rect])),
    groupRect: new Map(room.groups.map((g) => [g.id, g])),
    edgeOf: new Map(room.edges.map((e) => [e.id, e])),
    taken: [],
    m,
    T,
    lh: lineHeight("note", m, T),
  };
}

/** What is solid, a text or a space: the boxes a note keeps off. */
const boxesIn = (s: Seating) =>
  s.room.things.filter((t) => t.what === "solid" || t.what === "text" || t.what === "space");

/** Whether a card at r keeps clear of everything, within the bounds and wholly in or out of each frame. */
export function cardClear(s: Seating, card: Rect): boolean {
  const { room } = s;
  const wide = grow(card, NOTE.clear);
  if (!contains(room.bounds, card)) return false;
  if (boxesIn(s).some((t) => overlaps(t.rect, wide))) return false;
  if (s.taken.some((t) => overlaps(t, wide))) return false;
  const frames = room.things.filter((t) => t.what === "frame");
  if (frames.some((a) => overlaps(a.rect, card) && !contains(a.rect, card))) return false;
  return !s.segs.some(([a, b]) => hits(a, b, wide));
}

/** Whether `t` is what a note on `on` sits on: its target, but no text of it. */
const target = (t: Thing, on: string) => t.id === on && t.what !== "text";

/**
 * Whether a card's dotted line meets only its own target: nothing else solid, no text, space, card or line. It keeps
 * a badge's clearance from a badge, as the badge keeps from it.
 */
export function linkClear(s: Seating, [p, q]: Seg, on: string): boolean {
  for (const t of boxesIn(s)) {
    if (target(t, on)) continue;
    if (hits(p, q, t.ring === undefined ? t.rect : grow(t.rect, STEP.clear))) return false;
  }
  if (s.taken.some((t) => hits(p, q, t))) return false;
  return !s.segs.some((g) => g.edge !== on && meets(p, q, g[0], g[1]));
}

/** Least space between a footnote's number and anything else. The code and its history give no reason for 2 px. */
const NUMBER_CLEAR = 2;

/** Whether a footnote's number on target `on` at p keeps clear of everything but its target, its marks too. */
export function numberFree(s: Seating, on: string, p: Point): boolean {
  const r = NOTE.badge;
  const box = grow({ x: p.x - r, y: p.y - r, w: 2 * r, h: 2 * r }, NUMBER_CLEAR);
  if (s.segs.some(([a, b]) => hits(a, b, box))) return false;
  if (boxesIn(s).some((t) => !target(t, on) && overlaps(t.rect, box))) return false;
  if (s.taken.some((t) => overlaps(t, box))) return false;
  // As a card does, the number lies wholly inside a frame, or wholly outside it.
  const frames = s.room.things.filter((t) => t.what === "frame");
  return !frames.some((a) => overlaps(a.rect, box) && !contains(a.rect, box));
}
