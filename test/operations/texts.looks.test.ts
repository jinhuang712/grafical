// A text's id and looks, and a text in the file, in show and in the diff (specs/decisions, "A text is the picture's own words, and a note is words about one object").

import { describe, expect, it } from "vitest";
import { showDiagram } from "../../src/cli/show.ts";
import type { Diagram } from "../../src/objects/index.ts";
import { writeDiagram } from "../../src/objects/io.ts";
import { diffDiagrams } from "../../src/operations/diff/index.ts";
import type { Op } from "../../src/operations/ops.ts";
import { applyOps, readDiagram } from "../../src/pipeline/apply.ts";
import { fail, applied as ok } from "../fixtures/apply.ts";
import { catalogSyncGrouped as fx } from "../fixtures/diagrams.ts";
import { base, order, utc, words } from "./texts.shared.ts";

describe("a text's id and its looks", () => {
  it("shares the id space with the other objects", () => {
    const d = ok(base, [utc]).diagram;
    expect(
      fail(d, [{ op: "node.set", ids: ["utc"], label: "x", layer: "top", last: true }])[0],
    ).toMatchObject({
      code: "duplicate-id",
      facts: { is: "text", free: "utc-2" },
    });
    expect(fail(d, [{ op: "text.set", ids: ["a"], text: "x", foot: "on" }])[0]).toMatchObject({
      code: "duplicate-id",
      facts: { is: "node" },
    });
    expect(fail(d, [{ op: "layer.set", ids: ["utc"] }])[0]).toMatchObject({
      code: "duplicate-id",
      facts: { is: "text" },
    });
  });

  it("is no node: no edge ends at it, and it is no member of a group", () => {
    const d = ok(base, [utc]).diagram;
    expect(fail(d, [{ op: "edge.set", ids: ["x"], from: "utc", to: "c" }])[0]).toMatchObject({
      code: "unknown-node",
      field: "from",
      found: "utc",
    });
    expect(fail(d, [{ op: "edge.set", ids: ["x"], from: "c", to: "utc" }])[0]).toMatchObject({
      code: "unknown-node",
      field: "to",
    });
    // A group names its members among nodes, and a text is none: `node --set` reads its id as a new node's.
    expect(
      fail(d, [
        { op: "group.set", ids: ["g"], label: "G" },
        { op: "node.set", ids: ["utc"], group: "g" },
      ])[0],
    ).toMatchObject({ code: "missing-field", field: "label" });
  });

  it("takes a fill, a border, a border width and a color, and gives them back with -", () => {
    const d = ok(base, [
      { ...utc, fill: "#fbf6e6", border: "#d6c58f", borderWidth: "2", color: "#333333" },
    ]).diagram;
    expect(d.texts?.[0]).toMatchObject({
      fill: "#fbf6e6",
      border: "#d6c58f",
      borderWidth: 2,
      color: "#333333",
    });
    const file = writeDiagram(d);
    expect(file).toContain(
      "  fill: #fbf6e6\n  border: #d6c58f\n  border-width: 2\n  color: #333333",
    );
    const reset = ok(d, [
      { op: "text.set", ids: ["utc"], fill: "-", border: "-", borderWidth: "-", color: "-" },
    ]).diagram;
    expect(reset.texts?.[0]).toEqual({ id: "utc", text: words, layer: "top" });
    expect(fail(d, [{ op: "text.set", ids: ["utc"], fill: "red" }])[0]).toMatchObject({
      code: "invalid",
      field: "fill",
    });
  });

  it("is removed: the order forgets it, and the file has no block left", () => {
    const d = ok(base, [utc]).diagram;
    const gone = ok(d, [{ op: "text.remove", ids: ["utc"] }]).diagram;
    expect(gone.texts).toBeUndefined();
    expect(order(gone)).toBeUndefined();
    expect(writeDiagram(gone)).toBe(writeDiagram(base));
  });
});

