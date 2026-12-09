// Defects about text and its place: a glyph the fonts lack, the order and owner of defects, text a line crosses, and a node inside a group's frame.

import { describe, expect, it } from "vitest";
import { check } from "../../src/check/index.ts";
import { defectBlock } from "../../src/cli/problems.ts";
import type { Defect } from "../../src/core/errors.ts";
import type { PlacedText, Scene, SceneEdge, SceneGroup } from "../../src/layout/scene/scene.ts";
import { setLabel } from "../../src/objects/labels.ts";
import { nodesIn } from "../../src/objects/places.ts";
import { kindsOf } from "../../src/pipeline/pipeline.ts";
import type { Measurer } from "../../src/text/types.ts";
import { codes, diagramOf, edge, m, node, run, scene, text } from "./check.shared.ts";

describe("missing-glyph", () => {
  const withGlyphs: Measurer = {
    ...m,
    missingGlyphs: (t) => (t.includes("☃") ? ["☃"] : []),
  };
  it("passes when every character can be drawn", () => {
    expect(run(scene([node("a", 40, 40)]), withGlyphs)).toEqual([]);
  });
  it("fails a title, layer, node, sublabel and edge label with a missing glyph", () => {
    const s = scene(
      [node("a", 40, 40), node("b", 40, 200)],
      [
        edge("a-b", "a", "b", [
          [80, 88],
          [80, 200],
        ]),
      ],
    );
    const d = diagramOf(s);
    d.title = "snow ☃";
    const layer = d.layers[0];
    if (!layer) throw new Error("no layer");
    setLabel(d, layer.id, { text: "☃" });
    const a = nodesIn(d, layer)[0];
    if (!a) throw new Error("no node");
    a.text = "☃ a";
    a.sublabel = "☃";
    const e = d.edges[0];
    if (!e) throw new Error("no edge");
    setLabel(d, e.id, { text: "☃" });
    const found = check(d, s, withGlyphs);
    expect(found.map((f) => f.code)).toEqual(Array(5).fill("missing-glyph"));
    expect(found.map((f) => f.elements[0])).toEqual(["a", "a", "a-b", "l", "title"]);
    const kinds = kindsOf(d);
    expect(found.map((f) => defectBlock(f, kinds).next)).toEqual([
      ["node --set", "mark --set"],
      ["node --set", "mark --set"],
      ["edge --set"],
      ["layer --set"],
      ["diagram --set"],
    ]);
  });
  it("fails a subtitle, note and group label with a missing glyph", () => {
    const s = scene([node("a", 40, 40)]);
    const d = diagramOf(s);
    d.subtitle = "☃ subtitle";
    d.caption = "Not shown: ☃";
    d.groups = [{ id: "g" }];
    setLabel(d, "g", { text: "☃ system" });
    const found = check(d, s, withGlyphs);
    expect(found.map((f) => f.elements[0])).toEqual(["caption", "g", "subtitle"]);
    const kinds = kindsOf(d);
    expect(found.map((f) => defectBlock(f, kinds).next)).toEqual([
      ["diagram --set"],
      ["group --set"],
      ["diagram --set"],
    ]);
  });
});

describe("ordering", () => {
  it("sorts by code, then elements, and is stable across runs", () => {
    const s = scene([node("b", 60, 40, "a very long label indeed"), node("a", 40, 40)]);
    const d1 = run(s);
    expect(codes(d1)).toEqual(["overflow", "node-overlap"]);
    expect(run(s)).toEqual(d1);
  });
});

describe("owner", () => {
  it('gives the agent what it can fix, and the engine the rest (DECISIONS.md, "Defects owned by who can fix them")', () => {
    const s = scene([node("b", 60, 40, "a very long label indeed"), node("a", 40, 40)]);
    expect(run(s).map((d) => [d.code, d.owner])).toEqual([
      ["overflow", "agent"],
      ["node-overlap", "engine"],
    ]);
  });
});

