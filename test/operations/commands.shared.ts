// What the tests of one subject share, split from one long file.

import { expect } from "vitest";
import type { Diagram } from "../../src/objects/index.ts";
import { writeDiagram } from "../../src/objects/io.ts";
import { nodesIn } from "../../src/objects/places.ts";
import type { Op } from "../../src/operations/ops.ts";
import { applyOps, readDiagram } from "../../src/pipeline/apply.ts";
import { createMeasurer } from "../../src/text/index.ts";
import { row } from "../fixtures/build.ts";

export const m = await createMeasurer();

export function run(d: Diagram | null, ops: Op[]) {
  const r = applyOps(d, ops);
  if ("errors" in r) throw new Error(JSON.stringify(r.errors));
  return r;
}
export const ok = (d: Diagram | null, ops: Op[]) => run(d, ops).diagram;
export const node = (d: Diagram, id: string) =>
  d.layers.flatMap((l) => nodesIn(d, l)).find((n) => n.id === id);
export const order = (d: Diagram, layer: string) => row(d, layer).map((n) => n.id);
export const edge = (d: Diagram, id: string) => d.edges.find((e) => e.id === id);
export const roundTrips = (d: Diagram) => {
  const text = writeDiagram(d);
  expect(writeDiagram(readDiagram(text) as Diagram)).toBe(text);
};
