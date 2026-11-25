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
   * this, which is the room the checker allows (specs/decisions, "Defects owned by who can fix them"), so that an edge that fits is
   * never wrapped.
   */
  textPad: 8,
  /** Vertical padding inside a node, the room the checker allows above and below text (specs/decisions, "Defects owned by who can fix them"). */
  textPadY: 4,
  /**
   * Half the height of a store's elliptical lid and bottom: a store is drawn as a
   * cylinder in its node. Its text sits up to half this lower, below the lid.
   */
  storeLid: 7,
  /** Half the height of a store sample's elliptical lid and bottom. */
  legendLid: 3,
  /** Least distance from a node corner to a port. */
  portInset: 16,
  /** Room a gutter adds on its side next to a layer that holds a store, past a cylinder's lid and base. */
  storeRoom: 8,
};
