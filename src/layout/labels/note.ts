// Notes (DECISIONS.md, "Notes as callouts or footnotes"): each note is drawn as a callout card beside what it is
// about, or, where the agent says so, as a numbered footnote: a number on its target and
// its text in a list at the bottom. A card keeps clear of every node, edge, text and
// other card, and lies wholly inside or outside each group, lane and band. Nothing
// moves to make room for one, and a card with no room refuses the write.

import type { Point, Rect } from "../../core/geometry.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { labelOf } from "../../objects/labels.ts";
import { nodesIn } from "../../objects/places.ts";
import type { Note } from "../../objects/texts/note.ts";
import type { Line, Measurer } from "../../text/types.ts";
import type { TypeRamp } from "../../theme/themes.ts";
import { alignedIn, lineHeight, placeLines } from "../base/lines.ts";
import { NOTE, STEP } from "../base/sizes.ts";
import type {
  PlacedText,
  SceneBadge,
  SceneEdge,
  SceneGroup,
  SceneNode,
  SceneNote,
} from "../scene/scene.ts";
import type { Thing } from "../scene/things.ts";
import {
  besideBox,
  besideLine,
  besideParts,
  cornerSpots,
  longest,
  midpoint,
  type Seg,
  type Spot,
  titleSpot,
} from "./note-spots.ts";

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

/** The lines a note's text wraps to in a card. */
export function cardLines(text: string, m: Measurer, T: TypeRamp): Line[] {
  return m.wrap(text, T.note, NOTE.wrap);
}

/** How much a footnote's text may run across: the list's width, less its number. */
const keyedWidth = (w: number) => w - 2 * NOTE.badge - NOTE.keyGap;

/** The name of a node, a group, a layer or a lane in a footnote: its label, or its id where it has none. */
function nameOf(d: Diagram, id: string): string {
  const labels = [
    d.layers.flatMap((l) => nodesIn(d, l)).find((n) => n.id === id)?.text,
    ...(d.groups ?? []).filter((g) => g.id === id).map((g) => labelOf(d, g.id)?.text),
    ...d.layers.filter((l) => l.id === id).map((l) => labelOf(d, l.id)?.text),
    ...(d.lanes ?? []).filter((x) => x.id === id).map((x) => labelOf(d, x.id)?.text),
  ];
  return labels.find((l) => l !== undefined) ?? id;
}

/**
 * A footnote's words in the list: its target's name first, so that the reader finds it
 * even where no number could be drawn on it: a node's or group's label, or an edge's ends.
 */
function footnoteText(d: Diagram, on: string, text: string): string {
  const edge = d.edges.find((e) => e.id === on);
  const name =
    edge === undefined ? nameOf(d, on) : `${nameOf(d, edge.from)} → ${nameOf(d, edge.to)}`;
  return `${name}: ${text}`;
}

/** The height of the footnote list for the notes on these targets; 0 for none. */
export function footnotesHeight(
  d: Diagram,
  footnotes: ReadonlySet<string>,
  width: number,
  m: Measurer,
  T: TypeRamp,
): number {
  const lh = lineHeight("note", m, T);
  const heights = (d.notes ?? [])
    .filter((x) => footnotes.has(x.on))
    .map((x) => {
      const lines = m.wrap(footnoteText(d, x.on, x.text), T.note, keyedWidth(width));
      return Math.max(lines.length * lh, 2 * NOTE.badge);
    });
  if (heights.length === 0) return 0;
  return heights.reduce((s, h) => s + h, 0) + NOTE.keyGap * (heights.length - 1);
}

