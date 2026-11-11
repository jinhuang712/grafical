// Texts (specs/decisions, "A text sits in a cell, at a side of the picture or at its foot", "A text is the picture's own words, and a note is words about
// one object"): words of the picture's own, with an ID of their own, in a cell, at a side or at the foot.

import { describe, expect, it } from "vitest";
import { showDiagram } from "../../src/cli/show.ts";
import type { OpError } from "../../src/errors.ts";
import { diffDiagrams } from "../../src/model/diff/index.ts";
import {
  applyOps,
  type Diagram,
  type Op,
  readDiagram,
  writeDiagram,
} from "../../src/model/index.ts";
import { catalogSyncGrouped as fx } from "../fixtures/catalog-sync-grouped.ts";

function ok(d: Diagram | null, ops: Op[]) {
  const r = applyOps(d, ops);
  if ("errors" in r) throw new Error(JSON.stringify(r.errors));
  return r;
}
function fail(d: Diagram, ops: Op[]): OpError[] {
  const r = applyOps(d, ops);
  if (!("errors" in r)) throw new Error("expected errors");
  return r.errors;
}

/** Three layers of two nodes, one edge each way down. */
const base = ok(null, [
  { op: "diagram.set", title: "Texts" },
  { op: "layer.set", ids: ["top", "mid", "low"] },
  { op: "node.set", ids: ["a"], label: "A", layer: "top" },
  { op: "node.set", ids: ["b"], label: "B", layer: "top", last: true },
  { op: "node.set", ids: ["c"], label: "C", layer: "mid" },
  { op: "node.set", ids: ["d"], label: "D", layer: "low" },
  { op: "edge.set", ids: ["a-c"], from: "a", to: "c" },
  { op: "edge.set", ids: ["c-d"], from: "c", to: "d" },
]).diagram;

const words = "All times are UTC. Retries were off during the outage.";
const utc: Op = { op: "text.set", ids: ["utc"], text: words, layer: "top", after: "a" };
const order = (d: Diagram, layer = "top") => d.layers.find((l) => l.id === layer)?.order;

