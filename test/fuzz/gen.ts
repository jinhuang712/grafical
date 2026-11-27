// Random valid diagrams from fixed seeds, built by random operation sequences
// through the model's applyOps, the way an agent builds one. An operation the
// model rejects (an alignment that cannot hold, say) is dropped, as an agent
// would drop it, so every diagram that comes out is valid.

import type { Diagram } from "../../src/objects/diagram.ts";
import { labelOf } from "../../src/objects/labels.ts";
import { nodesIn } from "../../src/objects/places.ts";
import type { Op, OpOf } from "../../src/operations/ops.ts";
import { applyOps } from "../../src/pipeline/apply.ts";
import { SIZE_STEPS } from "../../src/shapes/sizes.ts";
import type { Measurer } from "../../src/text/types.ts";
import {
  addAttachments,
  addBars,
  addColumns,
  addEdgeLooks,
  addLayerLooks,
  addNodeKinds,
  addNotes,
  addStepNumbers,
} from "./extras.ts";
import { fitAll } from "./fit.ts";
import { draws, rng, type Text, textsFrom } from "./random.ts";
import {
  addContainerEdges,
  addGroups,
  addLanes,
  addNesting,
  addSideWalls,
  addWalls,
} from "./regions.ts";

export interface Generated {
  diagram: Diagram;
  /** The operations that were applied, in order. */
  ops: Op[];
  /** Operations the model rejected, which were dropped. */
  rejected: number;
  /** How many labels were made: of edges, walls and groups, and each step's badge and each note's card. */
  labels: number;
  /**
   * Those that found no place with this engine, and so were shortened, dropped or made a footnote:
   * each as its sort and its object's ID, such as `label a-b`.
   */
  fitted: string[];
}

/** The kinds the generator picked before phase 1d, so that each seed's diagram stays the same. */
const FIRST_EDGE_KINDS = ["call", "async", "data"] as const;
const FIRST_NODE_KINDS = ["service", "store", "queue", "external", "actor"] as const;

/** What one generation holds: the stream with its draws and texts, the diagram so far, and what built it. */
interface Build extends ReturnType<typeof draws> {
  r: () => number;
  text: Text;
  d: Diagram;
  /** The operations applied so far, in order. */
  ops: Op[];
  /** How many operations the model rejected. */
  rejected: number;
}

/** An empty diagram for the seed, with the spacing it draws. */
function startBuild(seed: number): Build {
  const r = rng(seed);
  const dr = draws(r);
  // A diagram's spacing: the stylesheet's, or a built-in style that makes it tighter or roomier (specs/decisions,
  // "Styles set spacing as CSS does, and a later style wins").
  const spacing = dr.chance(0.6) ? "normal" : dr.pick(["compact", "normal", "airy"] as const);
  const d: Diagram = {
    format: 1,
    title: `fuzz ${seed}`,
    ...(spacing === "normal" ? {} : { style: [spacing] }),
    layers: [],
    edges: [],
  };
  return { r, ...dr, text: textsFrom(r), d, ops: [], rejected: 0 };
}

/** Applies one operation; the model's refusal drops it, as an agent would, and counts it. */
function apply(b: Build, op: Op): boolean {
  const res = applyOps(b.d, [op]);
  if ("errors" in res) {
    b.rejected++;
    return false;
  }
  b.d = res.diagram;
  b.ops.push(op);
  return true;
}

/** Three to seven layers, now and then one put before an earlier layer. Returns how many. */
function setLayers(b: Build): number {
  const layerCount = b.int(3, 7);
  for (let i = 0; i < layerCount; i++) {
    const op: Op = { op: "layer.set", ids: [`l${i}`], label: `Layer ${i} ${b.text(2, 10)}` };
    if (i > 0 && b.chance(0.2)) op.before = `l${b.int(0, i - 1)}`;
    apply(b, op);
  }
  return layerCount;
}

