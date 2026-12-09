// A diagram written to its .grafical file and read back holds every fact and writes the same bytes again
// (specs/grafical-file.md).

import type { Diagram } from "../../src/objects/index.ts";
import { writeDiagram, writeGrafical } from "../../src/objects/io.ts";
import { readDiagram } from "../../src/pipeline/apply.ts";

/** A diagram as its model and as its file write it. */
export interface Written {
  model: string;
  file: string;
}

/** How `d` writes itself. */
export function written(d: Diagram): Written {
  return { model: writeDiagram(d), file: writeGrafical(d) };
}

/** How `d` writes itself once its file is read back, which is `written(d)` when nothing is lost. */
export function readBack(d: Diagram): Written {
  const text = writeGrafical(d);
  const back = readDiagram(text);
  if (Array.isArray(back)) throw new Error(`${JSON.stringify(back)} in ${text.slice(0, 200)}`);
  return written(back);
}
