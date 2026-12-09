// What the tests of one subject share, split from one long file.

import { layout } from "../../src/layout/index.ts";
import type { Diagram } from "../../src/objects/index.ts";
import { writeDiagram } from "../../src/objects/io.ts";
import { readDiagram } from "../../src/pipeline/apply.ts";
import { createStubMeasurer } from "../../src/text/stub.ts";
import { ok } from "../fixtures/apply.ts";
import { catalogSyncGrouped as fx } from "../fixtures/diagrams.ts";

export const m = createStubMeasurer();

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
  { op: "mark.set", ids: ["relay:top-right"], text: "P0", bg: "#d1242f" },
]);
export const markEntries = (d: Diagram) =>
  (layout(d, m).legend ?? []).filter((x) => x.sample.kind === "mark");
