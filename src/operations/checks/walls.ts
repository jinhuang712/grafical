// The walls (specs/decisions, "Walls as space"), checked over the whole diagram: their sides, what they let through
// and the edges that cross them.

import type { Facts, OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import type { Edge } from "../../objects/edges/edge.ts";
import { among, endNodes, sideNodes, wallAllows } from "../../objects/members.ts";
import { nodesIn } from "../../objects/places.ts";
import { WALL_ATTRIBUTES, type Wall } from "../../objects/regions/wall.ts";
import { wallRun, wallSplit } from "../../objects/runs.ts";

/** Whether an edge runs from one side of a wall to the other. */
function joinsSides(d: Diagram, e: Edge, a: readonly string[], b: readonly string[]): boolean {
  const from = endNodes(d, e.from);
  const to = endNodes(d, e.to);
  const on = (ns: string[], side: readonly string[]) => ns.some((n) => side.includes(n));
  return (on(from, a) && on(to, b)) || (on(from, b) && on(to, a));
}

/**
 * The rules for each wall: its sides name nodes and groups, and what it allows names
 * edges, nodes and groups; no node is on both sides; the sides lie above or beside
 * each other; and no edge runs from one side to the other unless the wall allows it.
 */
export function checkWalls(d: Diagram, index: number): OpError[] {
  const walls = d.walls ?? [];
  if (walls.length === 0) return [];
  return walls.flatMap((w) => {
    const unknown = WALL_ATTRIBUTES.unknown(w, among(d), index, (f) => `wall ${w.id}.${f}`);
    if (unknown.length > 0) return unknown;
    const a = sideNodes(d, w.between);
    const b = sideNodes(d, w.and);
    const problem = sidesProblem(d, w, a, b);
    if (problem !== undefined) {
      return [{ code: "wall-sides", index, field: `wall ${w.id}`, found: w.id, facts: problem }];
    }
    return crossings(d, w, a, b, index);
  });
}

/**
 * What is wrong with a wall's sides, as the facts of a wall-sides error: the nodes on both
 * sides, the layer the sides share when they are neither above nor beside each other, or
 * the layer a wall up and down finds no place in. Undefined when the sides are sound.
 */
function sidesProblem(d: Diagram, w: Wall, a: string[], b: string[]): Facts | undefined {
  const both = a.filter((n) => b.includes(n));
  if (both.length > 0) return { nodes: both };
  const run = wallRun(d, w);
  if (run === undefined) return sharedLayer(d, a, b);
  const split = run.run === "beside" ? wallSplit(d, run) : undefined;
  return split !== undefined && "layer" in split ? split : undefined;
}

/** The wall-crossed errors for the edges that run from one side of a wall to the other unallowed. */
function crossings(d: Diagram, w: Wall, a: string[], b: string[], index: number): OpError[] {
  return d.edges.flatMap((e) =>
    !joinsSides(d, e, a, b) || wallAllows(d, w, e)
      ? []
      : [
          {
            code: "wall-crossed",
            index,
            field: `edge ${e.id}`,
            found: e.id,
            facts: { wall: w.id },
          },
        ],
  );
}

/** The first layer both sides hold nodes in, with those nodes; or the nodes of a side that is empty. */
function sharedLayer(d: Diagram, a: string[], b: string[]): { layer?: string; nodes: string[] } {
  if (a.length === 0 || b.length === 0) return { nodes: [] };
  for (const l of d.layers) {
    const here = nodesIn(d, l)
      .filter((n) => a.includes(n.id) || b.includes(n.id))
      .map((n) => n.id);
    if (here.some((n) => a.includes(n)) && here.some((n) => b.includes(n))) {
      return { layer: l.id, nodes: here };
    }
  }
  // The sides interleave by layers: name each side's nodes.
  return { nodes: [...a, ...b] };
}
