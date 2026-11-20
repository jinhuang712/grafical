import { describe, expect, it } from "vitest";
import { stylesheetsAllowed } from "../../../src/objects/file/fields.ts";
import { checkStylesheet } from "../../../src/operations/checks/stylesheet.ts";
import { OUTSIDE } from "../../../src/pipeline/apply.ts";
import { twoRows } from "../../fixtures/build.ts";

const base = twoRows([], [], []);

describe("checkStylesheet", () => {
  it("takes no stylesheet, a built-in one and a file beside the diagram", () => {
    for (const stylesheet of [undefined, "dark", "brand.grafical"]) {
      const d = stylesheet === undefined ? base : { ...base, stylesheet };
      expect(checkStylesheet(d, OUTSIDE.builtIn, 0), stylesheet).toEqual([]);
    }
  });

  it("refuses a stylesheet that is neither built in nor a file", () => {
    expect(checkStylesheet({ ...base, stylesheet: "neon" }, OUTSIDE.builtIn, 3)).toEqual([
      {
        code: "bad-value",
        index: 3,
        field: "stylesheet",
        found: "neon",
        facts: { allowed: stylesheetsAllowed(OUTSIDE.builtIn) },
      },
    ]);
  });
});
