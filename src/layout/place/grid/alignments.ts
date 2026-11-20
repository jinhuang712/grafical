import type { Diagram } from "../../../model/objects/diagram.ts";
import type { AlignmentProblem } from "./align.ts";
import { inTheWay } from "./in-the-way.ts";
import type { GridNodes } from "./nodes.ts";
import { alignFault, alignmentProblem } from "./problems.ts";
import type { Classes } from "./state.ts";

/** What joining the alignments reads: the diagram, its nodes, and the ids nearest each unknown target. */
interface Aligning {
  d: Diagram;
  nodes: GridNodes;
  s: Classes;
  near: Map<string, string[]>;
}

/** Joins node i to the column of the node it aligns to, t, or names why it cannot. */
function alignOne(w: Aligning, i: number, t: string): AlignmentProblem | undefined {
  const { d, nodes, s } = w;
  const j = nodes.index.get(t);
  const fault = alignFault(nodes, i, t, j);
  if (fault === "unknown-node") return alignmentProblem(d, nodes, i, fault, w.near.get(t) ?? []);
  if (fault !== undefined) return alignmentProblem(d, nodes, i, fault);
  if (j === undefined || s.join(i, j) !== "clash") return undefined;
  return alignmentProblem(d, nodes, i, "alignment-conflict", inTheWay(nodes, s, i, j));
}

/**
 * Step 2a: alignment facts are joins that must hold, in node order, so an earlier one wins.
 * Near holds the ids nearest each target that names no node.
 */
export function joinAlignments(
  d: Diagram,
  nodes: GridNodes,
  s: Classes,
  near: Map<string, string[]>,
): AlignmentProblem[] {
  const w: Aligning = { d, nodes, s, near };
  const problems: AlignmentProblem[] = [];
  for (let i = 0; i < s.n; i++) {
    const t = nodes.alignOf[i];
    const p = t === undefined ? undefined : alignOne(w, i, t);
    if (p !== undefined) problems.push(p);
  }
  return problems;
}
