// What every saved fixture's picture measures, held as one record a fixture in test/fixtures/counts.txt.
// A pinned hash says only that a picture changed. This says what changed: crossings, bends, length, size, the
// composition counts, warnings and defects. The test judges nothing (DECISIONS.md, "A warning states a measured
// condition and judges nothing"): a number that moves fails it either way, and the commit that means the change
// saves the new records with
//   UPDATE_COUNTS=1 pnpm test test/layout/counts.test.ts
// so that its diff shows each number before and after.

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { drawing } from "../../src/check/drawing.ts";
import { check } from "../../src/check/index.ts";
import { warningsOf } from "../../src/check/warnings.ts";
import { record } from "../../src/core/records.ts";
import { layout } from "../../src/layout/index.ts";
import { diskAt } from "../../src/pipeline/disk.ts";
import { isReport, loadDiagram } from "../../src/pipeline/pipeline.ts";
import { createMeasurer } from "../../src/text/index.ts";

const FIXTURES = join(import.meta.dirname, "../fixtures");
const SAVED = join(FIXTURES, "counts.txt");

describe("the counts of every saved fixture", () => {
  it("are the ones saved in test/fixtures/counts.txt", async () => {
    const m = await createMeasurer();
    const now: string[] = [];
    for (const name of readdirSync(FIXTURES)
      .filter((f) => f.endsWith(".grafical"))
      .sort()) {
      const d = loadDiagram(diskAt(FIXTURES), name);
      if (isReport(d)) throw new Error(`${name}: ${d.errors?.[0]?.code ?? "unreadable"}`);
      const scene = layout(d, m);
      const dr = drawing(d, scene);
      const c = dr.counts;
      now.push(
        record(name.replace(/\.grafical$/, ""), {
          crossings: c.crossings,
          bends: c.bends,
          bent: c.bent,
          length: c.length,
          width: c.width,
          height: c.height,
          passing: c.passing,
          across: c.across,
          tight: c.tight,
          crowded: c.crowded,
          warnings: warningsOf(dr, d).length,
          defects: check(d, scene, m).length,
        }),
      );
    }
    const text = `${now.join("\n")}\n`;
    if (process.env.UPDATE_COUNTS === "1") writeFileSync(SAVED, text);
    const saved = readFileSync(SAVED, "utf8").split("\n").filter(Boolean);
    // Each record that moved, as it was saved and as it is now.
    const moved = [
      ...saved.filter((line) => !now.includes(line)).map((line) => `saved  ${line}`),
      ...now.filter((line) => !saved.includes(line)).map((line) => `now    ${line}`),
    ];
    expect(moved, moved.join("\n")).toEqual([]);
  });
});
