// The legend's words (specs/decisions, "A legend for widths and marks", "The legend says only what the agent named",
// "The legend may explain a style's colors and a type's shape", "A legend entry is named by the style or the type it
// explains", "A legend's entries keep the order the agent gives them"): naming types, styles, widths and marks,
// through the operation and the file.

import { describe, expect, it } from "vitest";
import { drawing, drawingText } from "../../src/check/drawing.ts";
import { answerText, changesOf } from "../../src/cli/answer.ts";
import type { OpError } from "../../src/errors.ts";
import { layout } from "../../src/layout/index.ts";
import { diffDiagrams } from "../../src/model/diff/index.ts";
import {
  applyOps,
  type Diagram,
  type Op,
  parseOp,
  readDiagram,
  validateDiagram,
  writeDiagram,
} from "../../src/model/index.ts";
import { createStubMeasurer } from "../../src/text/stub.ts";
import { unknownStyles } from "../../src/theme/themes.ts";
import { catalogSyncGrouped as fx } from "../fixtures/catalog-sync-grouped.ts";

const m = createStubMeasurer();

function ok(d: Diagram, ops: Op[]): Diagram {
  const r = applyOps(d, ops);
  if ("errors" in r) throw new Error(JSON.stringify(r.errors));
  return r.diagram;
}
function fail(d: Diagram, ops: Op[]): OpError[] {
  const r = applyOps(d, ops);
  if (!("errors" in r)) throw new Error("expected errors");
  return r.errors;
}
/** The legend's entries as their addresses and words, in the order they sit in the grid. */
function entries(d: Diagram) {
  return (layout(d, m).legend ?? []).map((x) => ({
    id: x.id,
    text: x.label.runs.map((r) => r.text).join(""),
    width: x.sample.kind === "edge" ? x.sample.width : undefined,
  }));
}
/** The addresses of a diagram's legend, list by list in the file's order. */
const addresses = (d: Diagram) =>
  (["types", "styles", "weights", "marks"] as const).flatMap((k) =>
    (d.legend?.[k] ?? []).map((x) => `${k.slice(0, -1)}:${x.id}`),
  );
const reread = (d: Diagram) => {
  const back = readDiagram(writeDiagram(d));
  if (Array.isArray(back)) throw new Error(JSON.stringify(back));
  return back;
};

/** Two thick edges, one heavy and one 3 pixels wide. */
const weighted = ok(fx, [
  { op: "edge.set", ids: ["pipelines-mongo"], weight: "thick" },
  { op: "edge.set", ids: ["service-mongo"], weight: "heavy" },
  { op: "edge.set", ids: ["pipelines-postgres"], weight: "3" },
]);

