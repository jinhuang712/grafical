import { describe, expect, it } from "vitest";
import { MARK_TEXT_MAX } from "../../../src/objects/nodes/mark.ts";
import { checkLegend, legendWeightProblem } from "../../../src/operations/checks/legend.ts";
import { nodeTypes } from "../../../src/theme/paint.ts";
import { PAINT } from "../../../src/theme/themes.ts";
import { n, twoRows } from "../../fixtures/build.ts";

const base = twoRows([n("a", "A", "service", "m")], [], []);

describe("checkLegend", () => {
  it("takes a type that exists, a weight within limits and a short mark", () => {
    const legend = {
      types: [{ id: "service", text: "a service" }],
      weights: [
        { id: "thick", text: "busy" },
        { id: "3", text: "three" },
      ],
      marks: [{ id: "!", text: "warning" }],
    };
    expect(checkLegend({ ...base, legend }, 0, nodeTypes(PAINT))).toEqual([]);
  });

  it("refuses a type that is not there, a name twice, thin, and a mark too long", () => {
    const legend = {
      types: [
        { id: "nope", text: "x" },
        { id: "service", text: "s" },
        { id: "service", text: "again" },
      ],
      weights: [{ id: "thin", text: "t" }],
      marks: [{ id: "x".repeat(MARK_TEXT_MAX + 1), text: "m" }],
    };
    expect(
      checkLegend({ ...base, legend }, 0, nodeTypes(PAINT)).map((x) => [x.code, x.field, x.found]),
    ).toEqual([
      ["unknown-type", "legend.types", "nope"],
      ["duplicate-id", "legend.types", "service"],
      ["bad-value", "legend.weights", "thin"],
      ["mark-too-long", "legend.marks", "x".repeat(MARK_TEXT_MAX + 1)],
    ]);
  });
});

describe("legendWeightProblem", () => {
  it("takes a level other than thin and a width within limits", () => {
    expect(legendWeightProblem("thick")).toBeUndefined();
    expect(legendWeightProblem("2.5")).toBeUndefined();
    expect(legendWeightProblem("thin")).toMatchObject({ allowed: ["thick", "heavy"] });
    expect(legendWeightProblem("99")).toBeDefined();
  });
});
