import { describe, expect, it } from "vitest";
import { checkColumns } from "../../../src/operations/checks/columns.ts";
import { n, twoRows } from "../../fixtures/build.ts";

describe("checkColumns", () => {
  it("refuses a column that is not there", () => {
    const d = {
      ...twoRows([{ ...n("a", "A", "service", "m"), column: "c2" }], [], []),
      columns: [{ id: "c1" }],
    };
    expect(checkColumns(d, 0)).toMatchObject([
      { code: "unknown-column", index: 0, field: "node a.column", found: "c2" },
    ]);
  });

  it("refuses columns beside lanes that run as columns", () => {
    const d = {
      ...twoRows([{ ...n("a", "A", "service", "m"), lane: "l" }], [], []),
      columns: [{ id: "c1" }],
      lanes: [{ id: "l" }],
    };
    d.labels = [...(d.labels ?? []), { on: "l", text: "L" }];
    expect(checkColumns(d, 0)).toEqual([
      { code: "column-lanes", index: 0, field: "columns", found: "c1", facts: { lanes: ["l"] } },
    ]);
  });
});
