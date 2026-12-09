// What a shape answers (DESIGNS.md, "Looks are free, while shape and dash follow the type"). A shape is one file
// that exports one ShapeDef, and index.ts holds them by name, so that layout, the checker and the renderer ask the
// shape and never branch on what it is.

import type { Point, Rect } from "../core/geometry.ts";
import type { Shape } from "./index.ts";
import type { SizeStep } from "./sizes.ts";

/** A node as the renderer draws it: its box, its paint, and the radius of a box's corners. */
export interface DrawnNode {
  rect: Rect;
  fill: string;
  stroke: string;
  sw: number;
  dash: string | undefined;
  /** The radius its type states, or the theme's node radius. */
  radius: number;
}

/** A legend sample: the shape in the small room of a swatch, and the corner radius the legend gives a sample. */
export interface SampleOf {
  rect: Rect;
  radius: number;
  fill: string;
  stroke: string;
  sw: number;
  dash: string | undefined;
}

/** A corner of a node, where a mark may sit. */
export type Corner = "top-left" | "top-right" | "bottom-left" | "bottom-right";

export interface ShapeDef {
  name: Shape;
  /** A dot has one size, a small box of no step, and draws no label. */
  dot: boolean;
  /** Does its outline show a dash? A dot and a ring are too small for one, so a type that draws them takes none. */
  dashes: boolean;
  /** Has it a slot for a mark left of its text (DECISIONS.md, "Marks of any kind")? */
  leftSlot: boolean;
  /** Does the room for text narrow as the text block grows, as a diamond's and a circle's do? */
  narrowsWithText: boolean;
  /** Does the node keep its own height in a layer, so that the layer's plain nodes do not take it? */
  ownHeight: boolean;
  /** Extra room the gutters beside a layer holding this shape keep from it, in px. */
  roomBeside: number;
  /** The node this shape is laid out in, for a size step. */
  box(step: SizeStep): { w: number; h: number };
  /** The widest a line of text may be, for a text block `blockH` tall. */
  lineRoom(w: number, h: number, blockH: number): number;
  /** Does the text box `t` lie inside the room this shape has for text? */
  textInside(r: Rect, t: Rect): boolean;
  /** The top of the text block, `blockH` tall. */
  textTop(r: Rect, blockH: number): number;
  /** The point of the outline a mark on this corner is centred on. */
  corner(r: Rect, at: Corner): Point;
  /** Where an edge ending at the node's side at `end`, next at `next`, meets the drawn outline. */
  meet(r: Rect, end: Point, next: Point): Point;
  /** The outline on a node, as SVG elements. */
  draw(n: DrawnNode): string[];
  /** The outline in the small room of a legend sample, as SVG elements. */
  sample(s: SampleOf): string[];
}
