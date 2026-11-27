// A diagram written to its .grafical file and read back holds every fact and writes the same bytes again
// (specs/grafical-file.md).

import { expect } from "vitest";
import type { Diagram } from "../../src/objects/index.ts";
import { writeDiagram, writeGrafical } from "../../src/objects/io.ts";
import { readDiagram } from "../../src/pipeline/apply.ts";

/** Checks that `d` comes back from its file with nothing lost. */
export function roundTrip(d: Diagram): void {
  const text = writeGrafical(d);
  const back = readDiagram(text);
  expect(Array.isArray(back), text.slice(0, 200)).toBe(false);
  expect(writeDiagram(back as Diagram)).toBe(writeDiagram(d));
  expect(writeGrafical(back as Diagram)).toBe(text);
}
