// The legend's entries by what they explain, the file's lists, and the entries a removal takes with it (specs/decisions, "The legend says only what the agent named").

import { describe, expect, it } from "vitest";
import { answerText, changesOf } from "../../src/cli/answer.ts";
import type { Diagram } from "../../src/objects/index.ts";
import { writeDiagram } from "../../src/objects/io.ts";
import { type Op, parseOp } from "../../src/operations/ops.ts";
import { readDiagram, validateDiagram } from "../../src/pipeline/apply.ts";
import { unknownStyles } from "../../src/theme/themes.ts";
import { fail, ok } from "../fixtures/apply.ts";
import { catalogSyncGrouped as fx } from "../fixtures/diagrams.ts";
import { addresses, reread } from "./legend.shared.ts";

describe('an entry is named by what it explains (specs/decisions, "The legend says only what the agent named")', () => {
  it("takes a type, built in or the diagram's own, and a style, the stylesheet's or the diagram's own", () => {
    const d = ok(fx, [
      { op: "type.set", ids: ["ledger"], base: "store", fill: "#ffeeaa" },
      { op: "style.set", ids: ["broken"], color: "#d1242f" },
      { op: "legend.set", ids: ["type:async"], text: "Message" },
      { op: "legend.set", ids: ["type:ledger"], text: "Ledger" },
      { op: "legend.set", ids: ["type:boundary"], text: "Others" },
      { op: "legend.set", ids: ["style:emphasis"], text: "Hot" },
      { op: "legend.set", ids: ["style:broken"], text: "Broken" },
    ]);
    expect(addresses(d)).toEqual([
      "type:async",
      "type:ledger",
      "type:boundary",
      "style:emphasis",
      "style:broken",
    ]);
  });

  it("refuses an unknown type or style as other references are refused, with the nearest names", () => {
    expect(fail(fx, [{ op: "legend.set", ids: ["type:asink"], text: "x" }])[0]).toMatchObject({
      code: "unknown-type",
      field: "id",
      found: "asink",
    });
    expect(
      fail(fx, [{ op: "legend.set", ids: ["type:asink"], text: "x" }])[0]?.facts?.near,
    ).toContain("async");
    expect(fail(fx, [{ op: "legend.set", ids: ["style:emphasys"], text: "x" }])[0]).toMatchObject({
      code: "unknown-style",
      field: "id",
      found: "emphasys",
    });
    expect(
      fail(fx, [{ op: "legend.set", ids: ["style:emphasys"], text: "x" }])[0]?.facts?.near?.[0],
    ).toBe("emphasis");
    expect(fail(fx, [{ op: "legend.remove", ids: ["type:asink"] }])[0]?.code).toBe("unknown-type");
  });

  it("no longer takes a line's dash as a style", () => {
    for (const line of ["solid", "dashed", "dotted", "plain"]) {
      expect(fail(fx, [{ op: "legend.set", ids: [`style:${line}`], text: "x" }])[0]).toMatchObject({
        code: "unknown-style",
        found: line,
      });
    }
  });

  it("an address is one of the four sorts, and a name follows it", () => {
    const allowed = ["type:<type>", "style:<style>", "weight:<level>", "mark:<text>"];
    for (const id of ["solid", "color:red", "style:", "line:x"]) {
      expect(fail(fx, [{ op: "legend.set", ids: [id], text: "x" }])[0]).toMatchObject({
        code: "bad-value",
        field: "id",
        found: id,
        facts: { allowed },
      });
    }
  });

  it("hide is refused", () => {
    expect(parseOp({ op: "legend.remove", ids: ["type:call"], hide: true }, 0)).toMatchObject([
      { code: "unknown-field", field: "hide" },
    ]);
  });
});

