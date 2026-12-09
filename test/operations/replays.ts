// The diff of two diagrams said as commands and run one after another, each a write of its own as an agent runs them
// (DECISIONS.md, "One command is one write, and running it twice changes nothing").

import type { Diagram } from "../../src/objects/index.ts";
import { writeDiagram } from "../../src/objects/io.ts";
import { diffDiagrams } from "../../src/operations/diff/index.ts";
import type { Op } from "../../src/operations/ops.ts";
import { applyOps } from "../../src/pipeline/apply.ts";

/** The commands of the diff of a and b, and the diagram they give when run on a one after another, as its model writes it. */
export function replay(a: Diagram | null, b: Diagram): { ops: Op[]; file: string } {
  const ops = diffDiagrams(a, b);
  const r = applyOps(a, ops);
  if ("errors" in r) {
    const e = r.errors[0];
    throw new Error(
      `${JSON.stringify(ops[e?.index ?? 0])}: ${JSON.stringify(r.errors.slice(0, 3))}`,
    );
  }
  return { ops, file: writeDiagram(r.diagram) };
}
