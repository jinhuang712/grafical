// The groups placement boxes, and how their boxes nest (specs/decisions, "Every layered diagram type"): a group's
// members are its own nodes and those of its inner groups, and a group the grid cannot box draws no box.

import type { Diagram } from "../../objects/diagram.ts";
import { groupChain } from "../../objects/regions/group.ts";
import { groupOf } from "../grid/cells.ts";
import type { GroupProblem } from "../grid/index.ts";
import type { PLayer, PNode } from "./across.ts";

/** The groups that can be boxed, their members, and how their boxes nest. */
export interface GroupTree {
  /** The groups that can be boxed, in the diagram's order. */
  ids: string[];
  /** The members of each boxed group that holds a node, its inner groups' included, layer by layer, in order. */
  membersOf: Map<string, PNode[]>;
  /** The boxed groups around a node, innermost first. */
  chainOf: (n: PNode) => string[];
  /** The outermost boxed group around n that does not hold other, if any. */
  outerOf: (n: PNode, other?: PNode) => string | undefined;
  /** The boxed group a group sits in. */
  parentOf: (g: string) => string | undefined;
  /** The boxed groups directly inside a group. An empty group draws no box. */
  innerOf: (g: string) => string[];
  /** How many boxes lie between a member and the side of g's box, g's own included. */
  levels: (m: PNode, g: string) => number;
}

/** The boxed groups of a diagram whose nodes lie in these layers; a group with a problem is not boxed. */
export function groupTree(d: Diagram, problems: GroupProblem[], layers: PLayer[]): GroupTree {
  const broken = new Set(problems.map((p) => p.group));
  const ids = (d.groups ?? []).map((g) => g.id).filter((g) => !broken.has(g));
  const chainOf = (n: PNode): string[] =>
    groupChain(d.groups, groupOf(n.is)).filter((g) => ids.includes(g));
  const membersOf = new Map<string, PNode[]>();
  for (const l of layers) {
    for (const n of l.nodes) {
      for (const g of chainOf(n)) {
        const list = membersOf.get(g) ?? [];
        list.push(n);
        membersOf.set(g, list);
      }
    }
  }
  const outerOf = (n: PNode, other?: PNode): string | undefined => {
    const around = other === undefined ? [] : chainOf(other);
    return chainOf(n)
      .filter((g) => !around.includes(g))
      .pop();
  };
  const parentOf = (g: string): string | undefined =>
    groupChain(d.groups, g)
      .slice(1)
      .find((x) => membersOf.has(x));
  const innerOf = (g: string): string[] => ids.filter((x) => membersOf.has(x) && parentOf(x) === g);
  const levels = (m: PNode, g: string) => chainOf(m).indexOf(g) + 1;
  return { ids, membersOf, chainOf, outerOf, parentOf, innerOf, levels };
}
