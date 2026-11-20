// What the model cannot tell from the diagram's own file (specs/decisions, "The parts of src are layers, and a part
// reads only the parts under it"). The parts above the model read the stylesheets, and the engine hands the model
// what they say as plain data.

/** What the model is told from outside the diagram's file. */
export interface Outside {
  /** The names of the built-in stylesheets, in the order a refusal lists them. */
  builtIn: readonly string[];
}
