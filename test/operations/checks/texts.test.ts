import { describe, expect, it } from "vitest";
import { orderMembers } from "../../../src/objects/places.ts";
import type { DiagramText } from "../../../src/objects/texts/text.ts";
import { checkTexts } from "../../../src/operations/checks/texts.ts";
import { e, n, twoRows } from "../../fixtures/build.ts";

const texts = (...list: DiagramText[]) => ({
  ...twoRows([n("a", "A", "service", "m")], [n("b", "B", "service", "m")], [e("a", "b", "call")]),
  texts: list,
});

describe("checkTexts", () => {
  it("takes a text in a cell its layer's order lists, at a side and at the foot", () => {
    const d = texts(
      { id: "t1", text: "x", layer: "top" },
      { id: "t2", text: "y", side: "left", at: 0.5 },
      { id: "t3", text: "z", foot: true },
    );
    const top = d.layers[0];
    if (top !== undefined) orderMembers(d, top, ["a", "t1"]);
    expect(checkTexts(d, 0)).toEqual([]);
  });

  it("refuses two places, none, a layer that is not there and a side with no fraction", () => {
    const d = texts(
      { id: "t1", text: "x", foot: true, side: "left", at: 0 },
      { id: "t2", text: "y" },
      { id: "t3", text: "z", layer: "nope" },
      { id: "t4", text: "w", side: "left" },
    );
    expect(checkTexts(d, 0).map((x) => [x.code, x.field])).toEqual([
      ["conflicting-position", "text t1"],
      ["missing-field", "text t2.place"],
      ["unknown-layer", "text t3.layer"],
      ["missing-field", "text t4.at"],
    ]);
  });

  it("refuses a text in a bar, and a layer's order that leaves out a text in its cells", () => {
    const d = texts({ id: "t", text: "x", layer: "bar" });
    const bar = { id: "bar", label: "Bar" };
    d.layers.push(bar);
    orderMembers(d, bar, ["t"]);
    d.edges.push(e("b", "bar", "call"));
    expect(checkTexts(d, 0)).toEqual([
      {
        code: "text-in-bar",
        index: 0,
        field: "text t.layer",
        found: "bar",
        facts: { layer: "bar", text: "t" },
      },
    ]);
    const missing = texts({ id: "t", text: "x", layer: "top" });
    expect(checkTexts(missing, 0)).toEqual([
      {
        code: "bad-value",
        index: 0,
        field: "order top-order",
        found: "",
        facts: { allowed: ["a", "t"] },
      },
    ]);
  });
});
