// What the operations cannot tell from the diagram's own file (specs/decisions, "The parts of src are layers, and a
// part reads only the parts under it"). The parts above them read the stylesheets, and the engine hands the operations
// what they say: the stylesheets' words as plain data.

/** The words a stylesheet gives a diagram, each list in the stylesheet's order. */
export interface SheetWords {
  /** The weight levels it has beyond thin and thick. */
  weights: readonly string[];
  /** The styles it names. */
  styles: readonly string[];
}

/** What the operations are told from outside the diagram's file. */
export interface Outside {
  /** The names of the built-in stylesheets, in the order a refusal lists them. */
  builtIn: readonly string[];
  /**
   * The words of the stylesheet a diagram names, or of the default one when it names none. A write may change the
   * stylesheet, so they are asked for by its name.
   */
  sheet(name: string | undefined): SheetWords;
}
