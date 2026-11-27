// Nodes placed by steps (specs/decisions, "Steps from another node"), put in layers for layout. A node's layer is the layer
// of the node it steps from, its steps down; past the first or last layer it lands in a
// layer the engine adds there. In that layer it goes where its column falls among the
// column grid the other nodes take before it arrives: a node in its cell stands aside,
// away from the node it steps from. The grid (index.ts) then holds it in its cell.

import type { Facts } from "../../core/errors.ts";
import type { Diagram } from "../diagram.ts";
import { withLabel } from "../labels.ts";
import type { DiagramNode } from "../nodes/node.ts";
import { stepOf } from "../nodes/node.ts";
import { emptyLayer, nodesIn, steppedNodes, withLayers, withoutFree } from "../places.ts";
import type { Layer } from "../regions/layer.ts";
import { buildGrid } from "./index.ts";

/**
 * Whether a layer is one the engine adds for nodes placed past the first or last layer. Its
 * id is "-" and a number, which no id in a file can be; output names it "-".
 */
export function addedLayer(id: string): boolean {
  return id.startsWith("-");
}

/** A node placed by steps that cannot be placed at all: its anchor is unknown, or it steps from itself. */
export interface StepPlaceProblem {
  code: "unknown-node" | "step-cycle";
  node: string;
  found: string;
  facts: Facts;
}

/** A node placed by steps: the layer and the column it lands in, and its step across. */
interface Placed {
  n: DiagramNode;
  r: number;
  c: number;
  dx: number;
}

/** Where each node of the layers stands: its layer and its column in the grid. */
interface Cells {
  layerOf: Map<string, number>;
  colOf: Map<string, number>;
}

/** The layer and the column of every node in the diagram's layers. */
function cellsOf(base: Diagram): Cells {
  const grid = buildGrid(base);
  const layerOf = new Map<string, number>();
  const colOf = new Map<string, number>();
  base.layers.forEach((l, r) => {
    for (const n of nodesIn(base, l)) {
      layerOf.set(n.id, r);
      colOf.set(n.id, grid.col.get(n.id) ?? 0);
    }
  });
  return { layerOf, colOf };
}

/**
 * Places every node it can by its steps, the node stepped from first, and records its cell. Returns the nodes
 * placed in order and the ids of those left over.
 */
function stepAll(
  free: readonly DiagramNode[],
  { layerOf, colOf }: Cells,
): { placed: Placed[]; left: Set<string> } {
  const placed: Placed[] = [];
  const left = new Set(free.map((n) => n.id));
  for (let grew = true; grew; ) {
    grew = false;
    for (const n of free) {
      const from = n.from;
      if (!left.has(n.id) || from === undefined || !layerOf.has(from) || left.has(from)) continue;
      const { dx, dy } = stepOf(n);
      const r = (layerOf.get(from) as number) + dy;
      const c = (colOf.get(from) as number) + dx;
      layerOf.set(n.id, r);
      colOf.set(n.id, c);
      placed.push({ n, r, c, dx });
      left.delete(n.id);
      grew = true;
    }
  }
  return { placed, left };
}

/** Why each node that could not be placed could not: it steps from itself, round a cycle, or from an unknown node. */
function strayProblems(stray: DiagramNode[], known: Set<string>): StepPlaceProblem[] {
  return stray.map((n) => {
    const from = n.from ?? "";
    const code = known.has(from) ? "step-cycle" : "unknown-node";
    return { code, node: n.id, found: from, facts: { node: n.id } };
  });
}

/** Puts a placed node into its layer where its column falls; in a cell taken, aside, away from the node it steps from. */
function insert(list: DiagramNode[], { n, c, dx }: Placed, colOf: Map<string, number>): void {
  let at = 0;
  list.forEach((x, k) => {
    const xc = colOf.get(x.id) ?? 0;
    if (xc < c || (xc === c && dx < 0)) at = k + 1;
  });
  list.splice(at, 0, n);
}

/**
 * The diagram with every node placed by steps in a layer; the same diagram when it has none. A node that cannot be
 * placed goes into a layer added at the bottom. Attached nodes stay in no layer.
 */
export function placeSteps(d: Diagram): { d: Diagram; problems: StepPlaceProblem[] } {
  const free = steppedNodes(d);
  if (free.length === 0) return { d, problems: [] };
  const base = withoutFree(d);
  const cells = cellsOf(base);
  const { placed, left } = stepAll(free, cells);
  const known = new Set([...cells.layerOf.keys(), ...left]);
  const stray = free.filter((n) => left.has(n.id));
  const problems = strayProblems(stray, known);
  const R = base.layers.length;
  const rs = placed.map((x) => x.r);
  const top = Math.min(0, ...rs);
  const bottom = Math.max(R - 1, ...rs, stray.length > 0 ? R : 0);
  const layers: Layer[] = [];
  for (let r = top; r <= bottom; r++) {
    layers.push(base.layers[r] ?? emptyLayer(`-${layers.length}`));
  }
  const lists = layers.map((l) => [...nodesIn(base, l)]);
  for (const p of placed) insert(lists[p.r - top] as DiagramNode[], p, cells.colOf);
  (lists[lists.length - 1] as DiagramNode[]).push(...stray);
  const rows = layers.map((layer, k) => ({ layer, nodes: lists[k] as DiagramNode[] }));
  // A layer added here has an empty label.
  let out = withLayers(d, rows);
  for (const l of layers) if (!base.layers.includes(l)) out = withLabel(out, l.id, { text: "" });
  return { d: out, problems };
}