describe("the file holds one list for each sort of name", () => {
  const d = ok(fx, [
    { op: "style.set", ids: ["broken"], color: "#d1242f" },
    { op: "mark.set", ids: ["relay:top-right"], text: "P0" },
    { op: "legend.set", ids: ["mark:P0"], text: "Paged" },
    { op: "legend.set", ids: ["style:broken"], text: "Broken" },
    { op: "legend.set", ids: ["weight:thick"], text: "Main path" },
    { op: "legend.set", ids: ["type:store"], text: "Database" },
    { op: "legend.set", ids: ["type:async"], text: "Async" },
  ]);

  it("in the order types, styles, weights, marks, each in the agent's order", () => {
    const text = writeDiagram(d);
    expect(text).toContain(
      [
        "<legend> {",
        "  types:",
        '    @store "Database"',
        '    @async "Async"',
        "  styles:",
        '    @broken "Broken"',
        "  weights:",
        '    "thick" "Main path"',
        "  marks:",
        '    "P0" "Paged"',
        "}",
      ].join("\n"),
    );
    expect(writeDiagram(reread(d))).toBe(text);
    expect(reread(d).legend).toEqual(d.legend);
  });

  it("is unreadable when an entry names a type or a style that is not there", () => {
    const text = writeDiagram(d);
    const type = readDiagram(text.replace('@store "Database"', '@vault "Database"'));
    expect(type).toMatchObject([{ code: "unknown-type", field: "legend.types", found: "vault" }]);
    const gone = readDiagram(text.replace('@broken "Broken"', '@fixed "Broken"'));
    // A style is checked once the stylesheet is in, as an object's style is.
    expect(Array.isArray(gone)).toBe(false);
    expect(unknownStyles(gone as Diagram)).toMatchObject([
      { code: "unknown-style", field: "legend.styles", found: "fixed" },
    ]);
  });

  it("is unreadable when a line is not an entry, and when an entry is there twice", () => {
    const text = writeDiagram(d);
    expect(readDiagram(text.replace('@store "Database"', "@store Database"))).toMatchObject([
      { code: "bad-line" },
    ]);
    expect(readDiagram(text.replace('"P0" "Paged"', '@P0 "Paged"'))).toMatchObject([
      { code: "bad-line" },
    ]);
    const twice = readDiagram(text.replace('@async "Async"', '@store "Async"'));
    expect(twice).toMatchObject([{ code: "duplicate-id", field: "legend.types", found: "store" }]);
  });

  it("is unreadable with a line that was a line's dash", () => {
    const old = writeDiagram(d).replace("<legend> {", '<legend> {\n  dashed: "event"');
    expect(readDiagram(old)).toMatchObject([{ code: "unknown-field", field: "legend" }]);
  });
});

describe("removing a type or a style removes the entry that names it", () => {
  const d = ok(fx, [
    { op: "type.set", ids: ["ledger"], base: "store" },
    { op: "style.set", ids: ["broken"], color: "#d1242f" },
    { op: "legend.set", ids: ["type:ledger"], text: "Ledger" },
    { op: "legend.set", ids: ["type:async"], text: "Async" },
    { op: "legend.set", ids: ["style:broken"], text: "Broken" },
  ]);

  it("goes with the type, and with the style", () => {
    const noType = ok(d, [{ op: "type.remove", ids: ["ledger"] }]);
    expect(addresses(noType)).toEqual(["type:async", "style:broken"]);
    const noStyle = ok(d, [{ op: "style.remove", ids: ["broken"] }]);
    expect(addresses(noStyle)).toEqual(["type:ledger", "type:async"]);
    const bare = ok(noStyle, [
      { op: "type.remove", ids: ["ledger"] },
      { op: "legend.remove", ids: ["type:async"] },
    ]);
    expect(bare.legend).toBeUndefined();
    expect(validateDiagram(JSON.parse(JSON.stringify(noType)))).not.toBeInstanceOf(Array);
  });

  it("is reported as a consequence of the removal", () => {
    const op: Op = { op: "style.remove", ids: ["broken"] };
    const after = ok(d, [op]);
    const lines = answerText({ outcome: "WRITTEN", changes: changesOf(d, after, op) })
      .split("\n")
      .map((l) => l.trim());
    expect(lines).toContain("REMOVED style=broken");
    expect(lines).toContain("REMOVED legend=style:broken by=style:broken");
    const type: Op = { op: "type.remove", ids: ["ledger"] };
    const text = answerText({
      outcome: "WRITTEN",
      changes: changesOf(d, ok(d, [type]), type),
    });
    expect(text).toContain("REMOVED legend=type:ledger by=type:ledger");
  });
});
