// What the tests of one subject share, split from one long file.

import { expect } from "vitest";
import type { Rect } from "../../src/core/geometry.ts";
import { segmentCrossesRect, segmentsOf } from "../../src/core/geometry.ts";
import type { Scene, SceneText } from "../../src/layout/scene/scene.ts";
import type { Diagram } from "../../src/objects/index.ts";
import type { Op } from "../../src/operations/ops.ts";
import { applyOps } from "../../src/pipeline/apply.ts";
import { createMeasurer } from "../../src/text/index.ts";

export const m = await createMeasurer();

export function ok(d: Diagram | null, ops: Op[]): Diagram {
  const r = applyOps(d, ops);
  if ("errors" in r) throw new Error(JSON.stringify(r.errors));
  return r.diagram;
}

/** Four layers: two callers, a service, a store, and one edge that runs past the middle layers. */
export const base = ok(null, [
  { op: "diagram.set", title: "Checkout", subtitle: "What broke, and what is fixed." },
  { op: "layer.set", ids: ["edge", "app", "data"] },
  { op: "node.set", ids: ["web"], label: "Web shop", layer: "edge" },
  { op: "node.set", ids: ["mobile"], label: "Mobile app", layer: "edge", last: true },
  { op: "node.set", ids: ["cart"], label: "Cart", layer: "app" },
  { op: "node.set", ids: ["pay"], label: "Payments", layer: "app", last: true },
  { op: "node.set", ids: ["db"], label: "Orders DB", type: "store", layer: "data" },
  { op: "edge.set", ids: ["web-cart"], from: "web", to: "cart" },
  { op: "edge.set", ids: ["mobile-cart"], from: "mobile", to: "cart" },
  { op: "edge.set", ids: ["cart-pay"], from: "cart", to: "pay" },
  { op: "edge.set", ids: ["cart-db"], from: "cart", to: "db" },
  { op: "edge.set", ids: ["web-db"], from: "web", to: "db", label: "reads" },
]);

export const words = "All times are UTC. Retries were off during the outage.";
export const text = (place: Record<string, unknown>, id = "utc"): Op =>
  ({ op: "text.set", ids: [id], text: words, ...place }) as Op;

export const overlap = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
export const inside = (r: Rect, s: Scene) =>
  r.x >= 0 && r.y >= 0 && r.x + r.w <= s.width + 1e-6 && r.y + r.h <= s.height + 1e-6;
export const only = (s: Scene, id = "utc") => s.texts?.find((t) => t.id === id) as SceneText;

/** Nothing in the scene shares room with a text: no node, no other text, no title, subtitle, caption or label. */
export function clear(s: Scene, id: string): void {
  const x = only(s, id);
  expect(inside(x.rect, s)).toBe(true);
  for (const n of s.nodes) expect(overlap(n.rect, x.rect)).toBe(false);
  for (const o of s.texts ?? []) if (o.id !== id) expect(overlap(o.rect, x.rect)).toBe(false);
  for (const t of [s.title, s.subtitle, s.note]) {
    if (t !== undefined) expect(overlap(t.bbox, x.rect)).toBe(false);
  }
  for (const e of s.edges) {
    expect(segmentsOf(e.points).some((g) => segmentCrossesRect(g, x.rect))).toBe(false);
    if (e.label !== undefined) expect(overlap(e.label.bbox, x.rect)).toBe(false);
  }
}
