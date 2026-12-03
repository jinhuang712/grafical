// The column grid (specs/decisions, "Layers unseen, groups as systems", "Layout computed again on every change"): every node gets a column of one grid shared
// by all layers. Within a layer, columns follow node order. The facts decide the
// columns, deterministically, in four steps:
// 1. Order: each layer's nodes come left to right, each lane that runs as a column
//    takes a block of columns of its own (specs/decisions, "Lanes run one way"), and each group's members fill a
//    block of columns that no other node of the group's layers enters. These are
//    "left of" constraints between nodes.
// 2. Columns: nodes that share a column form a class. Alignment facts join
//    classes first. Then edges between layers join their two ends, best edge first,
//    so that the edge becomes one straight vertical edge. An edge that skips layers
//    also reserves its column in the layers it passes, so that it runs through empty
//    space. A join must keep every constraint satisfiable, must not
//    put two nodes of one layer in one column, and must not widen the grid.
// 3. Packing: each class takes the leftmost column its constraints allow.
// 4. Balance: each class then moves, within its room, toward the columns of the
//    nodes it connects to.
// Pure: no measurement and no pixels. src/layout/place/across.ts turns columns into x.

import type { Diagram } from "../../objects/diagram.ts";
import { closest } from "../../objects/file/suggest.ts";
import { nodesIn } from "../../objects/places.ts";
import { columnRanks } from "../../objects/regions/column.ts";
import { groupChain } from "../../objects/regions/group.ts";
import { laneRanksOf, laneRun, wallRun, wallSplit } from "../../objects/runs.ts";
import { joinAlignments } from "./alignments.ts";
import { laneOf, type Rows } from "./cells.ts";
import { candidates, edgePairs, joinEdges } from "./edges.ts";
import { type GridNodes, type ModelFacts, readNodes, type WallSides } from "./nodes.ts";
import { orderNodes } from "./order.ts";
import { gridColumns, sharedIds } from "./result.ts";
import { findShared, placeShared } from "./shared-nodes.ts";
import { balance } from "./solve.ts";
import { Classes } from "./state.ts";
import type { Grid } from "./types.ts";

/** The groups around each group the diagram or one of its nodes names, itself first. */
function groupChains(d: Diagram): Map<string, string[]> {
  const chains = new Map<string, string[]>();
  const named = [
    ...(d.groups ?? []).map((g) => g.id),
    ...d.layers.flatMap((l) => nodesIn(d, l).map((n) => n.group)),
  ];
  for (const g of named)
    if (g !== undefined && !chains.has(g)) chains.set(g, groupChain(d.groups, g));
  return chains;
}

/** The sides of each wall that runs beside layers. */
function wallSides(d: Diagram): WallSides[] {
  const out: WallSides[] = [];
  for (const w of d.walls ?? []) {
    const way = wallRun(d, w);
    const split = way?.run === "beside" ? wallSplit(d, way) : undefined;
    if (split === undefined || "layer" in split) continue;
    out.push({ wall: w.id, left: split.left, right: split.right });
  }
  return out;
}

/** Each cell's lane rank when lanes run as columns: a text's by the lane it joins. */
function cellLaneRanks(d: Diagram, rows: Rows): Map<string, number> | undefined {
  if (laneRun(d) !== "columns") return undefined;
  const lanes = (d.lanes ?? []).map((x) => x.id);
  return laneRanksOf(
    lanes,
    rows.map((r) => r.map((o) => ({ id: o.id, lane: laneOf(o) }))),
  );
}

/** Reads what the grid needs of the model's rules, once, so that the grid's parts read only data. */
function readModel(d: Diagram, rows: Rows): ModelFacts {
  return {
    chains: groupChains(d),
    laneRanks: cellLaneRanks(d, rows),
    columnRanks: columnRanks(d.columns),
    wallSides: wallSides(d),
  };
}

/** The ids nearest each alignment target that names no node. */
function nearNames(nodes: GridNodes): Map<string, string[]> {
  const near = new Map<string, string[]>();
  for (const t of nodes.alignOf) {
    if (t !== undefined && !nodes.index.has(t) && !near.has(t)) near.set(t, closest(t, nodes.ids));
  }
  return near;
}

/** Gives every cell's occupant its column of the grid, and names the facts of the model that cannot hold. */
export function buildGrid(d: Diagram, rows: Rows): Grid {
  const model = readModel(d, rows);
  const nodes = readNodes(d, rows, model);
  const state = new Classes(nodes.row);
  const groupProblems = orderNodes(d, model, nodes, state);
  const alignProblems = joinAlignments(d, nodes, state, nearNames(nodes));
  const shared = findShared(nodes);
  placeShared(nodes, state, shared);
  const { pairs, partners } = edgePairs(d, nodes);
  joinEdges(nodes, state, candidates(d, nodes, pairs, partners, shared));
  const packed = state.pack();
  balance(state, packed.col, pairs, packed.columns, shared);
  return {
    ...gridColumns(nodes, state, packed.col),
    alignProblems,
    groupProblems,
    shared: sharedIds(nodes, shared),
    laneRanks: model.laneRanks ?? new Map(),
  };
}

export type { Grid, GroupCode, GroupProblem } from "./types.ts";
