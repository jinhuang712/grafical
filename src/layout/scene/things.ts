// What each drawn thing is, for every part that keeps one thing clear of another. Each sort of drawn thing says once which of five things it is, and when it is drawn; the
// layout's stages, the checker and the renderer ask `thingsOf` by those five and name no sort. Pure.

import type { Point, Rect, Segment } from "../../core/geometry.ts";
import { segmentsOf } from "../../core/geometry.ts";
import type { PlacedText, Scene, SceneBadge, SceneNote, SceneWall } from "./scene.ts";

/**
 * The five things. Solid: nothing is drawn over it, and edges go round it. Text: words or a picture outside a node,
 * which an edge does not cross and another text keeps off. Frame: a region's outline, which a text lies wholly inside or
 * outside. Line: an edge, or another line drawn as one. Space: room no text enters, which an edge crosses only where
 * allowed.
 */
export type What = "solid" | "text" | "frame" | "line" | "space";

/**
 * Where a thing's place comes from: fixed by the facts, stated or following from fixed things alone; routed, an edge's
 * route; or seated by the engine clear of the edges (a "stated-" sort is the fixed one of two). A later tier keeps off
 * an earlier one by which of the five it is: round a solid or a text, across a frame but never along it, through a
 * space only where it lets it.
 */
export type Tier = "fixed" | "routed" | "seated";

/**
 * Each sort of drawn thing: which of the five it is, its tier, and the stage at which its place is settled. A thing
 * keeps clear of what was settled before it; two of one stage, of each other once.
 */
export const SORTS = {
  node: { what: "solid", tier: "fixed", stage: 0 },
  "cell-text": { what: "solid", tier: "fixed", stage: 0 },
  bar: { what: "solid", tier: "fixed", stage: 0 },
  mark: { what: "text", tier: "fixed", stage: 0 },
  group: { what: "frame", tier: "fixed", stage: 0 },
  band: { what: "frame", tier: "fixed", stage: 0 },
  lane: { what: "frame", tier: "fixed", stage: 0 },
  title: { what: "text", tier: "fixed", stage: 1 },
  subtitle: { what: "text", tier: "fixed", stage: 1 },
  caption: { what: "text", tier: "fixed", stage: 1 },
  legend: { what: "text", tier: "fixed", stage: 1 },
  "side-text": { what: "text", tier: "fixed", stage: 1 },
  "lane-head": { what: "text", tier: "fixed", stage: 1 },
  "band-label": { what: "text", tier: "fixed", stage: 2 },
  edge: { what: "line", tier: "routed", stage: 3 },
  "stated-bar-label": { what: "text", tier: "fixed", stage: 4 },
  "bar-label": { what: "text", tier: "seated", stage: 4 },
  "stated-title": { what: "text", tier: "fixed", stage: 4 },
  "group-title": { what: "text", tier: "seated", stage: 4 },
  heading: { what: "text", tier: "fixed", stage: 4 },
  wall: { what: "space", tier: "fixed", stage: 5 },
  "edge-label": { what: "text", tier: "seated", stage: 6 },
  "wall-label": { what: "text", tier: "seated", stage: 7 },
  "wall-line": { what: "line", tier: "seated", stage: 7 },
  step: { what: "text", tier: "seated", stage: 8 },
  note: { what: "text", tier: "seated", stage: 9 },
  "note-line": { what: "line", tier: "seated", stage: 9 },
  "footnote-number": { what: "text", tier: "seated", stage: 9 },
} as const satisfies Record<string, { what: What; tier: Tier; stage: number }>;

/** The sorts of a group's title, wherever its place comes from. */
export const TITLE_SORTS: readonly Sort[] = ["stated-title", "group-title"];

export type Sort = keyof typeof SORTS;

/** A drawn thing: the element it is or belongs to, its sort, which of the five it is, and the box it draws. */
export interface Thing {
  /** The element, as a defect names it. */
  id: string;
  sort: Sort;
  what: What;
  tier: Tier;
  stage: number;
  rect: Rect;
  /** The element it sits on or in, which it never keeps clear of: a mark's node, an edge's label's edge. */
  on?: string;
  /** A line's runs, as drawn. */
  runs?: Segment[];
  /** A line's points, as drawn: one list for each piece. */
  pieces?: Point[][];
  /** A round thing's ring: a badge. */
  ring?: SceneBadge;
  /** true: no place was clear for it, and the write is refused; it is still drawn where it stands. */
  blocked?: true;
  /** true: it runs across the picture: an edge may pass it, and no region holds it (DECISIONS.md, "A layer with no node as one bar"). */
  across?: true;
}

/** An edge as far as what it draws: its route, its label's box and its badge. */
export interface DrawnEdge {
  id: string;
  points: Point[];
  label?: { bbox: Rect };
  step?: SceneBadge;
  blocked?: string[];
}

