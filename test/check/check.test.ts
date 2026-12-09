import { describe, expect, it } from "vitest";
import { defectBlock } from "../../src/cli/problems.ts";
import type { PlacedText, SceneEdge, SceneNode } from "../../src/layout/scene/scene.ts";
import { codes, edge, node, run, scene, text } from "./check.shared.ts";

describe("a clean scene", () => {
  it("has no defects", () => {
    const s = scene(
      [node("a", 40, 40), node("b", 40, 200), node("c", 240, 200)],
      [
        edge("a-b", "a", "b", [
          [100, 88],
          [100, 200],
        ]),
      ],
    );
    expect(run(s)).toEqual([]);
  });
});

describe("overflow", () => {
  it("passes text inside the padded box", () => {
    expect(codes(run(scene([node("a", 40, 40, "short")])))).toEqual([]);
  });

  it("allows a line box 4px from the top and bottom, but not closer", () => {
    const s = scene([node("a", 40, 40, "short")]);
    const n = s.nodes[0] as SceneNode;
    const label = n.texts[0] as PlacedText;
    n.texts = [{ ...label, bbox: { ...label.bbox, y: 45, h: 38 } }];
    expect(codes(run(s))).toEqual([]);
    n.texts = [{ ...label, bbox: { ...label.bbox, y: 42, h: 13 } }];
    expect(codes(run(s))).toEqual(["overflow"]);
  });

  it("fails text that is too wide, and names the commands that can change it", () => {
    const d = run(scene([node("a", 40, 40, "a very long label indeed")]));
    expect(codes(d)).toEqual(["overflow"]);
    expect(d[0]?.elements).toEqual(["a"]);
    expect(d[0]).toMatchObject({ field: "label" });
    const [over] = d;
    if (over === undefined) throw new Error("no defect");
    expect(defectBlock(over, new Map([["a", "node"]])).next).toEqual(["node --set"]);
  });

  it("fails a label with 3 lines, and a sublabel with 2", () => {
    const s = scene([node("a", 40, 40)]);
    const n = s.nodes[0] as SceneNode;
    n.texts = [
      {
        role: "node-label",
        bbox: { x: 52, y: 48, w: 20, h: 34 },
        runs: [0, 1, 2].map((i) => ({
          text: "x",
          face: "inter-400",
          size: 13,
          x: 52,
          y: 58 + i * 10,
        })),
      },
    ];
    expect(run(s)[0]?.facts).toMatchObject({ lines: 3, max: 2 });
    n.texts = [
      node("a", 40, 40).texts[0] as PlacedText,
      {
        role: "node-sublabel",
        bbox: { x: 52, y: 60, w: 20, h: 20 },
        runs: [0, 1].map((i) => ({
          text: "x",
          face: "inter-400",
          size: 11,
          x: 52,
          y: 66 + i * 10,
        })),
      },
    ];
    const d = run(s);
    expect(codes(d)).toEqual(["overflow"]);
    expect(d[0]?.field).toBe("sublabel");
    expect(d[0]?.facts.lines).toBe(2);
  });
});

describe("node-overlap", () => {
  it("passes nodes that only touch", () => {
    expect(codes(run(scene([node("a", 40, 40), node("b", 160, 40)])))).toEqual([]);
  });
  it("fails intersecting nodes", () => {
    const d = run(scene([node("b", 100, 60), node("a", 40, 40)]));
    expect(codes(d)).toEqual(["node-overlap"]);
    expect(d[0]?.elements).toEqual(["a", "b"]);
  });
});

describe("edge-through-node", () => {
  const nodes = [node("a", 40, 40), node("b", 40, 280), node("mid", 40, 140)];
  it("passes a route beside the node, and one that grazes a port", () => {
    const e = edge("a-b", "a", "b", [
      [40, 88],
      [20, 88],
      [20, 304],
      [40, 304],
    ]);
    expect(codes(run(scene(nodes, [e])))).toEqual([]);
    const graze = edge("a-b", "a", "b", [
      [100, 88],
      [100, 140 + 3],
    ]);
    expect(codes(run(scene(nodes, [graze])))).toEqual([]);
  });
  it("fails a route straight through a third node", () => {
    const e = edge("a-b", "a", "b", [
      [100, 88],
      [100, 280],
    ]);
    const d = run(scene(nodes, [e]));
    expect(codes(d)).toEqual(["edge-through-node"]);
    expect(d[0]?.elements).toEqual(["a-b", "mid"]);
  });
});

