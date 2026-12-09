// Notes (DECISIONS.md, "Notes as callouts or footnotes"): each note is drawn as a callout card beside what it is
// about, or, where the agent says so, as a numbered footnote: a number on its target and
// its text in a list at the bottom. A card keeps clear of every node, edge, text and
// other card, and lies wholly inside or outside each group, lane and band. Nothing
// moves to make room for one, and a card with no room refuses the write. What keeps clear is note-clear.ts's.

import type { Point, Rect } from "../../core/geometry.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { labelOf } from "../../objects/labels.ts";
import { nodesIn } from "../../objects/places.ts";
import type { Note } from "../../objects/texts/note.ts";
import type { Line, Measurer } from "../../text/types.ts";
import type { TypeRamp } from "../../theme/themes.ts";
import { alignedIn, lineHeight, placeLines } from "../base/lines.ts";
import { NOTE } from "../base/sizes.ts";
import type { PlacedText, SceneBadge, SceneEdge, SceneNote } from "../scene/scene.ts";
import {
  cardClear,
  linkClear,
  type NoteRoom,
  numberFree,
  type Seating,
  seatingOf,
} from "./note-clear.ts";
import {
  besideBox,
  besideLine,
  besideParts,
  cornerSpots,
  longest,
  midpoint,
  type Spot,
  titleSpot,
} from "./note-spots.ts";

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

/** A width no step's or footnote's number reaches, so that a number never wraps. */
const NUMBER_WRAP = 100;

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
