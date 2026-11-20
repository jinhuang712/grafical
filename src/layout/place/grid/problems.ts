// The second job of the grid: naming the facts that cannot hold. The steps that give the
// nodes their columns say where a fact failed; these turn it into the problem a write refuses.

import type { Facts } from "../../../core/errors.ts";
import type { Diagram } from "../../../model/objects/diagram.ts";

import type { AlignmentCode, AlignmentProblem } from "./align.ts";
import { type GridNodes, groupsAround, idOf, inGroup, layerIdOf } from "./nodes.ts";
import type { GroupProblem, StepProblem } from "./types.ts";

/** What is wrong with node i's alignment to t, its index j, before any join is tried. */
export function alignFault(
  nodes: GridNodes,
  i: number,
  t: string,
  j: number | undefined,
): AlignmentCode | undefined {
  if (t === idOf(nodes, i)) return "self-alignment";
  if (j === undefined) return "unknown-node";
  return nodes.row[j] === nodes.row[i] ? "same-layer" : undefined;
}

/** The facts of an alignment problem of each code: what the agent needs to mend it. Names: see alignmentProblem. */
function alignFacts(
  d: Diagram,
  nodes: GridNodes,
  i: number,
  code: AlignmentCode,
  names: string[],
): Facts {
  const id = idOf(nodes, i);
  if (code === "self-alignment") return { node: id };
  if (code === "unknown-node") return { node: id, near: names };
  if (code === "same-layer") return { node: id, layer: layerIdOf(d, nodes, i) };
  return { node: id, layer: layerIdOf(d, nodes, i), ...(names.length > 0 ? { nodes: names } : {}) };
}

/** Node i's alignment that cannot hold. Names are the nodes in its way for a conflict, and the ids nearest its target for an unknown node. */
export function alignmentProblem(
  d: Diagram,
  nodes: GridNodes,
  i: number,
  code: AlignmentCode,
  names: string[] = [],
): AlignmentProblem {
  const t = nodes.alignOf[i] as string;
  return {
    code,
    node: idOf(nodes, i),
    target: t,
    found: t,
    facts: alignFacts(d, nodes, i, code, names),
  };
}

/** Node s placed by steps, whose cell node block keeps. */
export function stepProblem(d: Diagram, nodes: GridNodes, s: number, block: number): StepProblem {
  return {
    code: "step-blocked",
    node: idOf(nodes, s),
    found: idOf(nodes, s),
    facts: { node: idOf(nodes, block), layer: layerIdOf(d, nodes, s) },
  };
}

/** The first two nodes whose columns cannot keep their order. */
export function columnOrderProblem(d: Diagram, clash: [string, string]): GroupProblem {
  const column = d.layers.flatMap((l) => l.nodes).find((n) => n.id === clash[0])?.column ?? "";
  return { code: "column-order", group: column, found: clash[0], facts: { nodes: clash } };
}

/** The first two nodes that cannot keep their sides of a wall. */
export function wallSidesProblem(wall: string, clash: string[]): GroupProblem {
  return { code: "wall-sides", group: wall, found: wall, facts: { wall, nodes: clash } };
}

/**
 * A node or another group that would lie left of group g's box in one layer and right of it in another: the box
 * covers every layer from its top member to its bottom one, which the facts name (`top`, `bottom`). The facts say
 * where: the layer and the node in it, or the layer whose nodes cannot all stand on one side, or the other group
 * (`beside`).
 */
export function groupConflict(
  d: Diagram,
  g: string,
  span: [number, number],
  at: Facts,
): GroupProblem {
  const facts = { ...at, top: d.layers[span[0]]?.id ?? "", bottom: d.layers[span[1]]?.id ?? "" };
  const p: GroupProblem = {
    code: "group-conflict",
    group: g,
    found: facts.beside ?? facts.node ?? facts.layer ?? "",
    facts: { group: g, ...facts },
  };
  if (facts.node !== undefined) p.node = facts.node;
  return p;
}

/** A node that stands inside group g's block of one layer, between its first and last member. */
export interface Stranger {
  g: string;
  /** The layer, left to right. */
  list: number[];
  node: number;
  /** The places in the layer of g's first and last member. */
  first: number;
  last: number;
}

/** The first and last place in the layer of group h's members. */
function spanIn(nodes: GridNodes, list: number[], h: string): [number, number] | undefined {
  const k = list.map((i, x) => (inGroup(nodes, i, h) ? x : -1)).filter((x) => x >= 0);
  return k.length > 0 ? [k[0] as number, k[k.length - 1] as number] : undefined;
}

/** The innermost group whose members the stranger stands between, or g. */
function innermostAround(
  d: Diagram,
  chains: Map<string, string[]>,
  nodes: GridNodes,
  s: Stranger,
): string {
  const at0 = s.list.indexOf(s.node);
  const around = (d.groups ?? [])
    .map((x) => x.id)
    .filter((h) => {
      const sp = spanIn(nodes, s.list, h);
      return !inGroup(nodes, s.node, h) && sp !== undefined && sp[0] < at0 && at0 < sp[1];
    })
    .sort((a, b) => groupsAround(chains, a).length - groupsAround(chains, b).length);
  return around[around.length - 1] ?? s.g;
}

/**
 * A node that splits group g's block. Groups nest: the facts name the innermost group whose members the node
 * stands between, and its members nearest the node on either side.
 */
export function groupSplitProblem(
  d: Diagram,
  chains: Map<string, string[]>,
  nodes: GridNodes,
  s: Stranger,
): GroupProblem {
  const id = idOf(nodes, s.node);
  const at0 = s.list.indexOf(s.node);
  const inner = innermostAround(d, chains, nodes, s);
  const members = s.list.map((i, x) => (inGroup(nodes, i, inner) ? x : -1)).filter((x) => x >= 0);
  const left = members.filter((x) => x < at0).at(-1) ?? s.first;
  const right = members.find((x) => x > at0) ?? s.last;
  const between = [left, right].map((k) => idOf(nodes, s.list[k] as number));
  // A text is no node, so the facts name it as a text (specs/decisions, "A text is the picture's own words, and a
  // note is words about one object").
  const stands = (d.texts ?? []).some((t) => t.id === id) ? { text: id } : { node: id };
  return {
    code: "group-split",
    group: s.g,
    node: id,
    found: id,
    facts: { ...stands, layer: layerIdOf(d, nodes, s.node), group: inner, between },
  };
}