describe("label-collision", () => {
  const nodes = [node("a", 40, 40), node("b", 40, 240), node("c", 300, 40), node("d", 300, 240)];
  const e1 = (): SceneEdge =>
    edge("a-b", "a", "b", [
      [100, 88],
      [100, 240],
    ]);
  const e2 = (): SceneEdge =>
    edge("c-d", "c", "d", [
      [360, 88],
      [360, 240],
    ]);
  const label = (x: number, y: number, s = "write"): PlacedText => text("edge-label", s, x, y);

  it("passes a label beside its own edge", () => {
    const a = e1();
    a.label = label(110, 150);
    expect(codes(run(scene(nodes, [a, e2()])))).toEqual([]);
  });
  it("fails a label on a node", () => {
    const a = e1();
    a.label = label(60, 60);
    const d = run(scene(nodes, [a, e2()]));
    expect(codes(d)).toEqual(["label-collision"]);
    expect(d[0]?.elements).toEqual(["a-b", "a"]);
  });
  it('fails a label on a bar, and passes it on a band (DECISIONS.md, "A layer with no node as one bar")', () => {
    const a = e1();
    a.label = label(110, 150);
    const across = { id: "bus", rect: { x: 20, y: 140, w: 420, h: 40 } };
    const d = run({ ...scene(nodes, [a, e2()]), bands: [{ ...across, bar: true }] });
    expect(codes(d)).toEqual(["label-collision"]);
    expect(d[0]).toMatchObject({ elements: ["a-b", "bus"], facts: { is: "bar" } });
    expect(codes(run({ ...scene(nodes, [a, e2()]), bands: [across] }))).toEqual([]);
  });
  it("fails a label on another edge's run", () => {
    const a = e1();
    a.label = label(340, 150);
    const d = run(scene(nodes, [a, e2()]));
    // The label keeps off the edge drawn before it, so the fault is found once, as the label's.
    expect(codes(d)).toEqual(["label-collision"]);
    expect(d[0]?.elements).toEqual(["a-b", "c-d"]);
  });
  it("fails two labels that overlap", () => {
    const a = e1();
    const b = e2();
    a.label = label(180, 150);
    b.label = label(190, 152);
    const d = run(scene(nodes, [a, b]));
    expect(codes(d)).toEqual(["label-collision"]);
    expect(d[0]?.elements).toEqual(["a-b", "c-d"]);
  });
});

describe("edge-overlap", () => {
  const nodes = [node("a", 40, 40), node("b", 40, 240), node("c", 300, 40), node("d", 300, 240)];
  it("passes edges that cross, and edges that share an endpoint trunk", () => {
    const x = edge("a-d", "a", "d", [
      [100, 88],
      [100, 160],
      [360, 160],
      [360, 240],
    ]);
    const y = edge("c-b", "c", "b", [
      [360, 88],
      [360, 120],
      [80, 120],
      [80, 240],
    ]);
    expect(codes(run(scene(nodes, [x, y])))).toEqual([]);
    const t1 = edge("a-b", "a", "b", [
      [100, 88],
      [100, 240],
    ]);
    const t2 = edge("a-d", "a", "d", [
      [100, 88],
      [100, 160],
      [360, 160],
      [360, 240],
    ]);
    expect(codes(run(scene(nodes, [t1, t2])))).toEqual([]);
  });
  it("fails two unrelated edges that run along one line", () => {
    const x = edge("a-b", "a", "b", [
      [100, 88],
      [100, 150],
      [200, 150],
      [200, 240],
    ]);
    const y = edge("c-d", "c", "d", [
      [360, 88],
      [360, 150],
      [150, 150],
      [150, 240],
    ]);
    const d = run(scene(nodes, [x, y]));
    expect(codes(d)).toEqual(["edge-overlap"]);
    expect(d[0]?.facts.shared).toBe(50);
  });
  it("passes a bundle: unlabelled edges of one kind from one node, sharing a trunk", () => {
    const withE = [...nodes, node("e", 172, 240)];
    const toD = edge("a-d", "a", "d", [
      [100, 88],
      [100, 150],
      [360, 150],
      [360, 240],
    ]);
    const toE = edge("a-e", "a", "e", [
      [100, 88],
      [100, 150],
      [260, 150],
      [260, 240],
    ]);
    expect(codes(run(scene(withE, [toD, toE])))).toEqual([]);
    const async = { ...toE, type: "async" as const };
    expect(codes(run(scene(withE, [toD, async])))).toEqual(["edge-overlap"]);
  });
  it("passes a shared stretch shorter than 8px", () => {
    const x = edge("a-b", "a", "b", [
      [100, 88],
      [100, 150],
      [150, 150],
      [150, 240],
    ]);
    const y = edge("c-d", "c", "d", [
      [360, 88],
      [360, 150],
      [143, 150],
      [143, 240],
    ]);
    expect(codes(run(scene(nodes, [x, y])))).toEqual([]);
  });
});
