// What the router keeps its tracks out of: every thing of the fixed tier (src/layout/things.ts), asked by which of the
// five it is. The layers have no y yet, so each thing is drawn in rows: x as placed, y by the order of the layers and
// of a gutter's rooms alone. A track goes round a solid and a text, crosses a frame but never runs along one, and
// crosses a space only where it lets the edge through (walls across, per edge, in the router). Pure.

import type { Rect } from "../../core/geometry.ts";
import type { GroupTitle } from "../../objects/texts/label.ts";
import { GROUP, LANE } from "../base/sizes.ts";
import {
  type DrawnBand,
  type DrawnGroup,
  type DrawnLane,
  type DrawnWall,
  type Thing,
  thingsOf,
} from "../scene/things.ts";

/** Spans across, by layer or gutter, that a track may not take. */
export type Spans = Map<number, [number, number][]>;

/**
 * The rows of a layer and of the gutter below it, as the layout stacks them down the page: the layer's nodes; the
 * feet of the groups that end there; the gutter's tracks; the space of the walls across; the heads of the layer below,
 * where its band's label, its groups' titles and the tops of its frames lie. A lane's border between layers runs
 * below the tracks and walls, at the top of the heads.
 */
const ROWS = { layer: 4, foot: 1, tracks: 2, space: 1, head: 2 };
/** How far a corner mark reaches past its node's top or bottom, in rows. */
const NUB = 0.25;
const PERIOD = ROWS.layer + ROWS.foot + ROWS.tracks + ROWS.space + ROWS.head;
const layerTop = (i: number) => PERIOD * i;
const layerBottom = (i: number) => layerTop(i) + ROWS.layer;
const tracksTop = (g: number) => layerBottom(g) + ROWS.foot;
const tracksBottom = (g: number) => tracksTop(g) + ROWS.tracks;
const spaceTop = (g: number) => tracksBottom(g);
const headTop = (i: number) => layerTop(i) - ROWS.head;
/** A frame's top lies in the middle of its head, and its bottom in the middle of its foot: a title sits either side. */
const frameTop = (i: number) => layerTop(i) - ROWS.head / 2;
const frameBottom = (i: number) => layerBottom(i) + ROWS.foot / 2;

/** What is placed before routing, in rows. */
export interface Placed {
  /** Each wall up and down: its space across, and its first and last layer. */
  besideWalls: { id: string; x0: number; x1: number; top: number; bottom: number }[];
  /** Each wall across: its space across, and the gutter it lies in. */
  acrossWalls: { id: string; x0: number; x1: number; gutter: number }[];
  /** Each group's frame across, its first and last layer, and its title where the agent stated its place. */
  groups: {
    id: string;
    x0: number;
    x1: number;
    top: number;
    bottom: number;
    title?: { x: number; w: number; at: GroupTitle };
  }[];
  /** Each column lane's frame across: it runs the whole height, with its head at the top. */
  lanes: { id: string; x0: number; x1: number }[];
  /** Each lane that runs as layers: its first and last layer. It reaches across everything, so its sides are no x yet. */
  layerLanes: { id: string; first: number; last: number }[];
  /** Each column's heading across, above everything. */
  headings: { id: string; x0: number; x1: number }[];
  /** Each band's frame across and its layer, with the label in its head. */
  bands: { id: string; x0: number; x1: number; layer: number; label?: { x: number; w: number } }[];
  /** Each bar whose label sits at the agent's stated fraction: the label across, in the bar's layer. */
  bars: { id: string; x0: number; x1: number; layer: number; label: { x: number; w: number } }[];
  /** Each node across and its layer, with each mark at its corners: the mark's span across, and whether it sits on the top. */
  nodes: {
    id: string;
    x0: number;
    x1: number;
    layer: number;
    marks: { x0: number; x1: number; top: boolean }[];
  }[];
  /** How many layers there are. */
  layers: number;
}

const box = (x0: number, x1: number, y0: number, y1: number): Rect => ({
  x: x0,
  y: y0,
  w: x1 - x0,
  h: y1 - y0,
});

/** The walls, in rows: one up and down reaches into the head above and the foot below its layers. */
function wallsOf(p: Placed): DrawnWall[] {
  return [
    ...p.besideWalls.map((w) => ({
      id: w.id,
      rect: box(w.x0, w.x1, headTop(w.top), layerBottom(w.bottom) + ROWS.foot),
    })),
    ...p.acrossWalls.map((w) => ({
      id: w.id,
      rect: box(w.x0, w.x1, spaceTop(w.gutter), spaceTop(w.gutter) + ROWS.space),
    })),
  ];
}

