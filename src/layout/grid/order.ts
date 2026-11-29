// Step 1 of the grid: the "left of" constraints between nodes, from the order of each
// layer, lanes, groups, columns and walls.

import type { Diagram } from "../../objects/diagram.ts";
import { nodesIn } from "../../objects/places.ts";
import { groupConstraints } from "./groups.ts";
import { type GridNodes, idOf, type ModelFacts } from "./nodes.ts";
import { columnOrderProblem, wallSidesProblem } from "./problems.ts";
import type { Classes } from "./state.ts";
import type { GroupProblem } from "./types.ts";

/** Each node lies left of the next in its layer. */
function layerOrder(nodes: GridNodes, s: Classes): void {
  for (const list of nodes.rows) {
    for (let k = 1; k < list.length; k++) s.require(list[k - 1] as number, list[k] as number);
  }
}

/**
 * Column lanes: every node of a lane, in any layer, lies left of every node of the
 * next lane. Layers are already in lane order (layout sorts them), so no cycle forms.
 */
function laneOrder(ranks: Map<string, number>, nodes: GridNodes, s: Classes): void {
  const byRank = new Map<number, number[]>();
  for (let i = 0; i < s.n; i++) {
    const r = ranks.get(idOf(nodes, i)) ?? 0;
    byRank.set(r, [...(byRank.get(r) ?? []), i]);
  }
  const order = [...byRank.keys()].sort((a, b) => a - b);
  for (let k = 1; k < order.length; k++) {
    const right = byRank.get(order[k] as number) ?? [];
    for (const a of byRank.get(order[k - 1] as number) ?? []) {
      for (const b of right) if (!s.after(a).includes(b)) s.require(a, b);
    }
  }
}

/**
 * Puts the first node of each pair left of the second where the constraints allow it,
 * and names the first pair that cannot hold.
 */
function sides(
  nodes: GridNodes,
  s: Classes,
  pairs: [string, string][],
): [string, string] | undefined {
  let clash: [string, string] | undefined;
  for (const [a, b] of pairs) {
    const i = nodes.index.get(a);
    const j = nodes.index.get(b);
    if (i === undefined || j === undefined || s.before(i, j)) continue;
    clash ??= [a, b];
  }
  return clash;
}

/**
 * Columns (specs/decisions, "Columns beside layers"): every node of a column lies left of every node of a later
 * column, in every layer. Layers are already in column order, so only another fact can contradict it: the first
 * pair that cannot hold is refused.
 */
function columnOrder(
  d: Diagram,
  ranks: Map<string, number>,
  nodes: GridNodes,
  s: Classes,
): GroupProblem | undefined {
  if (ranks.size === 0) return undefined;
  const rankOf = new Map(
    d.layers.flatMap((l) =>
      nodesIn(d, l).flatMap((n) => {
        const r = n.column === undefined ? undefined : ranks.get(n.column);
        return r === undefined ? [] : [[n.id, r] as const];
      }),
    ),
  );
  const pairs: [string, string][] = [];
  for (const [a, ra] of rankOf) {
    for (const [b, rb] of rankOf) if (rb > ra) pairs.push([a, b]);
  }
  const clash = sides(nodes, s, pairs);
  return clash === undefined ? undefined : columnOrderProblem(d, clash);
}

/**
 * Walls up and down (specs/decisions, "Walls as space"): every node left of a wall, in the layers it spans, lies
 * left of every node right of it, so that the wall's space can run between their columns.
 */
function wallOrder(model: ModelFacts, nodes: GridNodes, s: Classes): GroupProblem[] {
  const problems: GroupProblem[] = [];
  for (const w of model.wallSides) {
    const pairs = w.left.flatMap((a) => w.right.map((b): [string, string] => [a, b]));
    const clash = sides(nodes, s, pairs);
    if (clash !== undefined) problems.push(wallSidesProblem(w.wall, clash));
  }
  return problems;
}

/** Adds every "left of" constraint, and names the groups, columns and walls that cannot hold. */
export function orderNodes(
  d: Diagram,
  model: ModelFacts,
  nodes: GridNodes,
  s: Classes,
): GroupProblem[] {
  layerOrder(nodes, s);
  if (model.laneRanks !== undefined) laneOrder(model.laneRanks, nodes, s);
  const problems = groupConstraints(d, model.chains, nodes, s);
  const column = columnOrder(d, model.columnRanks, nodes, s);
  if (column !== undefined) problems.push(column);
  problems.push(...wallOrder(model, nodes, s));
  return problems;
}
