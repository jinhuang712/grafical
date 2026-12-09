// The measured conditions of the drawing, as warnings (DECISIONS.md, "An answer says what happened, and a write
// reports only what it changed"), read from the drawing's facts and the diagram it is of.

import type { Warning } from "../core/errors.ts";
import { builtInType } from "../objects/classes/type.ts";
import type { Diagram } from "../objects/index.ts";
import { labelsOf } from "../objects/labels.ts";
import { endKind, endNodes } from "../objects/members.ts";
import { groupChain } from "../objects/regions/group.ts";
import { withFollowedWeights } from "../theme/look.ts";
import { barsOf, bentEdges, passedAmongNodes } from "./counts.ts";
import type { Drawing } from "./drawn.ts";

/**
 * For each sort of edge between a node of the group and one end outside it, each node's first such edge. The key of a
 * sort holds its direction, its end outside the group and its look: kind, label, weight and arrowheads.
 */
function firstEdgesBySort(d: Diagram, inside: Set<string>): Map<string, Map<string, string>> {
  const by = new Map<string, Map<string, string>>();
  const followed = withFollowedWeights(d);
  const labels = labelsOf(followed);
  for (const e of followed.edges) {
    for (const [inner, end, way] of [
      [e.from, e.to, "out"],
      [e.to, e.from, "in"],
    ] as const) {
      if (!inside.has(inner) || endNodes(d, end).some((n) => inside.has(n))) continue;
      const look = [
        builtInType(followed.types, e.type),
        labels.get(e.id)?.text ?? "",
        e.weight ?? "thin",
        e.both === true,
      ];
      const key = JSON.stringify([way, end, ...look]);
      const firsts = by.get(key) ?? new Map<string, string>();
      if (!firsts.has(inner)) firsts.set(inner, e.id);
      by.set(key, firsts);
    }
  }
  return by;
}

/**
 * The groups each of whose nodes, two or more, has an edge to one end outside the group, or from it, the edges alike in
 * kind, label, weight and arrowheads, with those edges (DECISIONS.md, "An edge from every node of a group is a warning").
 * A group inside another that has the same edges is left out.
 */
function edgesPerMember(d: Diagram): { group: string; edges: string[] }[] {
  const found: { group: string; key: string; edges: string[] }[] = [];
  for (const g of d.groups ?? []) {
    const endIds = endNodes(d, g.id);
    if (endIds.length < 2) continue;
    for (const [key, firsts] of firstEdgesBySort(d, new Set(endIds))) {
      if (firsts.size === endIds.length)
        found.push({ group: g.id, key, edges: endIds.map((b) => firsts.get(b) ?? "") });
    }
  }
  return found
    .filter((x) => {
      const outer = groupChain(d.groups, x.group).slice(1);
      return !found.some((o) => o.key === x.key && outer.includes(o.group));
    })
    .map(({ group, edges }) => ({ group, edges }));
}

/**
 * The measured conditions of the drawing, as warnings, in the order of their codes (DECISIONS.md, "An answer says
 * what happened, and a write reports only what it changed"): the edges bent more than twice, the edges that pass layers, the edges across a group's border, the tight runs,
 * the crowded labels, the nodes no edge reaches, the nodes beside all they connect to, the groups each of whose nodes has an edge alike to one end, and each
 * pair of edges that cross. The first five are the places that bent, passing, across, tight and crowded count. `facts`
 * is the diagram drawn.
 */
export function warningsOf(dr: Drawing, facts: Diagram): Warning[] {
  const c = dr.composition;
  // An edge to a group, a layer or a lane reaches every node it holds: those nodes are connected in the picture.
  const d = facts;
  const bars = barsOf(d);
  const reached = new Set(
    d.edges
      .flatMap((e) => [e.from, e.to])
      .filter((id) => endKind(d, id) !== "node")
      .flatMap((id) => endNodes(d, id)),
  );
  const edgeCount = new Map(dr.nodes.map((b) => [b.id, b.edges]));
  const lonely = (id: string) => (edgeCount.get(id) ?? 0) === 0 && !reached.has(id);
  return [
    ...bentEdges(dr.edges).map(
      (l): Warning => ({ code: "bent-edge", facts: { edge: l.id, bends: l.bends, skip: l.skip } }),
    ),
    ...dr.edges.flatMap((l): Warning[] => {
      const layers = passedAmongNodes(l, bars);
      return layers.length === 0 ? [] : [{ code: "passing-layer", facts: { edge: l.id, layers } }];
    }),
    ...c.across.map(
      (a): Warning => ({ code: "edge-across-group", facts: { edge: a.id, groups: a.groups } }),
    ),
    ...c.tight.map(
      (t): Warning => ({
        code: "tight-edges",
        facts: { edges: [t.a, t.b], over: Math.round(t.hi - t.lo) },
      }),
    ),
    ...c.crowded.map((x): Warning => ({ code: "crowded-label", facts: { edge: x.id } })),
    ...dr.nodes
      .filter((b) => lonely(b.id))
      .map((b): Warning => ({ code: "lonely-node", facts: { node: b.id } })),
    ...dr.aside.map(
      (a): Warning => ({ code: "node-aside", facts: { node: a.node, nodes: a.users } }),
    ),
    ...edgesPerMember(d).map((x): Warning => ({ code: "edge-per-member", facts: x })),
    ...dr.edges.flatMap((l) =>
      l.crosses
        .filter((o) => l.id < o)
        .map((o): Warning => ({ code: "crossing", facts: { edges: [l.id, o] } })),
    ),
  ];
}
