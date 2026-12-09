// Node shapes (DESIGNS.md, "Looks are free, while shape and dash follow the type", DECISIONS.md, "Every layered
// diagram type"). Every node is laid out as a box, and its shape is the outline drawn inside that box: how much room
// its text has, where the text block sits, and where an edge that ends at the node's side meets the outline. Layout,
// the checker and the renderer all ask the shape, so they agree.
//
// One file per shape, each exporting a ShapeDef, and its line in SHAPES. Which type of node draws which shape is
// objects/classes/type.ts's.

import { box } from "./box.ts";
import { circle } from "./circle.ts";
import { cylinder } from "./cylinder.ts";
import { diamond } from "./diamond.ts";
import { document } from "./document.ts";
import { dot } from "./dot.ts";
import { hexagon } from "./hexagon.ts";
import { parallelogram } from "./parallelogram.ts";
import { pill } from "./pill.ts";
import { pipe } from "./pipe.ts";
import { ring } from "./ring.ts";
import { SHAPE } from "./sizes.ts";
import { smallDiamond } from "./small-diamond.ts";
import type { ShapeDef } from "./types.ts";

export { BOX, SHAPE, SIZE_STEPS, type SizeStep } from "./sizes.ts";
export type { Corner, DrawnNode, SampleOf, ShapeDef } from "./types.ts";

/** Every shape, by its name. */
export const SHAPES = {
  box,
  pill,
  cylinder,
  pipe,
  document,
  parallelogram,
  hexagon,
  circle,
  diamond,
  "small-diamond": smallDiamond,
  dot,
  ring,
} satisfies Record<string, ShapeDef>;

/** The name of a shape. */
export type Shape = keyof typeof SHAPES;

/** How far from a node's corners its ports keep. A node narrower than two insets, a dot, has its ports at its centre. */
export function portInset(w: number): number {
  return Math.min(SHAPE.portInset, w / 2);
}

/**
 * How far from a node's corners its ports may reach, for what must keep clear of
 * them, such as a group's label. A dot's several ports on one side spread over all
 * of it, so the whole side counts.
 */
export function portReach(w: number): number {
  return w < 2 * SHAPE.portInset ? 0 : SHAPE.portInset;
}
