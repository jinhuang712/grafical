// The legend's words (specs/decisions, "The legend says only what the agent named"): naming types, styles, widths and
// marks, through the operation and the file.

import { describe, expect, it } from "vitest";
import { writeDiagram } from "../../src/objects/io.ts";
import { diffDiagrams } from "../../src/operations/diff/index.ts";
import { validateDiagram } from "../../src/pipeline/apply.ts";
import { fail, ok } from "../fixtures/apply.ts";
import { catalogSyncGrouped as fx } from "../fixtures/diagrams.ts";
import { addresses, entries, markEntries, marked, reread, weighted } from "./legend.shared.ts";

describe('the legend names edge widths (specs/decisions, "The legend says only what the agent named")', () => {
  it("widths it does not name have no entry", () => {
    expect(entries(weighted).filter((x) => x.id.startsWith("weight:"))).toEqual([]);
  });

  it("a named width has its own entry, in the order the agent named them", () => {
    const d = ok(weighted, [
      { op: "legend.set", ids: ["weight:heavy"], text: "critical" },
      { op: "legend.set", ids: ["weight:3"], text: "writes" },
    ]);
    expect(entries(d).filter((x) => x.id.startsWith("weight:"))).toEqual([
      { id: "weight:heavy", text: "critical", width: 4 },
      { id: "weight:3", text: "writes", width: 3 },
    ]);
    expect(d.legend?.weights).toEqual([
      { id: "heavy", text: "critical" },
      { id: "3", text: "writes" },
    ]);
  });

  it("a width named but not drawn has no entry until an edge has it", () => {
    const d = ok(fx, [{ op: "legend.set", ids: ["weight:heavy"], text: "critical" }]);
    expect(entries(d).some((x) => x.id.startsWith("weight:"))).toBe(false);
    const drawn = ok(d, [{ op: "edge.set", ids: ["service-mongo"], weight: "heavy" }]);
    expect(entries(drawn).at(-1)).toEqual({ id: "weight:heavy", text: "critical", width: 4 });
  });

  it("without text, a width loses its entry", () => {
    const named = ok(weighted, [{ op: "legend.set", ids: ["weight:thick"], text: "writes" }]);
    const back = ok(named, [{ op: "legend.remove", ids: ["weight:thick"] }]);
    expect(back.legend).toBeUndefined();
    expect(writeDiagram(back)).toBe(writeDiagram(weighted));
  });

  it("the file keeps the order the agent gave, and reads it back", () => {
    const a = ok(weighted, [
      { op: "legend.set", ids: ["weight:thick"], text: "writes" },
      { op: "legend.set", ids: ["weight:3"], text: "copies" },
    ]);
    const b = ok(weighted, [
      { op: "legend.set", ids: ["weight:3"], text: "copies" },
      { op: "legend.set", ids: ["weight:thick"], text: "writes" },
    ]);
    const text = writeDiagram(a);
    expect(text).toContain('  weights:\n    "thick" "writes"\n    "3" "copies"');
    expect(writeDiagram(b)).not.toBe(text);
    expect(writeDiagram(reread(a))).toBe(text);
    expect(addresses(reread(b))).toEqual(["weight:3", "weight:thick"]);
  });

  it("diff gives back the operations that name a width", () => {
    const after = ok(weighted, [{ op: "legend.set", ids: ["weight:3"], text: "copies" }]);
    const ops = diffDiagrams(weighted, after);
    expect(ops).toEqual([{ op: "legend.set", ids: ["weight:3"], text: "copies" }]);
    expect(writeDiagram(ok(weighted, ops))).toBe(writeDiagram(after));
  });

  it("thin, a level the stylesheet lacks, and a width out of range are refused", () => {
    expect(fail(fx, [{ op: "legend.set", ids: ["weight:thin"], text: "x" }])[0]).toMatchObject({
      code: "bad-value",
      field: "id",
      facts: { allowed: ["thick", "heavy"], min: 0.5, max: 8 },
    });
    expect(fail(fx, [{ op: "legend.set", ids: ["weight:huge"], text: "x" }])[0]).toMatchObject({
      code: "unknown-weight",
      found: "huge",
    });
    for (const weight of [12, "Heavy"]) {
      expect(fail(fx, [{ op: "legend.set", ids: [`weight:${weight}`], text: "x" }])).toMatchObject([
        { code: "bad-value", field: "id", facts: { allowed: ["thick", "heavy"], max: 8 } },
      ]);
    }
    const file = {
      ...structuredClone(fx),
      legend: { weights: [{ id: "thin", text: "x" }] },
    };
    expect(validateDiagram(file)).toMatchObject([{ code: "bad-value", field: "legend.weights" }]);
  });
});

describe('the legend names marks (specs/decisions, "The legend says only what the agent named")', () => {
  it("a mark is in the legend only once it is named, and once for each name", () => {
    expect(markEntries(marked)).toEqual([]);
    const d = ok(marked, [
      { op: "legend.set", ids: ["mark:⚠️"], text: "needs an owner" },
      { op: "legend.set", ids: ["mark:P0"], text: "paged 24/7" },
    ]);
    const marks = markEntries(d);
    // The agent's order, not the order the marks are met in.
    expect(marks.map((x) => x.label.runs.map((r) => r.text).join(""))).toEqual([
      "needs an owner",
      "paged 24/7",
    ]);
    // Drawn at the small size, styled as on the node.
    expect(marks.map((x) => (x.sample.kind === "mark" ? x.sample.mark : undefined))).toEqual([
      { text: "⚠️", size: "s" },
      { text: "P0", bg: "#d1242f", size: "s" },
    ]);
    expect(marks.every((x) => x.rect.h === 16)).toBe(true);
  });

  it("the words stay in the file, and without text the mark leaves the legend", () => {
    const d = ok(marked, [{ op: "legend.set", ids: ["mark:⚠️"], text: "needs an owner" }]);
    const text = writeDiagram(d);
    expect(text).toContain("marks:");
    expect(writeDiagram(reread(d))).toBe(text);
    const ops = diffDiagrams(marked, d);
    expect(ops).toEqual([{ op: "legend.set", ids: ["mark:⚠️"], text: "needs an owner" }]);
    const back = ok(d, [{ op: "legend.remove", ids: ["mark:⚠️"] }]);
    expect(writeDiagram(back)).toBe(writeDiagram(marked));
  });

  it("a name longer than any mark is refused", () => {
    expect(fail(fx, [{ op: "legend.set", ids: ["mark:warning"], text: "x" }])[0]).toMatchObject({
      code: "mark-too-long",
      field: "id",
      facts: { max: 6 },
    });
    expect(ok(fx, [{ op: "legend.set", ids: ["mark:marks/lock.svg"], text: "x" }]).legend).toEqual({
      marks: [{ id: "marks/lock.svg", text: "x" }],
    });
  });
});