describe("text-crossing", () => {
  const nodes = [node("a", 40, 40), node("b", 40, 240)];
  const down = (x = 100): SceneEdge =>
    edge("a-b", "a", "b", [
      [x, 88],
      [x, 240],
    ]);
  const withEdge = (e: SceneEdge, extra: Partial<Scene> = {}): Scene => ({
    ...scene(nodes, [e]),
    ...extra,
  });
  const box = (role: PlacedText["role"], x: number, y: number): PlacedText =>
    text(role, "words here", x, y);

  it("passes an edge that clears every text", () => {
    const s = withEdge(down(), { subtitle: box("subtitle", 200, 20), note: box("note", 200, 360) });
    expect(codes(run(s))).toEqual([]);
  });

  it("allows a graze of up to 2px, and fails a deeper cut", () => {
    const label = box("subtitle", 101, 120); // x 101..160, the edge at x=100 is 1px away
    expect(codes(run(withEdge(down(), { subtitle: label })))).toEqual([]);
    const cut = box("subtitle", 95, 120); // the edge runs 5px into the text, 3px past the tolerance
    const d = run(withEdge(down(), { subtitle: cut }));
    expect(codes(d)).toEqual(["text-crossing"]);
    expect(d[0]?.owner).toBe("engine");
    expect(d[0]?.elements).toEqual(["a-b", "subtitle"]);
  });

  it("fails an edge through a node's text, the note and a legend label", () => {
    const through = (s: Scene): Defect[] => run(s);
    const nodeText = withEdge(
      edge("a-b", "a", "b", [
        [56, 60],
        [56, 240],
      ]),
    );
    // A node's words are part of the node, which is solid: an edge meets its own end only at its port on the border.
    expect(codes(through(nodeText))).toEqual(["edge-through-node"]);
    const groupLabel = withEdge(down(), {
      groups: [
        {
          id: "g",
          rect: { x: 20, y: 100, w: 300, h: 120 },
          label: { ...box("group-label", 90, 120) },
          members: [],
        },
      ],
    });
    // An edge across a group's label is the agent's, title-blocked (test/layout/titles.test.ts).
    expect(codes(through(groupLabel))).not.toContain("text-crossing");
    expect(codes(through(withEdge(down(), { note: box("note", 90, 150) })))).toEqual([
      "text-crossing",
    ]);
    const legend = withEdge(down(), {
      legend: [
        {
          id: "type:call",
          rect: { x: 60, y: 123, w: 20, h: 14 },
          sample: { kind: "edge", stroke: "#6f7681", width: 1.25, head: true },
          label: box("legend", 90, 124),
        },
      ],
    });
    expect(through(legend).map((d) => d.elements.join("|"))).toEqual(["a-b|legend-0"]);
  });

  it("does not count an edge's own label, but does count another edge's", () => {
    const own = down();
    own.label = box("edge-label", 95, 140);
    expect(codes(run(withEdge(own)))).not.toContain("text-crossing");
    const other = edge("c-d", "a", "b", [
      [110, 88],
      [110, 240],
    ]);
    const s = scene(nodes, [own, other]);
    // The label keeps off the edges drawn before it: the fault is the label's.
    expect(codes(run(s))).not.toContain("text-crossing");
    expect(
      run(s)
        .filter((d) => d.code === "label-collision")
        .map((d) => d.elements),
    ).toEqual([["a-b", "c-d"]]);
  });

  // No edge moves for a label no gutter of its path could hold (DECISIONS.md, "A text the engine seats moves no node and no edge").
  it("refuses a label no gutter held as label-blocked, the agent's, naming the edges across it", () => {
    const own = down();
    own.label = box("edge-label", 95, 140);
    own.blocked = ["top/bottom"];
    const other = edge("c-d", "a", "b", [
      [110, 88],
      [110, 240],
    ]);
    const found = run(scene(nodes, [own, other]));
    expect(found.map((d) => [d.code, d.owner, ...d.elements])).toEqual([
      ["label-blocked", "agent", "a-b", "c-d"],
    ]);
    expect(found[0]?.facts).toMatchObject({ is: "edge", gutters: ["top/bottom"] });
  });

  it("fails a group's side across an edge's label, and passes a label inside the frame", () => {
    const labelled = (x: number): Scene => {
      const e = down();
      e.label = box("edge-label", x, 140);
      return withEdge(e, {
        groups: [
          {
            id: "g",
            rect: { x: 20, y: 100, w: 300, h: 120 },
            label: box("group-label", 30, 104),
            members: [],
          },
        ],
      });
    };
    expect(run(labelled(300)).map((d) => [d.code, ...d.elements])).toEqual([
      ["text-crossing", "g", "a-b"],
    ]);
    expect(codes(run(labelled(200)))).toEqual([]);
  });

  it("fails a lane's side across an edge's label, and passes a label inside the lane", () => {
    const labelled = (x: number): Scene => {
      const e = down();
      e.label = box("edge-label", x, 140);
      return withEdge(e, {
        lanes: [
          {
            id: "l",
            run: "columns",
            members: [],
            rect: { x: 20, y: 0, w: 300, h: 400 },
            head: { x: 20, y: 0, w: 300, h: 40 },
            label: box("lane-label", 30, 10),
          },
        ],
      });
    };
    const crossings = (s: Scene) =>
      run(s)
        .filter((d) => d.code === "text-crossing")
        .map((d) => d.elements);
    expect(crossings(labelled(300))).toEqual([["l", "a-b"]]);
    expect(crossings(labelled(200))).toEqual([]);
  });
});

describe("group-intruder", () => {
  const group = (members: string[]): SceneGroup => ({
    id: "sys",
    rect: { x: 20, y: 20, w: 200, h: 120 },
    label: text("group-label", "sys", 36, 28),
    members,
  });
  const withGroup = (members: string[]): Scene => ({
    ...scene([node("a", 40, 60), node("b", 300, 60), node("c", 160, 90, "c", { w: 60, h: 40 })]),
    groups: [group(members)],
  });

  it("passes when every node inside the frame is a member", () => {
    const s = withGroup(["a", "c"]);
    expect(codes(run(s))).toEqual([]);
  });

  it("fails a non-member inside the frame, and names the group and the node", () => {
    const d = run(withGroup(["a"]));
    expect(codes(d)).toContain("group-intruder");
    const hit = d.filter((x) => x.code === "group-intruder");
    expect(hit.map((x) => x.elements)).toEqual([["sys", "c"]]);
    expect(hit[0]?.owner).toBe("engine");
  });

  it("passes a non-member that only touches the frame", () => {
    const s: Scene = {
      ...scene([node("a", 40, 60), node("x", 220, 60)]),
      groups: [group(["a"])],
    };
    expect(codes(run(s))).toEqual([]);
  });
});
