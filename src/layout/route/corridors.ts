// The x spans an edge may pass its layers in (specs/routing.md): the gaps every layer leaves free, the margin
// a group box keeps an edge out of, and the box or node an edge is stated to pass.

import { GROUP } from "../base/sizes.ts";
import type { PNode } from "../place/across.ts";
import { freeParts } from "./spans.ts";
import { type Box, CLEAR, type Gap, type Plan } from "./types.ts";

/**
 * Where an edge keeps out of in a layer: the margin and the border of every group box
 * that spans the layer and holds neither of its ends, from a padding inside the border
 * to a clearance outside it.
 */
export function margins(boxes: Box[], pl: Plan, layer: number): [number, number][] {
  return boxes
    .filter((b) => b.top <= layer && b.bottom >= layer && foreign(b, pl))
    .flatMap((b): [number, number][] => [
      [b.x0 - CLEAR, b.x0 + GROUP.pad],
      [b.x1 - GROUP.pad, b.x1 + CLEAR],
    ]);
}

/** A node holds neither end of the edge: the edge is a stranger to it. */
function foreign(b: Box, pl: Plan): boolean {
  return !b.members.has(pl.u.id) && !b.members.has(pl.v.id);
}

/** The x span of a node or a group, by its ID. */
export function spanOf(
  id: string,
  nodes: Map<string, PNode>,
  boxes: Box[],
): [number, number] | undefined {
  const n = nodes.get(id);
  if (n !== undefined) return [n.x, n.x + n.w];
  const b = boxes.find((x) => x.id === id);
  return b === undefined ? undefined : [b.x0, b.x1];
}

/** How many group boxes the edge would pass through at x that hold neither of its ends. */
export function foreignBoxes(boxes: Box[], pl: Plan, x: number): number {
  return boxes.filter(
    (b) =>
      x > b.x0 && x < b.x1 && pl.between.some((m) => b.top <= m && b.bottom >= m) && foreign(b, pl),
  ).length;
}

/** The parts of the spans that one layer's gaps leave free. */
function narrowTo(spans: [number, number][], gaps: Gap[]): [number, number][] {
  const next: [number, number][] = [];
  for (const [a, b] of spans) {
    for (const g of gaps) {
      if (g.hi < g.lo) continue;
      for (const [p, q] of freeParts(g.lo, g.hi, g.forbid)) {
        if (Math.min(b, q) >= Math.max(a, p)) next.push([Math.max(a, p), Math.min(b, q)]);
      }
    }
  }
  return next;
}

/** The x spans free in every one of these layers, given each layer's gaps. */
export function corridors(between: number[], gapsByLayer: Gap[][]): [number, number][] {
  let spans: [number, number][] = [[Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY]];
  for (const m of between) spans = narrowTo(spans, gapsByLayer[m] ?? []);
  return spans;
}