/** The operation that sets node `i` in `layer`, with its label, kind, size and a sublabel. */
function nodeOp(b: Build, i: number, layer: string): OpOf<"node.set"> {
  const op: OpOf<"node.set"> = {
    op: "node.set",
    ids: [`n${i}`],
    layer: layer,
    label: b.chance(0.15) ? b.text(2, 6) : `${b.pick(["svc", "db", "queue", "job", "api"])}-${i}`,
    type: b.pick(FIRST_NODE_KINDS),
    size: b.pick(SIZE_STEPS),
  };
  if (b.chance(0.3)) op.sublabel = b.chance(0.5) ? `:${7000 + i}` : b.text(2, 8);
  return op;
}

/** Puts the node last or first in its layer, or after or before one of the nodes already there. */
function placeInLayer(b: Build, op: OpOf<"node.set">, inLayer: string[]): void {
  const where = b.r();
  if (inLayer.length === 0 || where < 0.4) op.last = true;
  else if (where < 0.55) op.first = true;
  else if (where < 0.8) op.after = b.pick(inLayer);
  else op.before = b.pick(inLayer);
}

/** Applies a node's operation, aligned to a node of another layer now and then, or plain if the model refuses that. */
function applyNode(b: Build, op: OpOf<"node.set">, others: string[]): boolean {
  if (others.length > 0 && b.chance(0.15)) {
    op.align = b.pick(others);
    if (apply(b, op)) return true;
    delete op.align;
  }
  return apply(b, op);
}

/** Five to fifty nodes of random kinds and sizes, up to two emphasised. Returns their ids and layers. */
function setNodes(b: Build, layerCount: number) {
  const nodeCount = b.int(5, 50);
  const ids: string[] = [];
  const layerOf = new Map<string, string>();
  let emphases = 0;
  for (let i = 0; i < nodeCount; i++) {
    const layer = `l${b.int(0, layerCount - 1)}`;
    const op = nodeOp(b, i, layer);
    if (emphases < 2 && b.chance(0.05)) {
      op.style = "+emphasis";
      emphases++;
    }
    placeInLayer(
      b,
      op,
      ids.filter((x) => layerOf.get(x) === layer),
    );
    if (
      !applyNode(
        b,
        op,
        ids.filter((x) => layerOf.get(x) !== layer),
      )
    )
      continue;
    ids.push(`n${i}`);
    layerOf.set(`n${i}`, layer);
  }
  return { ids, layerOf };
}

/** Adds one edge from `from` to `to`, named as an agent names a second edge, with a label half the time. */
function addEdge(b: Build, from: string, to: string): void {
  // Its ends' id, or that id with the first number no edge has, as an agent names a second edge.
  let id = `${from}-${to}`;
  for (let n = 2; b.d.edges.some((e) => e.id === id); n++) id = `${from}-${to}-${n}`;
  const op: Op = { op: "edge.set", ids: [id], from, to, type: b.pick(FIRST_EDGE_KINDS) };
  if (b.chance(0.5)) op.label = b.text(2, 20);
  apply(b, op);
}

/** Where the nodes lie by layer, in the order of the picture, which layer.set --before may have changed. */
interface Rows {
  /** The place of the layer a node is in. */
  layerIdx: (id: string) => number;
  /** The nodes of the layer at that place. */
  inLayer: (l: number) => string[];
}

/**
 * The two ends of one more edge: a self-loop, a second edge between a pair that has one (either way
 * round), two nodes of one layer, two of layers side by side, or any two.
 */
function drawEnds(
  b: Build,
  ids: string[],
  pairs: [string, string][],
  rows: Rows,
): [string, string] {
  const a = b.pick(ids);
  let to = b.pick(ids);
  const shape = b.r();
  if (shape < 0.08) to = a;
  else if (shape < 0.18 && pairs.length > 0) {
    const [p, q] = b.pick(pairs);
    return b.chance(0.5) ? [p, q] : [q, p];
  } else if (shape < 0.35) {
    const same = rows.inLayer(rows.layerIdx(a)).filter((x) => x !== a);
    if (same.length > 0) to = b.pick(same);
  } else if (shape < 0.65) {
    const near = rows.inLayer(rows.layerIdx(a) + (b.chance(0.5) ? 1 : -1));
    if (near.length > 0) to = b.pick(near);
  }
  return [a, to];
}

