// What the tests of one subject share, split from one long file.

import { expect } from "vitest";
import type { OpError } from "../../src/errors.ts";
import {
  applyOps,
  type Diagram,
  type Op,
  readDiagram,
  writeDiagram,
} from "../../src/model/index.ts";
import { createMeasurer } from "../../src/text/index.ts";

export const m = await createMeasurer();

export function run(d: Diagram | null, ops: Op[]) {
  const r = applyOps(d, ops);
  if ("errors" in r) throw new Error(JSON.stringify(r.errors));
  return r;
}
export const ok = (d: Diagram | null, ops: Op[]) => run(d, ops).diagram;
export function fail(d: Diagram, ops: Op[]): OpError[] {
  const r = applyOps(d, ops);
  if (!("errors" in r)) throw new Error("expected errors");
  return r.errors;
}
export const node = (d: Diagram, id: string) =>
  d.layers.flatMap((l) => l.nodes).find((n) => n.id === id);
export const order = (d: Diagram, layer: string) =>
  d.layers.find((l) => l.id === layer)?.nodes.map((n) => n.id);
export const edge = (d: Diagram, id: string) => d.edges.find((e) => e.id === id);
export const roundTrips = (d: Diagram) => {
  const text = writeDiagram(d);
  expect(writeDiagram(readDiagram(text) as Diagram)).toBe(text);
};
