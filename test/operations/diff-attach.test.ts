// The lines of `grafical diff` for attached nodes (specs/decisions, "Where a thing sits is said by eight relations,
// each held exactly"), replayed one at a time through the write path, layout and checks included: no line takes a side
// another node holds at that moment, and the last gives the file of the diagram after.

import { describe, expect, it } from "vitest";
import type { Diagram } from "../../src/objects/index.ts";
import { writeDiagram } from "../../src/objects/io.ts";
import { diffDiagrams } from "../../src/operations/diff/index.ts";
import type { Op } from "../../src/operations/ops.ts";
import { attempt, isReport } from "../../src/pipeline/pipeline.ts";
import { createStubMeasurer } from "../../src/text/stub.ts";
import { go } from "../fixtures/apply.ts";

const m = createStubMeasurer();

/**
 * The diff from `before` to `after` replayed line by line as writes: the lines refused, each with the codes that
 * refused it, and the file the last write leaves.
 */
function replayAsWrites(
  before: Diagram | null,
  after: Diagram,
): { refused: string[]; file: string } {
  let d = before;
  const refused: string[] = [];
  for (const op of diffDiagrams(before, after)) {
    const r = attempt(d, op, { command: "replay" }, m);
    if (!isReport(r)) d = r.next;
    else {
      const codes = [...(r.errors ?? []), ...(r.defects ?? [])].map((x) => x.code);
      refused.push(`${JSON.stringify(op)}: ${codes.join(",")}`);
    }
  }
  return { refused, file: d === null ? "" : writeDiagram(d) };
}

/** One layer of a node a, with the nodes attached as `ops` say. */
const around = (...ops: object[]): Diagram =>
  go(
    null,
    { op: "diagram.set", title: "t" },
    { op: "layer.set", ids: ["l"] },
    { op: "node.set", ids: ["a"], label: "a", layer: "l" },
    ...ops,
  );

const attach = (id: string, anchor: string, side: string): Op =>
  ({ op: "node.set", ids: [id], label: id, attach: anchor, side }) as Op;

describe("the diff of attached nodes, replayed as writes", () => {
  it("lets a node wait for its anchor on a side no node holds, before, while or after it waits", () => {
    // y comes before its anchor x in the list, and a's bottom, its own side, is z's.
    const d = around(
      attach("y", "a", "top"),
      attach("x", "a", "right"),
      attach("z", "a", "bottom"),
      {
        op: "node.move",
        ids: ["y"],
        attach: "x",
        side: "bottom",
      },
    );
    expect(replayAsWrites(null, d)).toEqual({ refused: [], file: writeDiagram(d) });
  });

  it("lets two nodes that keep their entries swap their sides", () => {
    const b = around(attach("p", "a", "left"), attach("q", "a", "right"));
    const a = go(
      b,
      { op: "node.move", ids: ["p"], attach: "a", side: "top" },
      { op: "node.move", ids: ["q"], attach: "a", side: "left" },
      { op: "node.move", ids: ["p"], attach: "a", side: "right" },
    );
    expect(replayAsWrites(b, a)).toEqual({ refused: [], file: writeDiagram(a) });
    expect(replayAsWrites(a, b)).toEqual({ refused: [], file: writeDiagram(b) });
  });

  it("makes a node on a side a node that keeps its entry leaves only once that one has left", () => {
    const b = around(attach("q", "a", "right"));
    const a = go(
      b,
      { op: "node.move", ids: ["q"], attach: "a", side: "top" },
      attach("c", "a", "right"),
    );
    expect(replayAsWrites(b, a)).toEqual({ refused: [], file: writeDiagram(a) });
    expect(replayAsWrites(a, b)).toEqual({ refused: [], file: writeDiagram(b) });
  });
});