describe("a text in a cell", () => {
  it("is a member of its layer's order, which lists it with the nodes", () => {
    const r = ok(base, [utc]);
    expect(r.changed).toEqual(["utc"]);
    expect(order(r.diagram)).toEqual(["a", "utc", "b"]);
    expect(r.diagram.layers[0]?.nodes.map((n) => n.id)).toEqual(["a", "b"]);
    expect(r.diagram.texts).toEqual([{ id: "utc", text: words, layer: "top" }]);
    const file = writeDiagram(r.diagram);
    expect(file).toContain(
      "<order> top-order {\n  of: @top\n  axis: across\n  items:\n    @a\n    @utc\n    @b\n}",
    );
    expect(file).toContain(`<text> utc {\n  text: ${JSON.stringify(words)}\n  layer: @top\n}`);
    // A layer with no text keeps no order of its own.
    expect(order(r.diagram, "mid")).toBeUndefined();
  });

  it("takes its place by the four places a node takes", () => {
    const d = ok(base, [
      { op: "text.set", ids: ["t1"], text: "one", layer: "top", first: true },
      { op: "text.set", ids: ["t2"], text: "two", layer: "top", last: true },
      { op: "text.set", ids: ["t3"], text: "three", layer: "top", before: "b" },
      { op: "text.set", ids: ["t4"], text: "four", layer: "top", after: "t1" },
    ]).diagram;
    expect(order(d)).toEqual(["t1", "t4", "a", "t3", "b", "t2"]);
  });

  it("needs a place among the members of a layer that has some", () => {
    expect(fail(base, [{ op: "text.set", ids: ["t"], text: "x", layer: "top" }])[0]).toMatchObject({
      code: "missing-field",
      field: "place",
      facts: { layer: "top", nodes: ["a", "b"] },
    });
    // An empty layer needs none.
    expect(
      order(
        ok(base, [
          { op: "layer.set", ids: ["empty"] },
          { op: "text.set", ids: ["t"], text: "x", layer: "empty" },
        ]).diagram,
        "empty",
      ),
    ).toEqual(["t"]);
  });

  it("is moved within its layer and between layers", () => {
    const d = ok(base, [utc]).diagram;
    expect(
      order(ok(d, [{ op: "text.move", ids: ["utc"], layer: "top", last: true }]).diagram),
    ).toEqual(["a", "b", "utc"]);
    const to = ok(d, [{ op: "text.move", ids: ["utc"], layer: "mid", first: true }]).diagram;
    expect(order(to)).toBeUndefined();
    expect(order(to, "mid")).toEqual(["utc", "c"]);
    expect(to.texts?.[0]).toEqual({ id: "utc", text: words, layer: "mid" });
  });

  it("is a place a node takes beside it: a node moves before or after a text as it does a node", () => {
    const d = ok(base, [utc]).diagram;
    const before = ok(d, [{ op: "node.move", ids: ["c"], layer: "top", before: "utc" }]).diagram;
    expect(order(before)).toEqual(["a", "c", "utc", "b"]);
    expect(before.layers[0]?.nodes.map((n) => n.id)).toEqual(["a", "c", "b"]);
    const after = ok(d, [{ op: "node.move", ids: ["b"], after: "utc" }]).diagram;
    expect(order(after)).toEqual(["a", "utc", "b"]);
    const set = ok(d, [
      { op: "node.set", ids: ["e"], label: "E", layer: "top", after: "utc" },
    ]).diagram;
    expect(order(set)).toEqual(["a", "utc", "e", "b"]);
    expect(set.layers[0]?.nodes.map((n) => n.id)).toEqual(["a", "e", "b"]);
    // A node moved within its layer keeps its slot among the members unless it is placed.
    const swap = ok(d, [{ op: "node.move", ids: ["a"], after: "b" }]).diagram;
    expect(order(swap)).toEqual(["utc", "b", "a"]);
  });

  it("is kept in its slot when its neighbours go", () => {
    const d = ok(base, [utc]).diagram;
    const gone = ok(d, [{ op: "node.remove", ids: ["a"] }]).diagram;
    expect(order(gone)).toEqual(["utc", "b"]);
    const left = ok(d, [{ op: "node.move", ids: ["a", "b"], layer: "low", last: true }]).diagram;
    expect(order(left)).toEqual(["utc"]);
  });

  it("holds a layer: a layer with a text is not empty", () => {
    const d = ok(base, [
      { op: "layer.set", ids: ["empty"] },
      { op: "text.set", ids: ["t"], text: "x", layer: "empty" },
    ]).diagram;
    expect(fail(d, [{ op: "layer.remove", ids: ["empty"] }])[0]).toMatchObject({
      code: "layer-not-empty",
      facts: { count: 1, texts: ["t"] },
    });
    const free = ok(d, [
      { op: "text.remove", ids: ["t"] },
      { op: "layer.remove", ids: ["empty"] },
    ]).diagram;
    expect(free.layers.map((l) => l.id)).toEqual(["top", "mid", "low"]);
  });

  it("is refused in a layer drawn as a bar, which has no node and holds no text", () => {
    const bar = ok(base, [{ op: "layer.set", ids: ["bar"], look: "box" }]).diagram;
    expect(fail(bar, [{ op: "text.set", ids: ["t"], text: "x", layer: "bar" }])[0]).toMatchObject({
      code: "text-in-bar",
      facts: { layer: "bar", text: "t" },
    });
    // A layer that holds a text is no bar: a look or an edge to it is refused instead.
    const held = ok(base, [
      { op: "layer.set", ids: ["room"] },
      { op: "text.set", ids: ["t"], text: "x", layer: "room" },
    ]).diagram;
    expect(fail(held, [{ op: "layer.set", ids: ["room"], look: "band" }])[0]).toMatchObject({
      code: "text-in-bar",
    });
    expect(fail(held, [{ op: "edge.set", ids: ["e"], from: "a", to: "room" }])[0]).toMatchObject({
      code: "text-in-bar",
    });
  });

  it("goes with the part of a layer that is split off", () => {
    const d = ok(base, [
      { op: "text.set", ids: ["t"], text: "x", layer: "top", after: "a" },
      { op: "text.set", ids: ["u"], text: "y", layer: "top", last: true },
    ]).diagram;
    const split = ok(d, [{ op: "layer.split", id: "top", into: "rest", from: "b" }]).diagram;
    expect(order(split)).toEqual(["a", "t"]);
    expect(order(split, "rest")).toEqual(["b", "u"]);
    expect(split.texts?.map((t) => [t.id, t.layer])).toEqual([
      ["t", "top"],
      ["u", "rest"],
    ]);
  });
});