describe('the legend names edge widths (specs/decisions, "A legend for widths and marks")', () => {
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

/** A warning on two nodes of the work layer, and a red P0 badge on the relay above them. */
const marked = ok(fx, [
  { op: "mark.set", ids: ["pipelines:top-left"], text: "⚠️" },
  { op: "mark.set", ids: ["service:top-left"], text: "⚠️" },
  { op: "mark.set", ids: ["relay:top-right"], text: "P0", bg: "red" },
]);
const markEntries = (d: Diagram) =>
  (layout(d, m).legend ?? []).filter((x) => x.sample.kind === "mark");

describe('the legend names marks (specs/decisions, "A legend for widths and marks")', () => {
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

describe('an entry is named by what it explains (specs/decisions, "A legend entry is named by the style or the type it explains")', () => {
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

describe('the entries keep the order the agent gives (specs/decisions, "A legend\'s entries keep the order the agent gives them")', () => {
  const base = ok(fx, [
    { op: "legend.set", ids: ["type:store"], text: "Database" },
    { op: "legend.set", ids: ["type:async"], text: "Async" },
    { op: "legend.set", ids: ["type:queue"], text: "Topic" },
    { op: "legend.set", ids: ["style:emphasis"], text: "Hot" },
  ]);
  const order = (d: Diagram) => addresses(d);

  it("an entry takes its place when first named, and new words keep it", () => {
    expect(order(base)).toEqual(["type:store", "type:async", "type:queue", "style:emphasis"]);
    const again = ok(base, [{ op: "legend.set", ids: ["type:async"], text: "Messages" }]);
    expect(order(again)).toEqual(order(base));
    expect(again.legend?.types?.[1]).toEqual({ id: "async", text: "Messages" });
  });

  it("legend --move puts entries first, last, before or after another of their kind", () => {
    const at = (op: Partial<OpOf>) => order(ok(base, [{ op: "legend.move", ...op } as Op]));
    expect(at({ ids: ["type:queue"], first: true })).toEqual([
      "type:queue",
      "type:store",
      "type:async",
      "style:emphasis",
    ]);
    expect(at({ ids: ["type:store"], last: true }).slice(0, 3)).toEqual([
      "type:async",
      "type:queue",
      "type:store",
    ]);
    expect(at({ ids: ["type:queue"], before: "type:async" }).slice(0, 3)).toEqual([
      "type:store",
      "type:queue",
      "type:async",
    ]);
    expect(at({ ids: ["type:store"], after: "type:queue" }).slice(0, 3)).toEqual([
      "type:async",
      "type:queue",
      "type:store",
    ]);
    // Several keep the order given.
    expect(at({ ids: ["type:queue", "type:store"], first: true }).slice(0, 3)).toEqual([
      "type:queue",
      "type:store",
      "type:async",
    ]);
  });

  it("legend --move is refused for entries of different sorts, unknown ones and a place that does not hold", () => {
    const move = (op: object) => fail(base, [{ op: "legend.move", ...op } as Op])[0];
    expect(move({ ids: ["type:store", "style:emphasis"], first: true })).toMatchObject({
      code: "bad-value",
      field: "id",
      found: "style:emphasis",
    });
    expect(move({ ids: ["type:store"], after: "style:emphasis" })).toMatchObject({
      code: "bad-value",
      field: "after",
    });
    expect(move({ ids: ["type:call"], first: true })).toMatchObject({
      code: "unknown-legend",
      field: "id",
      found: "type:call",
    });
    expect(move({ ids: ["type:store"], before: "type:call" })).toMatchObject({
      code: "unknown-legend",
      field: "before",
    });
    expect(move({ ids: ["type:store"], before: "type:store" })).toMatchObject({
      code: "bad-reference",
    });
    expect(move({ ids: ["type:store"], first: true, last: true })).toMatchObject({
      code: "conflicting-position",
    });
    expect(move({ ids: ["type:store"] })).toMatchObject({ code: "missing-field" });
    expect(move({ ids: ["color:red"], first: true })).toMatchObject({ code: "bad-value" });
  });

  it("a move that changes nothing leaves the file as it is", () => {
    const same = ok(base, [{ op: "legend.move", ids: ["type:store"], first: true }]);
    expect(writeDiagram(same)).toBe(writeDiagram(base));
  });

  it("diff replays the order: entries in order, and a move where the order differs", () => {
    const after = ok(base, [
      { op: "legend.move", ids: ["type:queue"], first: true },
      { op: "legend.set", ids: ["type:call"], text: "Call" },
      { op: "legend.remove", ids: ["type:store"] },
      { op: "legend.set", ids: ["weight:thick"], text: "Main" },
    ]);
    const ops = diffDiagrams(base, after);
    expect(ops.some((o) => o.op === "legend.move")).toBe(true);
    expect(writeDiagram(ok(base, ops))).toBe(writeDiagram(after));
    // From nothing, the entries are named in order and need no move.
    const fromNothing = diffDiagrams(null, after).filter((o) => o.op.startsWith("legend."));
    expect(fromNothing.map((o) => o.op)).toEqual([
      "legend.set",
      "legend.set",
      "legend.set",
      "legend.set",
      "legend.set",
    ]);
    expect(fromNothing.flatMap((o) => (o as { ids: string[] }).ids)).toEqual(
      addresses(after)
        .filter((a) => a.startsWith("type:"))
        .concat(["style:emphasis", "weight:thick"]),
    );
    // A reorder alone is one move, and a removal before the type it names goes.
    const only = diffDiagrams(
      base,
      ok(base, [{ op: "legend.move", ids: ["type:queue"], first: true }]),
    );
    expect(only).toEqual([{ op: "legend.move", ids: ["type:queue"], first: true }]);
  });

  it("diff removes an entry before the type or the style it names goes", () => {
    const withType = ok(base, [
      { op: "type.set", ids: ["ledger"], base: "store" },
      { op: "legend.set", ids: ["type:ledger"], text: "Ledger" },
    ]);
    const without = ok(withType, [{ op: "type.remove", ids: ["ledger"] }]);
    const ops = diffDiagrams(withType, without);
    expect(ops.map((o) => o.op)).toEqual(["legend.remove", "type.remove"]);
    expect(writeDiagram(ok(withType, ops))).toBe(writeDiagram(without));
  });
});

describe('the legend says only what the agent named (specs/decisions, "The legend says only what the agent named")', () => {
  it("a diagram that names nothing draws no legend", () => {
    expect(layout(fx, m).legend).toEqual([]);
    expect(layout(weighted, m).legend).toEqual([]);
  });

  it("a named edge type has an entry, and without text it goes", () => {
    const d = ok(fx, [{ op: "legend.set", ids: ["type:async"], text: "event" }]);
    expect(entries(d).map((x) => x.id)).toEqual(["type:async"]);
    const text = writeDiagram(d);
    expect(text).toContain('types:\n    @async "event"');
    expect(writeDiagram(reread(d))).toBe(text);
    expect(diffDiagrams(fx, d)).toEqual([{ op: "legend.set", ids: ["type:async"], text: "event" }]);
    const back = ok(d, [{ op: "legend.remove", ids: ["type:async"] }]);
    expect(writeDiagram(back)).toBe(writeDiagram(fx));
  });

  it("show --drawn lists each type, style, width and mark the picture draws, by address", () => {
    const d = ok(marked, [
      { op: "edge.set", ids: ["pipelines-mongo"], weight: "thick" },
      { op: "legend.set", ids: ["weight:thick"], text: "writes" },
      { op: "legend.set", ids: ["mark:P0"], text: "paged at night" },
      { op: "legend.set", ids: ["type:async"], text: "message" },
      { op: "legend.set", ids: ["style:emphasis"], text: "hot" },
      { op: "legend.set", ids: ["type:queue"], text: "topic" },
    ]);
    const dr = drawing(d, layout(d, m));
    const records = dr.legend.map((x) => `${x.id}=${x.text ?? "-"}`);
    expect(records).toEqual([
      "type:async=message",
      "type:call=-",
      "weight:thick=writes",
      "style:emphasis=hot",
      "type:queue=topic",
      "type:actor=-",
      "type:service=-",
      "type:store=-",
      "type:external=-",
      "type:group=-",
      "mark:P0=paged at night",
    ]);
    expect(dr.legend.find((x) => x.id === "weight:thick")?.width).toBe(2.5);
    // The ⚠️ marks are not named, so they are not listed.
    expect(records.some((r) => r.startsWith("mark:⚠️"))).toBe(false);
    const text = drawingText(dr);
    expect(text).toContain("legend id=type:call width=- text=-");
    expect(text).toContain("legend id=weight:thick width=2.5 text=writes");
    expect(text).toContain('legend id=mark:P0 width=- text="paged at night"');
  });

  it("a file's entry holds words", () => {
    const file = { ...structuredClone(fx), legend: { types: [{ id: "call", text: 5 }] } };
    expect(validateDiagram(file)).toEqual([
      expect.objectContaining({
        code: "bad-type",
        field: "legend.types[0].text",
        facts: { type: "string" },
      }),
    ]);
  });
});

type OpOf = { ids: string[]; first: boolean; last: boolean; before: string; after: string };