/** A text as far as what it draws: its box. */
type DrawnText = { bbox: Rect };
/** A region or a wall as far as what it draws: its box, what is placed on it so far, and whether its label is stated. */
type Boxed = { id: string; rect: Rect };
export type DrawnGroup = Boxed & { label?: DrawnText; sublabel?: DrawnText; stated?: true };
export type DrawnBand = Boxed & { bar?: true; label?: DrawnText; blocked?: true; stated?: true };
/** A node as far as what it draws: its box and its marks. */
type DrawnNode = { id: string; rect: Rect; marks?: { rect: Rect }[] };
export type DrawnLane = Boxed & { head?: Rect };
export type DrawnWall = Boxed & { label?: DrawnText; line?: SceneWall["line"]; blocked?: true };

/** The parts of a scene that hold texts of their own and nothing else. */
type SceneTexts = "title" | "subtitle" | "note" | "legend" | "texts";

/** What has been drawn so far: the finished scene, the parts a stage of the layout has made, or what is placed before the edges are routed. */
export type Drawn = {
  edges?: DrawnEdge[];
  groups?: DrawnGroup[];
  bands?: DrawnBand[];
  lanes?: DrawnLane[];
  walls?: DrawnWall[];
  headings?: { id: string; label: DrawnText }[];
  nodes?: DrawnNode[];
} & Partial<Pick<Scene, SceneTexts | "legendFrame" | "notes">>;

/** A thing of a sort, with what its sort is. */
function thing(id: string, sort: Sort, rect: Rect, more: Partial<Thing> = {}): Thing {
  const { what, tier, stage } = SORTS[sort];
  return { id, sort, what, tier, stage, rect, ...more };
}

/** The box around a badge's ring. */
export function ringBox(b: { x: number; y: number; r: number }): Rect {
  return { x: b.x - b.r, y: b.y - b.r, w: 2 * b.r, h: 2 * b.r };
}