describe("a text at a side or at the foot", () => {
  it("takes a side and a fraction along it", () => {
    const d = ok(base, [
      { op: "text.set", ids: ["s"], text: "x", side: "bottom", at: "1" },
    ]).diagram;
    expect(d.texts).toEqual([{ id: "s", text: "x", side: "bottom", at: 1 }]);
    expect(writeDiagram(d)).toContain('<text> s {\n  text: "x"\n  side: bottom\n  at: 1\n}');
    // A side alone is at 0, and a fraction alone moves a text along its side.
    const left = ok(base, [{ op: "text.set", ids: ["s"], text: "x", side: "left" }]).diagram;
    expect(left.texts?.[0]).toMatchObject({ side: "left", at: 0 });
    expect(ok(d, [{ op: "text.move", ids: ["s"], at: "0.5" }]).diagram.texts?.[0]).toMatchObject({
      side: "bottom",
      at: 0.5,
    });
    expect(
      fail(base, [{ op: "text.set", ids: ["s"], text: "x", side: "top", at: "2" }])[0],
    ).toMatchObject({ code: "bad-value" });
  });

  it("is a line at the foot, the texts in the order they were made", () => {
    const d = ok(base, [
      { op: "text.set", ids: ["f1"], text: "one", foot: "on" },
      { op: "text.set", ids: ["f2"], text: "two", foot: "on" },
    ]).diagram;
    expect(d.texts).toEqual([
      { id: "f1", text: "one", foot: true },
      { id: "f2", text: "two", foot: true },
    ]);
    expect(writeDiagram(d)).toContain('<text> f1 {\n  text: "one"\n  foot: true\n}\n\n<text> f2 {');
    expect(fail(base, [{ op: "text.set", ids: ["f"], text: "x", foot: "off" }])[0]).toMatchObject({
      code: "bad-value",
      field: "foot",
    });
  });

  it("moves between the three places", () => {
    let d = ok(base, [utc]).diagram;
    d = ok(d, [{ op: "text.move", ids: ["utc"], side: "top", at: "0.25" }]).diagram;
    expect(order(d)).toBeUndefined();
    expect(d.texts).toEqual([{ id: "utc", text: words, side: "top", at: 0.25 }]);
    d = ok(d, [{ op: "text.move", ids: ["utc"], foot: "on" }]).diagram;
    expect(d.texts).toEqual([{ id: "utc", text: words, foot: true }]);
    d = ok(d, [{ op: "text.move", ids: ["utc"], layer: "low", first: true }]).diagram;
    expect(d.texts).toEqual([{ id: "utc", text: words, layer: "low" }]);
    expect(order(d, "low")).toEqual(["utc", "d"]);
  });
});

describe("a text's place", () => {
  it("is one: two places at once are refused", () => {
    expect(
      fail(base, [
        { op: "text.set", ids: ["t"], text: "x", layer: "top", first: true, side: "top" },
      ])[0],
    ).toMatchObject({
      code: "conflicting-position",
      field: "layer,side",
      facts: { max: 1 },
    });
    expect(
      fail(base, [{ op: "text.set", ids: ["t"], text: "x", foot: "on", side: "top" }])[0],
    ).toMatchObject({
      code: "conflicting-position",
      field: "side,foot",
    });
    const d = ok(base, [utc]).diagram;
    expect(
      fail(d, [{ op: "text.move", ids: ["utc"], foot: "on", layer: "low", first: true }])[0],
    ).toMatchObject({
      code: "conflicting-position",
    });
  });

  it("is required for a new text, as are its words", () => {
    expect(fail(base, [{ op: "text.set", ids: ["t"], text: "x" }])[0]).toMatchObject({
      code: "missing-field",
      field: "place",
      facts: { allowed: ["layer", "side", "foot"] },
    });
    expect(fail(base, [{ op: "text.set", ids: ["t"], foot: "on" }])[0]).toMatchObject({
      code: "missing-field",
      field: "text",
    });
  });

  it("on set must already hold for a text that exists, and run twice changes nothing", () => {
    const d = ok(base, [utc]).diagram;
    expect(writeDiagram(ok(d, [utc]).diagram)).toBe(writeDiagram(d));
    expect(fail(d, [{ op: "text.set", ids: ["utc"], foot: "on" }])[0]).toMatchObject({
      code: "placed-elsewhere",
      facts: { text: "utc" },
    });
    // Words and looks change without a place.
    const again = ok(d, [{ op: "text.set", ids: ["utc"], text: "Changed." }]).diagram;
    expect(again.texts?.[0]?.text).toBe("Changed.");
    expect(order(again)).toEqual(["a", "utc", "b"]);
  });

  it("refuses a layer or a reference that is not there", () => {
    expect(
      fail(base, [{ op: "text.set", ids: ["t"], text: "x", layer: "nope", first: true }])[0],
    ).toMatchObject({ code: "unknown-layer" });
    expect(
      fail(base, [{ op: "text.set", ids: ["t"], text: "x", layer: "top", after: "c" }])[0],
    ).toMatchObject({ code: "not-in-layer" });
    expect(fail(base, [{ op: "text.move", ids: ["nope"], foot: "on" }])[0]).toMatchObject({
      code: "unknown-text",
    });
    expect(fail(base, [{ op: "text.remove", ids: ["nope"] }])[0]).toMatchObject({
      code: "unknown-text",
    });
  });
});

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
