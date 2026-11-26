import { describe, expect, it } from "vitest";
import type { DiagramNode } from "../../../src/objects/node.ts";
import { putStepped } from "../../../src/objects/places.ts";
import { checkSteps } from "../../../src/operations/checks/steps.ts";
import { n, twoRows } from "../../fixtures/build.ts";

const placed = (...nodes: DiagramNode[]) => {
  const d = twoRows([n("a", "A", "service", "m")], [], []);
  for (const x of nodes) putStepped(d, x);
  return d;
};
const step = (id: string, more: Partial<DiagramNode>): DiagramNode => ({
  id,
  label: id,
  kind: "service",
  ...more,
});

describe("checkSteps", () => {
  it("takes a node that steps from a node that exists", () => {
    expect(checkSteps(placed(step("x", { from: "a", down: 1 })), 0)).toEqual([]);
  });

  it("refuses a step from nothing, no step at all, and both ways along one axis", () => {
    const d = placed(
      step("x", { from: "nope", down: 1 }),
      step("y", { from: "a" }),
      step("z", { from: "a", down: 1, up: 1 }),
    );
    expect(checkSteps(d, 1).map((x) => [x.code, x.field, x.found])).toEqual([
      ["unknown-node", "nodes[0].from", "nope"],
      ["missing-field", "down,up,left,right", ""],
      ["conflicting-position", "down,up", "down,up"],
    ]);
  });

  it("refuses nodes that step from each other", () => {
    const d = placed(step("p", { from: "q", down: 1 }), step("q", { from: "p", down: 1 }));
    expect(checkSteps(d, 0)).toEqual([
      {
        code: "step-cycle",
        index: 0,
        field: "nodes[0].from",
        found: "q",
        facts: { chain: ["p", "q", "p"] },
      },
      {
        code: "step-cycle",
        index: 0,
        field: "nodes[1].from",
        found: "p",
        facts: { chain: ["q", "p", "q"] },
      },
    ]);
  });
});