/** Least space between a footnote's number and anything else. */
const NUMBER_CLEAR = 2;
/** A width no step's or footnote's number reaches, so that a number never wraps. */
const NUMBER_WRAP = 100;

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
interface Seating {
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

/** A note's target in the picture: a node's or a group's box, or an edge. */
interface Target {
  box: Rect | undefined;
  edge: SceneEdge | undefined;
}

/** A footnote waiting for its number: its target, where the target lies and its words. */
interface Keyed {
  on: string;
  at: Point;
  text: string;
}

/** The seating for the notes of a picture, with nothing taken yet. */
function seatingOf(room: NoteRoom, m: Measurer, T: TypeRamp): Seating {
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
function cardClear(s: Seating, card: Rect): boolean {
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
function linkClear(s: Seating, [p, q]: Seg, on: string): boolean {
  for (const t of boxesIn(s)) {
    if (target(t, on)) continue;
    if (hits(p, q, t.ring === undefined ? t.rect : grow(t.rect, STEP.clear))) return false;
  }
  if (s.taken.some((t) => hits(p, q, t))) return false;
  return !s.segs.some((g) => g.edge !== on && meets(p, q, g[0], g[1]));
}

/** Where a note's target lies: a box's top left, the middle of an edge's longest part, or the origin. */
function anchorOf(target: Target): Point {
  if (target.box !== undefined) return { x: target.box.x, y: target.box.y };
  if (target.edge !== undefined) return midpoint(longest(target.edge.points));
  return { x: 0, y: 0 };
}

/** The places a card of w by h tries beside its target, in order. */
function cardSpots(target: Target, w: number, h: number): Spot[] {
  if (target.box !== undefined) return besideBox(target.box, w, h);
  if (target.edge !== undefined) return besideLine(longest(target.edge.points), w, h);
  return [];
}

/** A callout card at the first clear place beside its target, or blocked at its first place when none is clear. */
function placeCard(s: Seating, x: Note, target: Target, at: Point): SceneNote {
  const lines = cardLines(x.text, s.m, s.T);
  const w = Math.ceil(Math.max(0, ...lines.map((l) => l.width)) + 2 * NOTE.padX);
  const h = Math.ceil(lines.length * s.lh + 2 * NOTE.padY);
  const spots = cardSpots(target, w, h);
  const free = spots.find((spot) => cardClear(s, spot.card) && linkClear(s, spot.link, x.on));
  const spot = free ??
    spots[0] ?? {
      card: { x: at.x, y: at.y, w, h },
      link: [at, at],
    };
  s.taken.push(spot.card);
  const room = spot.card.w - 2 * NOTE.padX;
  const inCard = alignedIn(x.align ?? "left", spot.card.x + NOTE.padX, room);
  return {
    on: x.on,
    as: "callout",
    card: spot.card,
    link: { a: spot.link[0], b: spot.link[1] },
    text: placeLines("note", lines, { ...inCard, top: spot.card.y + NOTE.padY }, s.m, s.T),
    ...(free === undefined ? { blocked: true as const } : {}),
  };
}

/** Whether a footnote's number on target `on` at p keeps clear of everything but its target, its marks too. */
function numberFree(s: Seating, on: string, p: Point): boolean {
  const r = NOTE.badge;
  const box = grow({ x: p.x - r, y: p.y - r, w: 2 * r, h: 2 * r }, NUMBER_CLEAR);
  if (s.segs.some(([a, b]) => hits(a, b, box))) return false;
  if (boxesIn(s).some((t) => !target(t, on) && overlaps(t.rect, box))) return false;
  if (s.taken.some((t) => overlaps(t, box))) return false;
  // As a card does, the number lies wholly inside a frame, or wholly outside it.
  const frames = s.room.things.filter((t) => t.what === "frame");
  return !frames.some((a) => overlaps(a.rect, box) && !contains(a.rect, box));
}

/** The places a footnote's number tries on its target: a node's corners, after a group's label, beside an edge. */
function numberSpots(s: Seating, on: string): Point[] {
  const node = s.nodeRect.get(on);
  if (node !== undefined) return cornerSpots(node);
  const group = s.groupRect.get(on);
  if (group !== undefined) return [titleSpot(group)];
  const edge = s.edgeOf.get(on);
  if (edge !== undefined) return besideParts(edge.points);
  return [];
}

/** A footnote's number on its target: a free corner of a node, after a group's label, beside an edge. */
function markOn(s: Seating, on: string, n: number): SceneBadge | undefined {
  const r = NOTE.badge;
  // Where no place is clear, the number is left off the picture, and the list names
  // the target instead.
  const p = numberSpots(s, on).find((q) => numberFree(s, on, q));
  if (p === undefined) return undefined;
  s.taken.push({ x: p.x - r, y: p.y - r, w: 2 * r, h: 2 * r });
  return numberBadge(n, { x: p.x, y: p.y }, r, s.m, s.T);
}

/** The footnotes, numbered in reading order of their targets and listed in that order, into `out`. */
function placeFootnotes(s: Seating, d: Diagram, keyed: Keyed[], out: Map<string, SceneNote>): void {
  const { m, T, lh, room } = s;
  keyed.sort((a, b) => a.at.y - b.at.y || a.at.x - b.at.x || (a.on < b.on ? -1 : 1));
  const r = NOTE.badge;
  let y = room.list.y;
  keyed.forEach((k, i) => {
    const n = i + 1;
    const lines = m.wrap(footnoteText(d, k.on, k.text), T.note, keyedWidth(room.list.w));
    const layerH = Math.max(lines.length * lh, 2 * r);
    // The number sits level with the first line of its text.
    const first = Math.max(lh, 2 * r);
    const key = numberBadge(n, { x: room.list.x + r, y: y + first / 2 }, r, m, T);
    const top = y + (first - lh) / 2;
    const text = placeLines(
      "note",
      lines,
      { x: room.list.x + 2 * r + NOTE.keyGap, top, align: "start" },
      m,
      T,
    );
    const mark = markOn(s, k.on, n);
    out.set(k.on, { on: k.on, as: "footnote", number: n, ...(mark ? { mark } : {}), key, text });
    y += layerH + NOTE.keyGap;
  });
}

/**
 * Every note: a footnote when its target is in `footnotes`, as the agent states, and a
 * callout card at the first place beside its target that is clear otherwise. A card with no
 * clear place takes the first place anyway and is marked blocked: no note becomes a
 * footnote unless the agent says so (DECISIONS.md, "Notes as callouts or footnotes").
 */
export function placeNotes(
  d: Diagram,
  footnotes: ReadonlySet<string>,
  room: NoteRoom,
  m: Measurer,
  T: TypeRamp,
): SceneNote[] {
  const notes = d.notes ?? [];
  if (notes.length === 0) return [];
  const s = seatingOf(room, m, T);
  const out = new Map<string, SceneNote>();
  const keyed: Keyed[] = [];
  for (const x of notes) {
    const box = s.nodeRect.get(x.on) ?? s.groupRect.get(x.on)?.rect;
    const target = { box, edge: s.edgeOf.get(x.on) };
    const at = anchorOf(target);
    if (footnotes.has(x.on)) keyed.push({ on: x.on, at, text: x.text });
    else out.set(x.on, placeCard(s, x, target, at));
  }
  placeFootnotes(s, d, keyed, out);
  return notes.flatMap((x) => out.get(x.on) ?? []);
}

/** A numbered circle of radius r centred at (x, y): a footnote's number, or an edge's step (DECISIONS.md, "Step badges ride the edge"). */
export function numberBadge(n: number, at: Point, r: number, m: Measurer, T: TypeRamp): SceneBadge {
  const { x, y } = at;
  const lines = m.wrap(String(n), T.note, NUMBER_WRAP);
  const lh = lineHeight("note", m, T);
  const label: PlacedText = placeLines(
    "note",
    lines,
    { x, top: y - lh / 2, align: "middle" },
    m,
    T,
  );
  return { x, y, r, label };
}
