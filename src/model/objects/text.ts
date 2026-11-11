import type { EdgeSide } from "./edge.ts";
import type { Own } from "./style.ts";

/**
 * A text (specs/decisions, "A text is the picture's own words, and a note is words about one object"): words of the picture's own about
 * no single object, with an ID of its own. It sits where the agent states (specs/decisions, "A text sits in a cell, at a side of the
 * picture or at its foot"): in a cell of a layer, at a side of the picture or at its foot. A text has one place: `layer` (the layer's `order`
 * says where), `side` with `at`, or `foot`.
 */
export interface DiagramText extends Own<"text"> {
  id: string;
  text: string;
  /** The layer whose order lists it. */
  layer?: string;
  /** The side of the picture it sits at, and from 0 to 1 along it where its own point meets the side's. */
  side?: EdgeSide;
  at?: number;
  /** true: a line below the picture, in the order the texts were made. */
  foot?: true;
}

export const TEXT_PLACES = ["cell", "side", "foot"] as const;
export type TextPlace = (typeof TEXT_PLACES)[number];

/** Where a text sits. */
export function textPlace(t: DiagramText): TextPlace {
  return t.layer !== undefined ? "cell" : t.side !== undefined ? "side" : "foot";
}
