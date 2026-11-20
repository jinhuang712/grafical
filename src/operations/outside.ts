// What the model cannot tell from the diagram's own file (specs/decisions, "The parts of src are layers, and a part
// reads only the parts under it"). The parts above the model read the stylesheets and lay the diagram out, and the
// engine hands the model what they say: the stylesheets' words as plain data, and the checks only the layout can make.

import type { OpError } from "../core/errors.ts";
import type { Diagram } from "../objects/diagram.ts";

/**
 * A check of the whole diagram an operation made: its problems as errors of the operation at `index`. `changed` names
 * what the operation changed, so that an error can name the node it moved.
 */
export type WholeCheck = (
  s: { d: Diagram; changed: readonly string[] },
  index: number,
) => OpError[];

/** The words a stylesheet gives a diagram, each list in the stylesheet's order. */
export interface SheetWords {
  /** The weight levels it has beyond thin and thick. */
  weights: readonly string[];
  /** The styles it names. */
  styles: readonly string[];
}

/** What the model is told from outside the diagram's file. */
export interface Outside {
  /** The names of the built-in stylesheets, in the order a refusal lists them. */
  builtIn: readonly string[];
  /**
   * The words of the stylesheet a diagram names, or of the default one when it names none. A write may change the
   * stylesheet, so they are asked for by its name.
   */
  sheet(name: string | undefined): SheetWords;
  /**
   * The diagram with every node placed by steps in a layer. Its layer follows from its steps alone, but where it
   * stands in that layer only the column grid says, and the rules of walls, edge ends and lanes read that order.
   */
  placed(d: Diagram): Diagram;
  /** The checks of the whole diagram that only the layout can make, in the order they run after the model's own. */
  checks: readonly WholeCheck[];
}
