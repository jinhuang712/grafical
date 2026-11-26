import { describe, expect, it } from "vitest";
import type { Diagram } from "../../../src/objects/diagram.ts";
import { nodesIn } from "../../../src/objects/places.ts";
import { checkAligns } from "../../../src/operations/checks/aligns.ts";
import { n, twoRows } from "../../fixtures/build.ts";

const aligned = (d: Diagram) =>
  checkAligns(
    d,
    2,
    new Map(d.layers.flatMap((l) => nodesIn(d, l).map((x) => [x.id, l.id] as const))),
    d.layers.flatMap((l) => nodesIn(d, l).map((x) => x.id)),
  );

describe("checkAligns", () => {
  it("takes an align to a node in another layer", () => {
    const d = twoRows(
      [n("a", "A", "service", "m", { align: "c" })],
      [n("c", "C", "service", "m")],
      [],
    );
    expect(aligned(d)).toEqual([]);
  });

  it("refuses an align to a node in the same layer, and to a node that is not there", () => {
    const d = twoRows(
      [n("a", "A", "service", "m", { align: "b" }), n("b", "B", "service", "m")],
      [n("c", "C", "service", "m", { align: "zzz" })],
      [],
    );
    const [same, missing] = aligned(d);
    expect(same).toEqual({
      code: "align-same-layer",
      index: 2,
      field: "layers[0].nodes[0].align",
      found: "b",
      facts: { node: "a", layer: "top" },
    });
    expect(missing).toMatchObject({
      code: "unknown-node",
      index: 2,
      field: "layers[1].nodes[0].align",
      found: "zzz",
    });
  });
});
