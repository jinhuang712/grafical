// What the router keeps its tracks out of, asked by the five things (src/layout/things.ts) of what is placed before
// the edges are routed: the walls' space, the frames of the groups, the column lanes and the bands, and the bands'
// labels. The layers have no y yet, so each is drawn in rows: x as placed, y by the order of the layers alone. A
// track never runs along a frame's side; it may cross one. Pure.

import type { Rect } from "../../core/geometry.ts";
import { GROUP, LANE } from "../base/sizes.ts";
import {
  type DrawnBand,
  type DrawnGroup,
  type DrawnLane,
  type DrawnWall,
  type Thing,
  thingsOf,
} from "../things.ts";

/** Spans across, by layer or gutter, that a track may not take. */
export type Spans = Map<number, [number, number][]>;

/** How high a layer and a gutter are in rows: layer i lies from 4i to 4i + 2, and gutter i, below it, to 4i + 4. */
const HIGH = 2;
/** How far into the gutter above and below its layers a frame or a wall up and down reaches, as its head and foot do. */
const INTO = HIGH / 2;
const layerTop = (i: number) => 2 * HIGH * i;
const layerBottom = (i: number) => layerTop(i) + HIGH;
const gutterTop = (g: number) => layerBottom(g);

/** What is placed before routing, in rows. */
export interface Placed {
  /** Each wall up and down: its space across, and its first and last layer. */
  besideWalls: { id: string; x0: number; x1: number; top: number; bottom: number }[];
  /** Each wall across: its space across, and the gutter it lies in. */
  acrossWalls: { id: string; x0: number; x1: number; gutter: number }[];
  /** Each group's frame across, and its first and last layer. */
  groups: { id: string; x0: number; x1: number; top: number; bottom: number }[];
  /** Each column lane's frame across: it runs the whole height. */
  lanes: { id: string; x0: number; x1: number }[];
  /** Each band's frame across and its layer, with the label in its head. */
  bands: { id: string; x0: number; x1: number; layer: number; label?: { x: number; w: number } }[];
  /** How many layers there are. */
  layers: number;
}

const box = (x0: number, x1: number, y0: number, y1: number): Rect => ({
  x: x0,
  y: y0,
  w: x1 - x0,
  h: y1 - y0,
});

/** Every thing placed before routing, drawn in rows. */
export function placedThings(p: Placed): Thing[] {
  // A wall up and down reaches past its nodes, into the gutters above and below its layers.
  const walls: DrawnWall[] = [
    ...p.besideWalls.map((w) => ({
      id: w.id,
      rect: box(w.x0, w.x1, layerTop(w.top) - INTO, layerBottom(w.bottom) + INTO),
    })),
    // A wall across takes its own space in the gutter.
    ...p.acrossWalls.map((w) => ({
      id: w.id,
      rect: box(w.x0, w.x1, gutterTop(w.gutter), gutterTop(w.gutter) + HIGH),
    })),
  ];
  // A group's top and bottom lie in the gutters above and below its layers.
  const groups: DrawnGroup[] = p.groups.map((g) => ({
    id: g.id,
    rect: box(g.x0, g.x1, layerTop(g.top) - INTO, layerBottom(g.bottom) + INTO),
  }));
  const lanes: DrawnLane[] = p.lanes.map((l) => ({
    id: l.id,
    rect: box(l.x0, l.x1, -HIGH, layerTop(p.layers)),
  }));
  // A band's label sits in its head, in the gutter above its layer.
  const bands: DrawnBand[] = p.bands.map((b) => ({
    id: b.id,
    rect: box(b.x0, b.x1, layerTop(b.layer) - INTO, layerBottom(b.layer) + INTO),
    ...(b.label === undefined
      ? {}
      : {
          label: {
            bbox: box(
              b.label.x,
              b.label.x + b.label.w,
              layerTop(b.layer) - INTO,
              layerTop(b.layer),
            ),
          },
        }),
  }));
  return thingsOf({ walls, groups, lanes, bands });
}

/** Whether a thing reaches strictly into the rows from y0 to y1. */
const into = (t: Thing, y0: number, y1: number) => t.rect.y < y1 && t.rect.y + t.rect.h > y0;

/** A frame's two sides up and down. */
const sidesOf = (t: Thing) => [t.rect.x, t.rect.x + t.rect.w];

/** Adds a span to a layer's or a gutter's list. */
function add(m: Spans, k: number, span: [number, number]): void {
  m.set(k, [...(m.get(k) ?? []), span]);
}

/**
 * Where no vertical track may enter layer i from above, nor run through it: a text in the head above it, kept clear
 * as a group keeps its label; a space in its row; and a frame's side through its row, which no track runs along.
 */
export function forbidTopOf(things: Thing[], layers: number): Spans {
  const out: Spans = new Map();
  for (let i = 0; i < layers; i++) {
    const [above, top, bottom] = [layerTop(i) - HIGH, layerTop(i), layerBottom(i)];
    for (const t of things) {
      if (t.what === "text" && into(t, above, bottom))
        add(out, i, [t.rect.x - GROUP.labelClear, t.rect.x + t.rect.w + GROUP.labelClear]);
      if (t.what === "space" && into(t, top, bottom)) add(out, i, [t.rect.x, t.rect.x + t.rect.w]);
      if (t.what === "frame" && into(t, top, bottom))
        for (const x of sidesOf(t)) add(out, i, [x - LANE.lineClear, x + LANE.lineClear]);
    }
  }
  return out;
}

/** Where an edge between two nodes of layer i may not take the gutter above it: a space lies in it. */
export function spacesAboveOf(things: Thing[], layers: number): Spans {
  const out: Spans = new Map();
  for (let i = 0; i < layers; i++) {
    for (const t of things) {
      if (t.what === "space" && into(t, layerTop(i) - HIGH, layerTop(i)))
        add(out, i, [t.rect.x, t.rect.x + t.rect.w]);
    }
  }
  return out;
}

/** The x of each frame's side that runs through the whole of gutter g, by gutter: no label lies across one. */
export function gutterSidesOf(things: Thing[], layers: number): number[][] {
  return Array.from({ length: layers }, (_, g) => {
    const [y0, y1] = [gutterTop(g), gutterTop(g) + HIGH];
    const through = things.filter(
      (t) => t.what === "frame" && t.rect.y <= y0 && t.rect.y + t.rect.h >= y1,
    );
    return [...new Set(through.flatMap(sidesOf))];
  });
}
