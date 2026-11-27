// The walls (specs/decisions, "Walls as space"), checked over the whole diagram: their sides, what they let through
// and the edges that cross them.

import type { Facts, OpError } from "../../core/errors.ts";
import { attachRow } from "../../objects/attached.ts";
import type { Diagram } from "../../objects/diagram.ts";
import type { Edge } from "../../objects/edges/edge.ts";
import { closest } from "../../objects/file/suggest.ts";
import { endNodes, sideNodes } from "../../objects/members.ts";
import { everyNode, nodesIn } from "../../objects/places.ts";
import { groupChain } from "../../objects/regions/group.ts";
import type { Wall } from "../../objects/regions/wall.ts";
import { wallRun, wallSplit } from "../../objects/runs.ts";

/** Whether an edge runs from one side of a wall to the other. */
function joinsSides(d: Diagram, e: Edge, a: readonly string[], b: readonly string[]): boolean {
  const from = endNodes(d, e.from);
  const to = endNodes(d, e.to);
  const on = (ns: string[], side: readonly string[]) => ns.some((n) => side.includes(n));
  return (on(from, a) && on(to, b)) || (on(from, b) && on(to, a));
}

/** Whether a wall lets an edge through: it names the edge, or an end of it, or a group an end lies in. */
export function wallAllows(d: Diagram, w: Wall, e: Edge): boolean {
  const allow = w.allow ?? [];
  if (allow.includes(e.id)) return true;
  const group = new Map(everyNode(d).map((n) => [n.id, n.group] as const));
  for (const end of [e.from, e.to]) {
    const chain = group.has(end)
      ? [end, ...groupChain(d.groups, group.get(end))]
      : groupChain(d.groups, end);
    if (chain.some((id) => allow.includes(id))) return true;
  }
  return false;
}

/**
 * The rules for each wall: its sides name nodes and groups, and what it allows names
 * edges, nodes and groups; no node is on both sides; the sides lie above or beside
 * each other; and no edge runs from one side to the other unless the wall allows it.
 */
export function checkWalls(d: Diagram, index: number): OpError[] {
  const walls = d.walls ?? [];
  if (walls.length === 0) return [];
  const nodes = everyNode(d).map((n) => n.id);
  const sideIds = [...nodes, ...(d.groups ?? []).map((g) => g.id)];
  const passIds = [...sideIds, ...d.edges.map((e) => e.id)];
  return walls.flatMap((w) => {
    const unknown = unknownWallNames(w, index, sideIds, passIds);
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

/** The unknown-node errors for the ids a wall's sides and its allow list name that do not exist. */
function unknownWallNames(w: Wall, index: number, sideIds: string[], passIds: string[]): OpError[] {
  const unknown: OpError[] = [];
  for (const side of ["between", "and"] as const) {
    for (const id of w[side]) {
      if (sideIds.includes(id)) continue;
      unknown.push({
        code: "unknown-node",
        index,
        field: `wall ${w.id}.${side}`,
        found: id,
        facts: { near: closest(id, sideIds) },
      });
    }
  }
  for (const id of w.allow ?? []) {
    if (passIds.includes(id)) continue;
    unknown.push({
      code: "unknown-node",
      index,
      field: `wall ${w.id}.allow`,
      found: id,
      facts: { near: closest(id, passIds) },
    });
  }
  return unknown;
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
  for (const l of d.layers.filter((x) => !attachRow(x.id))) {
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
