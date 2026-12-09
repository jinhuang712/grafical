// The fixed sizes of the shapes: the steps a shape has a box for, a box per step, the room inside a shape for its
// text, and the room a cylinder's lid takes. The layout, the checker and the renderer read them from here. A box's
// sides are multiples of 4, and its width a multiple of 8, so that node centres and edges stay on the 4 px grid.

/** The size steps a shape has a box for. */
export const SIZE_STEPS = ["s", "m", "l"] as const;
export type SizeStep = (typeof SIZE_STEPS)[number];

export const BOX: Record<SizeStep, { w: number; h: number }> = {
  s: { w: 112, h: 48 },
  m: { w: 136, h: 56 },
  l: { w: 184, h: 72 },
};

/** The fixed sizes inside and around a shape. */
export const SHAPE = {
  /**
   * Horizontal padding inside a node. Its text wraps to the box width minus twice
   * this, which is the room the checker allows (DECISIONS.md, "Defects owned by who can fix them"), so that an edge that fits is
   * never wrapped.
   */
  textPad: 8,
  /** Vertical padding inside a node, the room the checker allows above and below text (DECISIONS.md, "Defects owned by who can fix them"). */
  textPadY: 4,
  /** How far the slanted sides of a parallelogram and a hexagon lean in, in px: less than portInset, so a port above or below meets a flat side. */
  slant: 14,
  /** Half the width of the round ends of a pipe. */
  pipeEnd: 6,
  /** The room a parallelogram, a hexagon and a pipe keep for their sides left and right of their text. */
  sideRoom: 16,
  /** Half the height of the wave at a document's foot. */
  wave: 5,
  /** Half the height of a cylinder's elliptical lid and bottom. Its text sits up to half this lower, below the lid. */
  cylinderLid: 7,
  /** Half the height of the elliptical lid and bottom of a cylinder drawn as a legend sample. */
  sampleLid: 3,
  /** Least distance from a node corner to a port. */
  portInset: 16,
  /** Room a gutter adds on its side next to a layer that holds a cylinder, past its lid and base. */
  cylinderRoom: 8,
};
