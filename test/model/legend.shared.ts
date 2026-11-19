// What the tests of one subject share, split from one long file.

import type { OpError } from "../../src/errors.ts";
import { layout } from "../../src/layout/index.ts";
import {
  applyOps,
  type Diagram,
  type Op,
  readDiagram,
  writeDiagram,
} from "../../src/model/index.ts";
import { createStubMeasurer } from "../../src/text/stub.ts";
import { catalogSyncGrouped as fx } from "../fixtures/diagrams.ts";

export const m = createStubMeasurer();

export function ok(d: Diagram, ops: Op[]): Diagram {
  const r = applyOps(d, ops);
  if ("errors" in r) throw new Error(JSON.stringify(r.errors));
  return r.diagram;
}
export function fail(d: Diagram, ops: Op[]): OpError[] {
  const r = applyOps(d, ops);
  if (!("errors" in r)) throw new Error("expected errors");
  return r.errors;
}
/** The legend's entries as their addresses and words, in the order they sit in the grid. */
export function entries(d: Diagram) {
  return (layout(d, m).legend ?? []).map((x) => ({
    id: x.id,
    text: x.label.runs.map((r) => r.text).join(""),
    width: x.sample.kind === "edge" ? x.sample.width : undefined,
  }));
}
/** The addresses of a diagram's legend, list by list in the file's order. */
export const addresses = (d: Diagram) =>
  (["types", "styles", "weights", "marks"] as const).flatMap((k) =>
    (d.legend?.[k] ?? []).map((x) => `${k.slice(0, -1)}:${x.id}`),
  );
export const reread = (d: Diagram) => {
  const back = readDiagram(writeDiagram(d));
  if (Array.isArray(back)) throw new Error(JSON.stringify(back));
  return back;
};

/** Two thick edges, one heavy and one 3 pixels wide. */
export const weighted = ok(fx, [
  { op: "edge.set", ids: ["pipelines-mongo"], weight: "thick" },
  { op: "edge.set", ids: ["service-mongo"], weight: "heavy" },
  { op: "edge.set", ids: ["pipelines-postgres"], weight: "3" },
]);

/** A warning on two nodes of the work layer, and a red P0 badge on the relay above them. */
export const marked = ok(fx, [
  { op: "mark.set", ids: ["pipelines:top-left"], text: "⚠️" },
  { op: "mark.set", ids: ["service:top-left"], text: "⚠️" },
  { op: "mark.set", ids: ["relay:top-right"], text: "P0", bg: "red" },
]);
export const markEntries = (d: Diagram) =>
  (layout(d, m).legend ?? []).filter((x) => x.sample.kind === "mark");