/** The groups, in rows: a frame from its first layer's head to its last layer's foot, and a title at its stated place. */
function groupsOf(p: Placed): DrawnGroup[] {
  return p.groups.map((g) => {
    const [y0, y1] = [frameTop(g.top), frameBottom(g.bottom)];
    const t = g.title;
    return {
      id: g.id,
      rect: box(g.x0, g.x1, y0, y1),
      ...(t === undefined
        ? {}
        : {
            label: { bbox: spanBox(t, ...titleRows(t.at, g.top, g.bottom)) },
            stated: true as const,
          }),
    };
  });
}

/**
 * The lanes, in rows. A column lane runs the whole height, with its head above the first layer's heads; a column's
 * heading sits above it. A lane that runs as layers reaches across everything, from the border above its first layer
 * to the one below its last.
 */
function lanesOf(p: Placed): {
  lanes: DrawnLane[];
  headings: { id: string; label: { bbox: Rect } }[];
} {
  const top = headTop(0) - 2 * NUB;
  const lanes: DrawnLane[] = [
    ...p.lanes.map((l) => ({
      id: l.id,
      rect: box(l.x0, l.x1, top, layerTop(p.layers)),
      head: box(l.x0, l.x1, top, headTop(0)),
    })),
    ...p.layerLanes.map((l) => ({
      id: l.id,
      rect: box(
        Number.NEGATIVE_INFINITY,
        Number.POSITIVE_INFINITY,
        headTop(l.first),
        l.last === p.layers - 1 ? layerBottom(l.last) + ROWS.foot : headTop(l.last + 1),
      ),
    })),
  ];
  const headings = p.headings.map((h) => ({
    id: h.id,
    label: { bbox: box(h.x0, h.x1, top - 2 * NUB, top) },
  }));
  return { lanes, headings };
}

/** A text's box across from x as wide as w, from row y0 to row y1. */
const spanBox = (t: { x: number; w: number }, y0: number, y1: number) =>
  box(t.x, t.x + t.w, y0, y1);

/** The bands and bars, in rows: a band's label in its head; a bar's stated label in its layer's row. */
function bandsOf(p: Placed): DrawnBand[] {
  const bands = p.bands.map((b) => {
    const label = b.label && { bbox: spanBox(b.label, frameTop(b.layer), layerTop(b.layer)) };
    const rect = box(b.x0, b.x1, frameTop(b.layer), frameBottom(b.layer));
    return { id: b.id, rect, ...(label === undefined ? {} : { label }) };
  });
  const bars = p.bars.map((b) => {
    const [y0, y1] = [layerTop(b.layer), layerBottom(b.layer)];
    const label = { bbox: spanBox(b.label, y0 + NUB, y1 - NUB) };
    return {
      id: b.id,
      rect: box(b.x0, b.x1, y0, y1),
      bar: true as const,
      stated: true as const,
      label,
    };
  });
  return [...bands, ...bars];
}

/** The nodes, in rows, with their corner marks: each reaches a little past its node's top or bottom. */
function nodesOf(p: Placed) {
  return p.nodes.map((n) => ({
    id: n.id,
    rect: box(n.x0, n.x1, layerTop(n.layer), layerBottom(n.layer)),
    marks: n.marks.map((mk) => {
      const y = mk.top ? layerTop(n.layer) : layerBottom(n.layer);
      return { rect: box(mk.x0, mk.x1, y - NUB, y + NUB) };
    }),
  }));
}

/** Every thing of the fixed tier placed before routing, drawn in rows. */
export function placedThings(p: Placed): Thing[] {
  const { lanes, headings } = lanesOf(p);
  const things = thingsOf({
    nodes: nodesOf(p),
    walls: wallsOf(p),
    groups: groupsOf(p),
    lanes,
    bands: bandsOf(p),
    headings,
  });
  return things.filter((t) => t.tier === "fixed");
}

/**
 * The rows a group's title at a stated place takes, for a group from layer top to layer bottom: either side of its
 * frame's top in the head, or of its bottom in the foot, or along its left or right side about the stated fraction.
 */
function titleRows(at: GroupTitle, top: number, bottom: number): [number, number] {
  const [y0, y1] = [frameTop(top), frameBottom(bottom)];
  const outside = at.place === "outside";
  if (at.side === "top") return outside ? [headTop(top), y0] : [y0, layerTop(top)];
  if (at.side === "bottom") return outside ? [y1, tracksTop(bottom)] : [layerBottom(bottom), y1];
  // Along a side it lands at its fraction of the group's height, which the gutters inside the group decide only once
  // the edges are routed: it may lie up to half a layer and gutter either side of that point, within the group's layers.
  const y = y0 + at.at * (y1 - y0);
  return [Math.max(y - PERIOD / 2, layerTop(top)), Math.min(y + PERIOD / 2, layerBottom(bottom))];
}

/** Whether a thing reaches strictly into the rows from y0 to y1. */
const into = (t: Thing, y0: number, y1: number) => t.rect.y < y1 && t.rect.y + t.rect.h > y0;

/** A frame's two sides up and down, where it has them across. */
const sidesOf = (t: Thing) => [t.rect.x, t.rect.x + t.rect.w].filter(Number.isFinite);