describe("a text in the file and in show", () => {
  const all = ok(base, [
    utc,
    {
      op: "text.set",
      ids: ["side"],
      text: "Side words",
      side: "right",
      at: "0.5",
      fill: "#fbf6e6",
    },
    { op: "text.set", ids: ["foot"], text: "Foot words", foot: "on" },
  ]).diagram;

  it("round trips, texts after notes and before the legend", () => {
    const text = writeDiagram(all);
    expect(writeDiagram(readDiagram(text) as Diagram)).toBe(text);
    expect(order(readDiagram(text) as Diagram)).toEqual(["a", "utc", "b"]);
    const withNote = ok(all, [
      { op: "note.set", ids: ["a"], text: "about a" },
      { op: "legend.set", ids: ["type:call"], text: "Calls" },
    ]).diagram;
    const file = writeDiagram(withNote);
    expect(file.indexOf("<note> ")).toBeLessThan(file.indexOf("<text> utc"));
    expect(file.indexOf("<text> foot")).toBeLessThan(file.indexOf("<legend> "));
  });

  it("is read only whole: a text with two places, none, or a member the order lacks is refused", () => {
    const text = writeDiagram(all);
    expect(
      readDiagram(text.replace("  foot: true\n", "  foot: true\n  side: top\n  at: 0\n")),
    ).toMatchObject([{ code: "conflicting-position" }]);
    expect(readDiagram(text.replace("  foot: true\n", ""))).toMatchObject([
      { code: "missing-field" },
    ]);
    expect(readDiagram(text.replace("    @utc\n", ""))).toMatchObject([{ code: "bad-line" }]);
    expect(
      readDiagram(text.replace("layer: @top\n}\n\n<text> side", "layer: @nope\n}\n\n<text> side")),
    ).toMatchObject([{ code: "bad-line" }]);
  });

  it("is shown in its layer's line, and by its own line at a side or at the foot", () => {
    const shown = showDiagram(all);
    expect(shown).toContain(
      `layer top: a "A" service | text utc ${JSON.stringify(words)} | b "B" service`,
    );
    expect(shown).toContain('text side "Side words" side=right at=0.5 fill=#fbf6e6');
    expect(shown).toContain('text foot "Foot words" foot=on');
  });
});

describe("a text and the diff", () => {
  /** What the commands that turn a into b give, file for file. */
  function replays(a: Diagram | null, b: Diagram): Op[] {
    const ops = diffDiagrams(a, b);
    const r = applyOps(a, ops);
    if ("errors" in r)
      throw new Error(`${JSON.stringify(r.errors.slice(0, 2))} in ${JSON.stringify(ops)}`);
    expect(writeDiagram(r.diagram)).toBe(writeDiagram(b));
    return ops;
  }

  it("says a text as the command that makes it, and replays it from nothing", () => {
    const all = ok(base, [
      utc,
      { op: "text.set", ids: ["side"], text: "Side words", side: "right", at: "0.5" },
      { op: "text.set", ids: ["foot"], text: "Foot words", foot: "on", fill: "#fbf6e6" },
    ]).diagram;
    replays(null, all);
    const ops = replays(base, all);
    expect(ops.filter((o) => o.op.startsWith("text."))).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ op: "text.set", ids: ["side"], side: "right", at: "0.5" }),
      ]),
    );
  });

  it("replays a text that is changed, moved, removed and made again", () => {
    const start = ok(base, [
      utc,
      { op: "text.set", ids: ["t2"], text: "two", layer: "mid", first: true },
      { op: "text.set", ids: ["s"], text: "side", side: "left", at: "0" },
      { op: "text.set", ids: ["f"], text: "foot", foot: "on" },
    ]).diagram;
    const steps: Op[][] = [
      [{ op: "text.set", ids: ["utc"], text: "Different words." }],
      [{ op: "text.move", ids: ["utc"], layer: "top", last: true }],
      [{ op: "text.move", ids: ["utc"], layer: "low", first: true }],
      [{ op: "text.move", ids: ["utc"], side: "bottom", at: "1" }],
      [{ op: "text.move", ids: ["s"], layer: "top", after: "a" }],
      [{ op: "text.move", ids: ["f"], layer: "mid", last: true }],
      [{ op: "text.remove", ids: ["utc"] }],
      [
        { op: "text.remove", ids: ["t2", "s"] },
        { op: "text.set", ids: ["n"], text: "new", foot: "on" },
      ],
      [{ op: "node.move", ids: ["a"], after: "b" }],
      [{ op: "node.set", ids: ["e"], label: "E", layer: "top", after: "utc" }],
      [{ op: "node.remove", ids: ["a"] }],
      [
        { op: "layer.set", ids: ["new"], before: "top" },
        { op: "node.move", ids: ["a", "b"], layer: "new", first: true },
      ],
      [{ op: "text.set", ids: ["utc"], fill: "#fbf6e6" }],
    ];
    for (const ops of steps) replays(start, ok(start, ops).diagram);
    // A text that stays while its layer goes waits at the foot.
    const roomy = ok(start, [
      { op: "layer.set", ids: ["empty"], last: true },
      { op: "text.set", ids: ["e1"], text: "kept", layer: "empty" },
    ]).diagram;
    replays(
      roomy,
      ok(roomy, [
        { op: "text.move", ids: ["e1"], side: "top", at: "0.5" },
        { op: "layer.remove", ids: ["empty"] },
      ]).diagram,
    );
  });

  it("replays between two diagrams of one fixture with texts added", () => {
    const withTexts = ok(fx, [
      { op: "text.set", ids: ["tz"], text: "All times are UTC.", foot: "on" },
      {
        op: "text.set",
        ids: ["tr"],
        text: "Retries are off.",
        layer: fx.layers[0]?.id ?? "",
        first: true,
      },
    ]).diagram;
    replays(fx, withTexts);
    replays(withTexts, fx);
  });
});
