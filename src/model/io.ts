// Reading and writing the diagram file (FEATURES.md, "The diagram file"; DESIGNS.md, "What `grafical` cannot fully read, it refuses").

import type { OpError } from "../errors.ts";
import { parseGrafical, writeGrafical } from "./file/index.ts";
import type { Diagram } from "./objects/diagram.ts";
import { validateDiagram } from "./schema.ts";

/** A diagram from the text of a .grafical file, or the errors that refuse it. */
export function readDiagram(text: string): Diagram | OpError[] {
  const plain = parseGrafical(text);
  return Array.isArray(plain) ? plain : validateDiagram(plain);
}

/** The text of a .grafical file. */
export function writeDiagram(d: Diagram): string {
  return writeGrafical(d);
}