/** None, or one to eighty edges: both ways between two layers, within a layer, across layers, several between one pair. */
function setEdges(b: Build, ids: string[], layerOf: Map<string, string>): void {
  const edgeCount = b.chance(0.05) ? 0 : b.int(1, 80);
  const order = b.d.layers.map((l) => l.id);
  const layerIdx = (id: string) => order.indexOf(layerOf.get(id) ?? "");
  const rows: Rows = {
    layerIdx,
    inLayer: (l) => ids.filter((x) => layerIdx(x) === l),
  };
  const pairs: [string, string][] = [];
  for (let i = 0; i < edgeCount; i++) {
    const [from, to] = drawEnds(b, ids, pairs, rows);
    pairs.push([from, to]);
    addEdge(b, from, to);
  }
}

/** A few changes afterwards, as an agent makes them: move or remove a node, remove an edge. */
function changeAfterwards(b: Build): void {
  const order = b.d.layers.map((l) => l.id);
  const changes = b.int(0, 4);
  for (let i = 0; i < changes; i++) {
    const kind = b.r();
    const live = b.d.layers.flatMap((l) => nodesIn(b.d, l).map((n) => n.id));
    if (kind < 0.4 && live.length > 0) {
      const op: Op = { op: "node.move", ids: [b.pick(live)], layer: b.pick(order) };
      if (b.chance(0.5)) op.first = true;
      else op.last = true;
      apply(b, op);
    } else if (kind < 0.6 && live.length > 5) {
      apply(b, { op: "node.remove", ids: [b.pick(live)] });
    } else if (b.d.edges.length > 0) {
      apply(b, { op: "edge.remove", ids: [b.pick(b.d.edges).id] });
    }
  }
}

/**
 * What is drawn after the operations, each from the stream or from a stream of its own, so that a
 * seed with none of it is the same diagram as before it was added.
 */
function drawLast(b: Build, seed: number, m: Measurer): void {
  const { d, r, text } = b;
  addGroups(d, r, text);
  if (b.chance(0.3)) d.subtitle = text(10, 70);
  if (b.chance(0.3)) d.caption = `Not shown: ${text(5, 60)}`;
  // Drawn last, so that every seed's diagram is the same as before up to here.
  addContainerEdges(d, r, text);
  addLanes(d, r, text);
  addEdgeLooks(d, r);
  addNesting(d, r, text);
  addNodeKinds(d, r, m);
  addWalls(d, r, text, m);
  addSideWalls(d, r, text, m);
  addNotes(d, r, text);
  addColumns(d, r);
  addAttachments(d, r, m);
  // A stream of its own, so that a seed with no bar is the same diagram as before bars.
  addBars(d, rng(seed ^ 0x5bd1e995));
  // A stream of its own, so that a seed with no look is the same diagram as before looks drew layers.
  addLayerLooks(d, rng(seed ^ 0x9e3779b9));
  addStepNumbers(d, r);
}

/** How many labels the diagram holds: of edges, walls and groups, and each step's badge and each note's card. */
function countLabels(d: Diagram): number {
  return (
    d.edges.filter((e) => labelOf(d, e.id)?.text !== undefined).length +
    d.edges.filter((e) => e.number !== undefined).length +
    (d.walls ?? []).filter((w) => labelOf(d, w.id)?.text !== undefined).length +
    (d.notes ?? []).filter((x) => x.footnote !== true).length +
    (d.groups ?? []).length
  );
}

/**
 * One random diagram: 3 to 7 layers, 5 to 50 nodes of random kinds and sizes,
 * 0 to 80 edges (both ways between two layers, within a layer, across layers,
 * several between one pair, self-loops), labels of 2 to 20 characters, some of
 * them Chinese, and random alignments.
 */
export function generate(seed: number, m: Measurer): Generated {
  const b = startBuild(seed);
  const layerCount = setLayers(b);
  const { ids, layerOf } = setNodes(b, layerCount);
  setEdges(b, ids, layerOf);
  changeAfterwards(b);
  drawLast(b, seed, m);
  const labels = countLabels(b.d);
  const fitted = fitAll(b.d, seed, b.text, m);
  return { diagram: b.d, ops: b.ops, rejected: b.rejected, labels, fitted: [...fitted] };
}
