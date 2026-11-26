// How the two ends of an edge face each other (specs/decisions, "Edges that end at containers"): across layers,
// or beside each other in a shared layer. What each end holds lies in members.ts.

import type { Diagram } from "./diagram.ts";
import { endLayers, endNodes } from "./members.ts";
import { nodesIn } from "./places.ts";

/**
 * Where an edge between ends a and b meets them: across layers (a's layers all above
 * or all below b's), or beside each other in a shared layer, given as that layer and
 * the order of the two nodes that face each other in it. Undefined when the ends
 * share layers but no layer has them side by side with nothing between.
 */
export type Meeting = { kind: "across" } | { kind: "beside"; layer: number; a: string; b: string };

/** Where an edge between ends a and b meets them, as the Meeting type says. */
export function meeting(d: Diagram, a: string, b: string): Meeting | undefined {
  const ra = endLayers(d, a);
  const rb = endLayers(d, b);
  if (ra === undefined || rb === undefined) return undefined;
  if (ra[1] < rb[0] || rb[1] < ra[0]) return { kind: "across" };
  const inA = new Set(endNodes(d, a));
  const inB = new Set(endNodes(d, b));
  const lo = Math.max(ra[0], rb[0]);
  const hi = Math.min(ra[1], rb[1]);
  for (let r = lo; r <= hi; r++) {
    const layer = d.layers[r];
    const pair = facing(layer === undefined ? [] : nodesIn(d, layer), inA, inB);
    if (pair !== undefined) return { kind: "beside", layer: r, a: pair[0], b: pair[1] };
  }
  return undefined;
}

/** The nodes of a and of b that face each other in one layer with nothing between, a's first. */
function facing(
  nodes: readonly { id: string }[],
  inA: Set<string>,
  inB: Set<string>,
): [string, string] | undefined {
  const ia = nodes.map((n, k) => (inA.has(n.id) ? k : -1)).filter((k) => k >= 0);
  const ib = nodes.map((n, k) => (inB.has(n.id) ? k : -1)).filter((k) => k >= 0);
  if (ia.length === 0 || ib.length === 0) return undefined;
  const aLeft = Math.max(...ia) < Math.min(...ib);
  const [l, rr] = aLeft ? [Math.max(...ia), Math.min(...ib)] : [Math.max(...ib), Math.min(...ia)];
  if (rr - l !== 1) return undefined;
  const na = nodes[aLeft ? l : rr]?.id as string;
  const nb = nodes[aLeft ? rr : l]?.id as string;
  return [na, nb];
}