/** The box around a line's points. */
function boxOf(points: Point[]): Rect {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** A line of pieces. */
function line(id: string, sort: Sort, pieces: Point[][], more: Partial<Thing> = {}): Thing {
  return thing(id, sort, boxOf(pieces.flat()), {
    pieces,
    runs: pieces.flatMap((p) => segmentsOf(p)),
    ...more,
  });
}

/** The nodes, their marks, and the texts in cells and at the sides. */
function solidsAndMarks(d: Drawn): Thing[] {
  const out: Thing[] = [];
  for (const n of d.nodes ?? []) {
    out.push(thing(n.id, "node", n.rect));
    for (const mk of n.marks ?? []) out.push(thing(n.id, "mark", mk.rect, { on: n.id }));
  }
  for (const x of d.texts ?? []) {
    out.push(thing(x.id, x.place === "cell" ? "cell-text" : "side-text", x.rect));
  }
  return out;
}

/** What a thing carries of an element's `blocked`: set when no place was clear for it. */
const blockedOf = (x: { blocked?: unknown }): Partial<Thing> =>
  x.blocked === undefined ? {} : { blocked: true };

/** A group's frame and its title, the label and the sublabel. */
function groupThings(g: DrawnGroup): Thing[] {
  const titles = [g.label, g.sublabel].flatMap((t) => (t === undefined ? [] : [t]));
  return [
    thing(g.id, "group", g.rect),
    ...titles.map((t) =>
      thing(g.id, g.stated === true ? "stated-title" : "group-title", t.bbox, { on: g.id }),
    ),
  ];
}

/** A band's frame and label, or a bar and its label. */
function bandThings(b: DrawnBand): Thing[] {
  const bar = b.bar === true;
  const out = [thing(b.id, bar ? "bar" : "band", b.rect, bar ? { across: true } : {})];
  if (b.label === undefined) return out;
  const more = { on: b.id, ...blockedOf(b) };
  const sort = b.stated === true ? "stated-bar-label" : "bar-label";
  return [...out, thing(b.id, bar ? sort : "band-label", b.label.bbox, more)];
}

/** The groups, bands, bars and lanes, with their labels and heads, and the columns' headings. */
function regions(d: Drawn): Thing[] {
  return [
    ...(d.groups ?? []).flatMap(groupThings),
    ...(d.bands ?? []).flatMap(bandThings),
    // One footprint for a lane's label: the head drawn around it.
    ...(d.lanes ?? []).flatMap((x) => [
      thing(x.id, "lane", x.rect),
      ...(x.head === undefined ? [] : [thing(x.id, "lane-head", x.head, { on: x.id })]),
    ]),
    ...(d.headings ?? []).map((h) => thing(h.id, "heading", h.label.bbox)),
  ];
}

/** The picture's own words: title, subtitle, caption and legend. */
function pictureTexts(d: Drawn): Thing[] {
  const out: Thing[] = [];
  const named: [Sort, PlacedText | undefined][] = [
    ["title", d.title],
    ["subtitle", d.subtitle],
    ["caption", d.note],
  ];
  for (const [sort, t] of named) if (t !== undefined) out.push(thing(sortName(sort), sort, t.bbox));
  // The legend's footprint is the frame it is drawn in, when it has one, or else its entries.
  if (d.legendFrame !== undefined) out.push(thing("legend", "legend", d.legendFrame));
  else {
    (d.legend ?? []).forEach((it, i) => {
      out.push(
        thing(`legend-${i}`, "legend", it.rect),
        thing(`legend-${i}`, "legend", it.label.bbox),
      );
    });
  }
  return out;
}

/** The id the picture's own words go by: the caption is the scene's note. */
const sortName = (sort: Sort): string => (sort === "caption" ? "note" : sort);

/** The edges, their labels and their badges. */
function edges(d: Drawn): Thing[] {
  const out: Thing[] = [];
  for (const e of d.edges ?? []) {
    const blocked = e.blocked === undefined ? {} : { blocked: true as const };
    out.push(line(e.id, "edge", [e.points]));
    if (e.label !== undefined)
      out.push(thing(e.id, "edge-label", e.label.bbox, { on: e.id, ...blocked }));
    if (e.step !== undefined) {
      out.push(thing(e.id, "step", ringBox(e.step), { on: e.id, ring: e.step, ...blocked }));
    }
  }
  return out;
}

/** A wall's line as drawn: the pieces between its gaps. */
function wallPieces(l: NonNullable<SceneWall["line"]>): Point[][] {
  const across = l.a.y === l.b.y;
  const at = (v: number): Point => (across ? { x: v, y: l.a.y } : { x: l.a.x, y: v });
  const [lo, hi] = across ? [l.a.x, l.b.x] : [l.a.y, l.b.y];
  const pieces: Point[][] = [];
  let from = lo;
  for (const [g0, g1] of l.gaps ?? []) {
    if (g0 > from) pieces.push([at(from), at(Math.min(g0, hi))]);
    from = Math.max(from, g1);
  }
  if (from < hi) pieces.push([at(from), at(hi)]);
  return pieces;
}

/** The walls: their space, their labels and their lines. */
function walls(d: Drawn): Thing[] {
  const out: Thing[] = [];
  for (const w of d.walls ?? []) {
    out.push(thing(w.id, "wall", w.rect));
    const blocked = w.blocked === true ? { blocked: true as const } : {};
    if (w.label !== undefined)
      out.push(thing(w.id, "wall-label", w.label.bbox, { on: w.id, ...blocked }));
    if (w.line !== undefined) out.push(line(w.id, "wall-line", wallPieces(w.line), { on: w.id }));
  }
  return out;
}

/** A note: its card or its words in the list, its dotted line, and its numbers, each by the note's target. */
function noteThings(x: SceneNote): Thing[] {
  const blocked = x.blocked === true ? { blocked: true as const } : {};
  const out = [thing(x.on, "note", x.card ?? x.text.bbox, blocked)];
  if (x.link !== undefined)
    out.push(line(x.on, "note-line", [[x.link.a, x.link.b]], { on: x.on, ...blocked }));
  // A footnote's number sits on its target.
  for (const b of [x.mark, x.key]) {
    if (b !== undefined)
      out.push(thing(x.on, "footnote-number", ringBox(b), { on: x.on, ring: b }));
  }
  return out;
}

/** Every thing drawn so far, in the order their places are settled. */
export function thingsOf(d: Drawn): Thing[] {
  const all = [
    ...solidsAndMarks(d),
    ...regions(d),
    ...pictureTexts(d),
    ...edges(d),
    ...walls(d),
    ...(d.notes ?? []).flatMap(noteThings),
  ];
  return all
    .map((t, i) => ({ t, i }))
    .sort((p, q) => p.t.stage - q.t.stage || p.i - q.i)
    .map((x) => x.t);
}

/** Whether `a` sits on or in `b`: what a thing sits on is the solid, the frame, the line or the space its `on` names. */
const sitsOn = (a: Thing, b: Thing) => a.on === b.id && b.what !== "text";

/** Whether a and b are parts of one thing, or one sits on the other: such never keep clear of each other. */
export function together(a: Thing, b: Thing): boolean {
  return (a.id === b.id && a.sort === b.sort) || sitsOn(a, b) || sitsOn(b, a);
}

/** The box of every element an edge may end at or a wall may name, by its id: what is solid or a frame. */
export function boxesOf(d: Drawn): Map<string, Rect> {
  const out = new Map<string, Rect>();
  for (const t of thingsOf(d)) if (t.what === "solid" || t.what === "frame") out.set(t.id, t.rect);
  return out;
}
