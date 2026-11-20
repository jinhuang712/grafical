// Node shapes (DESIGNS.md, "Looks are free, while shape and dash follow the type", specs/decisions, "Every layered diagram type"). Every node is laid out as a box, and its kind
// decides the outline drawn inside that node: how much room its text has, where
// the text block sits, and where an edge that ends at the node's side meets the
// outline. Layout, the checker and the renderer all ask here, so they agree.
//
// One file per shape, each exporting a ShapeDef. A new shape is its file, its line in SHAPES, the kinds that draw it in
// KIND_SHAPE, and its name in the model's SHAPE_KINDS.

import type { Point, Rect } from "../../core/geometry.ts";
import type { NodeKind } from "../../model/objects/node.ts";
import type { SizeStep } from "../../model/objects/style.ts";
import type { Shape } from "../../model/objects/type.ts";
import { ROUTE } from "../geometry.ts";
import { box } from "./box.ts";
import { cylinder } from "./cylinder.ts";
import { diamond } from "./diamond.ts";
import { dot } from "./dot.ts";
import { pill } from "./pill.ts";
import { ring } from "./ring.ts";
import { round } from "./round.ts";
import { smallDiamond } from "./small-diamond.ts";
import type { ShapeDef } from "./types.ts";

export type { DrawnNode, SampleOf, ShapeDef } from "./types.ts";

const SHAPES: Record<Shape, ShapeDef> = {
  box,
  round,
  pill,
  cylinder,
  diamond,
  "small-diamond": smallDiamond,
  dot,
  ring,
};

/** The shape each kind of node is drawn as. */
const KIND_SHAPE: Record<NodeKind, Shape> = {
  service: "box",
  queue: "box",
  external: "box",
  state: "round",
  actor: "pill",
  terminal: "pill",
  store: "cylinder",
  decision: "diamond",
  choice: "small-diamond",
  initial: "dot",
  final: "ring",
};

/** The shape a kind of node is drawn as. */
export function shapeOf(kind: NodeKind): ShapeDef {
  return SHAPES[KIND_SHAPE[kind]];
}

/** A state machine's start and end are dots, and a choice a small diamond: one size, and their label is not drawn (specs/decisions, "Every layered diagram type"; FEATURES.md, "Types and shapes"). */
export function isDot(kind: NodeKind): boolean {
  return shapeOf(kind).dot;
}

/** How far from a node's corners its ports keep. A node narrower than two insets, a dot, has its ports at its centre. */
export function portInset(w: number): number {
  return Math.min(ROUTE.portInset, w / 2);
}

/**
 * How far from a node's corners its ports may reach, for what must keep clear of
 * them, such as a group's label. A dot's several ports on one side spread over all
 * of it, so the whole side counts.
 */
export function portReach(w: number): number {
  return w < 2 * ROUTE.portInset ? 0 : ROUTE.portInset;
}

/** The node a node of this kind and size step is laid out in. A dot ignores the step. */
export function nodeBox(kind: NodeKind, step: SizeStep): { w: number; h: number } {
  return shapeOf(kind).box(step);
}

/** The widest a line of a node's text may be, for a text block `blockH` tall. */
export function lineRoom(kind: NodeKind, w: number, h: number, blockH: number): number {
  return shapeOf(kind).lineRoom(w, h, blockH);
}

/** Does the text box `t` lie inside the room a node of this kind has for text (specs/decisions, "Defects owned by who can fix them")? */
export function textInside(kind: NodeKind, r: Rect, t: Rect): boolean {
  return shapeOf(kind).textInside(r, t);
}

/** The top of a node's text block, `blockH` tall: centred, and below a store's lid. */
export function textTop(kind: NodeKind, r: Rect, blockH: number): number {
  return shapeOf(kind).textTop(r, blockH);
}

/**
 * Where an edge meets the drawn outline, when its route ends at `end` on the node's
 * side and its next point is `next`. A node's outline is the node; a store's
 * curved top and bottom lie a little inside it, and a diamond's sides slant in.
 */
export function meetOutline(kind: NodeKind, r: Rect, end: Point, next: Point): Point {
  return shapeOf(kind).meet(r, end, next);
}
