// What the tests of one subject share, split from one long file.

import type { Scene } from "../../src/layout/scene/scene.ts";
import type { Diagram } from "../../src/objects/index.ts";
import type { Op } from "../../src/operations/ops.ts";
import { applyOps } from "../../src/pipeline/apply.ts";
import { createStubMeasurer } from "../../src/text/stub.ts";
import { catalogSyncGrouped } from "../fixtures/diagrams.ts";

export const m = createStubMeasurer();

export function ok(d: Diagram, ops: Op[]): Diagram {
  const r = applyOps(d, ops);
  if ("errors" in r) throw new Error(JSON.stringify(r.errors));
  return r.diagram;
}

/** A group that is a boundary, a style on a node, a thick edge and a mark, so that every sort of entry has something to draw. */
export const base = ok(catalogSyncGrouped, [
  { op: "group.set", ids: ["catalog-api"], type: "boundary" },
  { op: "edge.set", ids: ["pipelines-mongo"], weight: "thick" },
  { op: "mark.set", ids: ["mongo:top-right"], text: "P0" },
]);

/** Each entry named, in the order of the rows: lines, colors, shapes, marks. */
export const named = ok(base, [
  { op: "legend.set", ids: ["type:async"], text: "Message" },
  { op: "legend.set", ids: ["type:call"], text: "Call" },
  { op: "legend.set", ids: ["weight:thick"], text: "Main path" },
  { op: "legend.set", ids: ["style:emphasis"], text: "Hot" },
  { op: "legend.set", ids: ["type:store"], text: "Database" },
  { op: "legend.set", ids: ["type:queue"], text: "Topic" },
  { op: "legend.set", ids: ["type:boundary"], text: "Run by others" },
  { op: "legend.set", ids: ["mark:P0"], text: "Paged" },
]);

/** The legend's rows, top to bottom, each as its items from left to right. */
export function rows(s: Scene) {
  const items = s.legend ?? [];
  const ys = [...new Set(items.map((x) => x.rect.y + x.rect.h / 2))].sort((a, b) => a - b);
  return ys.map((y) =>
    items.filter((x) => x.rect.y + x.rect.h / 2 === y).sort((a, b) => a.rect.x - b.rect.x),
  );
}