/** Adds a span to a layer's or a gutter's list. */
function add(m: Spans, k: number, span: [number, number]): void {
  m.set(k, [...(m.get(k) ?? []), span]);
}

/** A frame's side kept clear by a track, which never runs along it. */
const sideSpan = (x: number): [number, number] => [x - LANE.lineClear, x + LANE.lineClear];

/** A text's span kept clear by a track, which goes round it. */
const textSpan = (t: Thing): [number, number] => [
  t.rect.x - GROUP.labelClear,
  t.rect.x + t.rect.w + GROUP.labelClear,
];

/** The x of each frame's side that runs through the whole of gutter g's tracks, by gutter: no label lies across one. */
export function gutterSidesOf(things: Thing[], layers: number): number[][] {
  return Array.from({ length: layers }, (_, g) => {
    const through = things.filter(
      (t) =>
        t.what === "frame" && t.rect.y <= tracksTop(g) && t.rect.y + t.rect.h >= tracksBottom(g),
    );
    return [...new Set(through.flatMap(sidesOf))];
  });
}

/**
 * Where no vertical track may cross from gutter g's tracks into layer g + 1 (g = -1: from above the first layer), by
 * that layer: a text from the tracks to the layer's top, its heads and its nodes' top marks among them; a wall's space
 * in its heads or its row, as a wall up and down takes; and the side of a frame that runs through the tracks. A wall
 * across, below the tracks, is closed only to the edges it does not let through (the router's walls).
 */
export function forbidTopOf(things: Thing[], layers: number): Spans {
  const out: Spans = new Map();
  const sides = gutterSidesOf(things, layers);
  for (let i = 0; i < layers; i++) {
    for (const t of things) {
      if (t.what === "text" && into(t, tracksTop(i - 1), layerTop(i))) add(out, i, textSpan(t));
      if (t.what === "space" && into(t, headTop(i), layerBottom(i)))
        add(out, i, [t.rect.x, t.rect.x + t.rect.w]);
    }
    for (const x of sides[i - 1] ?? []) add(out, i, sideSpan(x));
  }
  return out;
}

/**
 * Where no vertical track may leave layer i downward into gutter i's tracks, by layer: a text from the layer's bottom
 * to the tracks' bottom, its nodes' bottom marks and its feet among them; and the side of a frame that runs through the
 * tracks.
 */
export function forbidBottomOf(things: Thing[], layers: number): Spans {
  const out: Spans = new Map();
  const sides = gutterSidesOf(things, layers);
  for (let i = 0; i < layers; i++) {
    for (const t of things) {
      if (t.what === "text" && into(t, layerBottom(i), tracksBottom(i))) add(out, i, textSpan(t));
    }
    for (const x of sides[i] ?? []) add(out, i, sideSpan(x));
  }
  return out;
}

/**
 * Where no vertical track may run through layer i, past its nodes: where none may enter or leave it, and every text,
 * space and frame's side in its row.
 */
export function forbidThroughOf(things: Thing[], layers: number): Spans {
  const out = forbidTopOf(things, layers);
  for (const [i, spans] of forbidBottomOf(things, layers)) for (const s of spans) add(out, i, s);
  for (let i = 0; i < layers; i++) {
    for (const t of things) {
      if (!into(t, layerTop(i), layerBottom(i))) continue;
      if (t.what === "text") add(out, i, textSpan(t));
      if (t.what === "space") add(out, i, [t.rect.x, t.rect.x + t.rect.w]);
      if (t.what === "frame") for (const x of sidesOf(t)) add(out, i, sideSpan(x));
    }
  }
  return out;
}

/**
 * Where an edge between two nodes of layer i may not take the gutter above it, by layer: a space lies between the
 * tracks and the layer, or a frame's top or bottom lies along the tracks, where the edge would run along it.
 */
export function closedAboveOf(things: Thing[], layers: number): Spans {
  const out: Spans = new Map();
  for (let i = 0; i < layers; i++) {
    const [y0, y1] = [tracksTop(i - 1), tracksBottom(i - 1)];
    for (const t of things) {
      const [x0, x1] = [t.rect.x, t.rect.x + t.rect.w];
      if (t.what === "space" && into(t, y0, layerTop(i))) add(out, i, [x0, x1]);
      const ends = [t.rect.y, t.rect.y + t.rect.h];
      if (t.what === "frame" && ends.some((y) => y > y0 && y < y1)) add(out, i, [x0, x1]);
    }
  }
  return out;
}

/** Where a text lies along gutter g's tracks, by gutter: no run along the gutter crosses one. */
export function gutterTextsOf(things: Thing[], layers: number): [number, number][][] {
  return Array.from({ length: layers }, (_, g) =>
    things.filter((t) => t.what === "text" && into(t, tracksTop(g), tracksBottom(g))).map(textSpan),
  );
}
