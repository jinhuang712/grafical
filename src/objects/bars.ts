// Which layers are drawn as bars (specs/decisions, "A layer with no node as one bar"). A layer with no node is a bar
// once an edge ends at it or it has a look, which needs the layers and the edges together, so it lies with the whole
// diagram and not in the file of a layer.

import type { Diagram } from "./diagram.ts";
import { nodesIn } from "./places.ts";

/** A layer with no node: an edge that ends at it draws it as a bar. */
export function isBar(d: Diagram, id: string): boolean {
  return d.layers.some((l) => l.id === id && nodesIn(d, l).length === 0);
}

/**
 * The layers drawn as bars: those with no node that an edge ends at or that have a look
 * (specs/decisions, "A layer with no node as one bar", "Layers unseen, groups as systems").
 */
export function barLayers(d: Diagram): Set<string> {
  const ends = new Set(d.edges.flatMap((e) => [e.from, e.to]));
  return new Set(
    d.layers
      .filter((l) => nodesIn(d, l).length === 0 && (ends.has(l.id) || l.look !== undefined))
      .map((l) => l.id),
  );
}
