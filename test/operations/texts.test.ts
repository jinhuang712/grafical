// Texts (specs/decisions, "A text is the picture's own words, and a note is words about one object"): words of the
// picture's own, with an ID of their own, in a cell, at a side or at the foot.

import { describe, expect, it } from "vitest";
import { writeDiagram } from "../../src/objects/io.ts";
import { fail, applied as ok } from "../fixtures/apply.ts";
import { row } from "../fixtures/build.ts";
import { base, order, utc, words } from "./texts.shared.ts";

describe("a text in a cell", () => {
  it("is a member of its layer's order, which lists it with the nodes", () => {
    const r = ok(base, [utc]);
    expect(r.changed).toEqual(["utc"]);
    expect(order(r.diagram)).toEqual(["a", "utc", "b"]);
    expect(row(r.diagram, 0).map((n) => n.id)).toEqual(["a", "b"]);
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
    expect(row(before, 0).map((n) => n.id)).toEqual(["a", "c", "b"]);
    const after = ok(d, [{ op: "node.move", ids: ["b"], after: "utc" }]).diagram;
    expect(order(after)).toEqual(["a", "utc", "b"]);
    const set = ok(d, [
      { op: "node.set", ids: ["e"], label: "E", layer: "top", after: "utc" },
    ]).diagram;
    expect(order(set)).toEqual(["a", "utc", "e", "b"]);
    expect(row(set, 0).map((n) => n.id)).toEqual(["a", "e", "b"]);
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
