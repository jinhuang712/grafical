// The totals of the drawing (specs/checks.md, "Counts"): one line of numbers with no threshold, and the edges the
// bent and passing counts take. Pure.

import type { Scene } from "../layout/scene.ts";
import type { Diagram } from "../objects/index.ts";
import { nodesIn } from "../objects/places.ts";
import type { Composition } from "./composition.ts";
import type { Counts, DrawnEdge, DrawnNode } from "./drawn.ts";
import { MAX_BENDS } from "./measures.ts";

/** The edges drawn with more than two bends (specs/decisions, "Who chose is punished"), in drawing order. */
export function bentEdges(drawnAll: DrawnEdge[]): DrawnEdge[] {
  return drawnAll.filter((l) => l.bends > MAX_BENDS);
}

/**
 * The layers that hold no node, which an edge passes only as a bar the agent let it pass with `--pass on` (specs/decisions,
 * "A layer with no node as one bar"). An edge names such a bar in `passes`, and neither `passing` nor `passing-layer`
 * counts it, since the edge already says it passes.
 */
export function barsOf(d: Diagram): Set<string> {
  return new Set(d.layers.filter((l) => nodesIn(d, l).length === 0).map((l) => l.id));
}

/** The layers an edge passes among their nodes: its `passes` without the bars it was let past. */
export function passedAmongNodes(l: DrawnEdge, bars: Set<string>): string[] {
  return l.passes.filter((p) => !bars.has(p));
}

/** The node with the most edges, among those with any; ties go to the first. */
function busiestOf(nodes: DrawnNode[]): Counts["busiest"] {
  let busiest: Counts["busiest"] = null;
  for (const entry of nodes) {
    if (entry.edges > 0 && (busiest === null || entry.edges > busiest.edges))
      busiest = { id: entry.id, edges: entry.edges };
  }
  return busiest;
}

/** The longest edge; ties go to the first. */
function longestOf(edges: DrawnEdge[]): Counts["longest"] {
  let longest: Counts["longest"] = null;
  for (const l of edges) {
    if (longest === null || l.length > longest.length) longest = { id: l.id, length: l.length };
  }
  return longest;
}

/** What the totals are counted from: the drawn nodes and edges, the composition, the crossing points and the fullest layer. */
export interface Counted {
  /** The diagram with its attached nodes in rows. */
  d: Diagram;
  scene: Scene;
  nodes: DrawnNode[];
  edges: DrawnEdge[];
  comp: Composition;
  crossings: number;
  fullest: Counts["fullest"];
}

/** The totals of the drawing, in the order of the counts record. */
export function countsOf({ d, scene, nodes, edges, comp, crossings, fullest }: Counted): Counts {
  const bars = barsOf(d);
  return {
    nodes: scene.nodes.length,
    edges: scene.edges.length,
    crossings,
    bends: edges.reduce((s, l) => s + l.bends, 0),
    bent: bentEdges(edges).length,
    length: edges.reduce((s, l) => s + l.length, 0),
    width: Math.round(scene.width),
    height: Math.round(scene.height),
    fullest,
    busiest: busiestOf(nodes),
    longest: longestOf(edges),
    passing: edges.filter((l) => passedAmongNodes(l, bars).length > 0).length,
    across: comp.across.length,
    tight: comp.tight.length,
    crowded: comp.crowded.length,
  };
}
