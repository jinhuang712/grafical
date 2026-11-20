// The order of the legend's entries, and that the legend says only what the agent named (specs/decisions, "The legend says only what the agent named").

import { describe, expect, it } from "vitest";
import { drawing, drawingText } from "../../src/check/drawing.ts";
import { layout } from "../../src/layout/index.ts";
import type { Diagram } from "../../src/objects/index.ts";
import { writeDiagram } from "../../src/objects/io.ts";
import { diffDiagrams } from "../../src/operations/diff/index.ts";
import type { Op } from "../../src/operations/ops.ts";
import { validateDiagram } from "../../src/pipeline/apply.ts";
import { fail, ok } from "../fixtures/apply.ts";
import { catalogSyncGrouped as fx } from "../fixtures/diagrams.ts";
import { addresses, entries, m, marked, reread, weighted } from "./legend.shared.ts";

describe('the entries keep the order the agent gives (specs/decisions, "The legend says only what the agent named")', () => {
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
