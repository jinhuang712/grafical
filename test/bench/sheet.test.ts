// `pnpm bench sheet` (specs/benchmark.md): pictures side by side on one sheet, a row each, blind when asked.

import { describe, expect, it } from "vitest";
import { keyPath, layoutSheet, MAX_ZOOM, rowScale, SHEET_WIDTH } from "../../bench/sheet.ts";
import { parseSheet, SheetError } from "../../bench/sheet-args.ts";

const sizes = new Map([
  ["a.png", { w: 400, h: 300 }],
  ["b.png", { w: 400, h: 200 }],
  ["c.png", { w: 1800, h: 900 }],
]);
const same = <T>(xs: T[]): T[] => xs;

describe("pnpm bench sheet", () => {
  it("reads the sheet's options, then one row for each --row with its title, note, crop and cells", () => {
    const spec = parseSheet([
      "--out",
      "s.png",
      "--title",
      "Which reads best?",
      "--row",
      "1 a larger title",
      "--note",
      "18 → 26 px",
      "--crop",
      "0,0,420,112",
      "now=a.png",
      "after=b.png",
      "--row",
      "whole=c.png",
    ]);
    expect(spec).toEqual({
      out: "s.png",
      title: "Which reads best?",
      blind: false,
      rows: [
        {
          title: "1 a larger title",
          note: "18 → 26 px",
          crop: [0, 0, 420, 112],
          cells: [
            { label: "now", file: "a.png" },
            { label: "after", file: "b.png" },
          ],
        },
        { title: "", note: "", crop: null, cells: [{ label: "whole", file: "c.png" }] },
      ],
    });
  });

  it("refuses a command line it cannot read as a usage error", () => {
    const bad = [
      ["--row", "a=a.png"],
      ["--out", "s.png"],
      ["--out", "s.png", "--row", "only a title"],
      ["--out", "s.png", "--row", "--crop", "0,0,0,10", "a=a.png"],
      ["--out", "s.png", "--row", "--size", "2", "a=a.png"],
      ["--out", "s.png", "--row", "t", "a.png"],
    ];
    for (const args of bad) {
      expect(() => parseSheet(args), args.join(" ")).toThrow(SheetError);
      try {
        parseSheet(args);
      } catch (e) {
        expect((e as SheetError).code).toBe(2);
      }
    }
  });

  it("gives one row's cells one scale, as large as the width allows and at most twice", () => {
    const sheet = layoutSheet(
      parseSheet(["--out", "s.png", "--row", "a=a.png", "b=b.png", "--row", "c=c.png"]),
      sizes,
    );
    const [a, b, c] = sheet.cells;
    expect(a?.w).toBe(b?.w);
    expect((a?.w ?? 0) / 400).toBeCloseTo((b?.h ?? 0) / 200);
    expect((a?.w ?? 0) / 400).toBeLessThanOrEqual(MAX_ZOOM);
    expect((c?.x ?? 0) + (c?.w ?? 0)).toBeLessThanOrEqual(SHEET_WIDTH);
    expect(rowScale([100], 1)).toBe(MAX_ZOOM);
  });

  it("crops every cell of a row to the same box", () => {
    const sheet = layoutSheet(
      parseSheet(["--out", "s.png", "--row", "--crop", "10,20,100,50", "a=a.png", "b=b.png"]),
      sizes,
    );
    expect(sheet.cells.map((c) => c.view)).toEqual([
      [10, 20, 100, 50],
      [10, 20, 100, 50],
    ]);
  });

  it("blind: names every cell by a letter in the shuffled order, two to a row, and keys each letter", () => {
    const spec = parseSheet([
      "--out",
      "out/s.png",
      "--blind",
      "--row",
      "first",
      "--note",
      "hidden",
      "x=a.png",
      "y=b.png",
      "--row",
      "z=c.png",
    ]);
    const sheet = layoutSheet(spec, sizes, same);
    expect(sheet.cells.map((c) => c.label)).toEqual(["A", "B", "C"]);
    expect(sheet.heads).toEqual([]);
    expect(sheet.key).toEqual(["A x a.png", "B y b.png", "C z c.png"]);
    expect(sheet.cells[2]?.y).toBeGreaterThan(sheet.cells[0]?.y ?? 0);
    const flipped = layoutSheet(spec, sizes, <T>(xs: T[]) => [...xs].reverse());
    expect(flipped.key).toEqual(["A z c.png", "B y b.png", "C x a.png"]);
    expect(keyPath("out/s.png")).toBe("out/s.key.txt");
  });
});
