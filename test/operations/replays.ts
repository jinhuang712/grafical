// The diff of two diagrams said as commands and run one after another, each a write of its own as an agent runs them
// (specs/decisions, "One command is one write, and running it twice changes nothing").

import { expect } from "vitest";
import type { Diagram } from "../../src/objects/index.ts";
import { writeDiagram } from "../../src/objects/io.ts";
import { diffDiagrams } from "../../src/operations/diff/index.ts";
import { applyOps } from "../../src/pipeline/apply.ts";

/** Checks that the diff of a and b, run on a one command after another, gives b, file for file. */
export function replays(a: Diagram | null, b: Diagram): void {
  const ops = diffDiagrams(a, b);
  const r = applyOps(a, ops);
  if ("errors" in r) {
    const e = r.errors[0];
    throw new Error(
      `${JSON.stringify(ops[e?.index ?? 0])}: ${JSON.stringify(r.errors.slice(0, 3))}`,
    );
  }
  expect(writeDiagram(r.diagram)).toBe(writeDiagram(b));
}
