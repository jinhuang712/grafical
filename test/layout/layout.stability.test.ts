import { createHash } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { layout, layoutFramed } from "../../src/layout/index.ts";
import type { Diagram } from "../../src/objects/diagram.ts";
import type { Edge } from "../../src/objects/edges/edge.ts";
import { nodesIn } from "../../src/objects/places.ts";
import { createStubMeasurer } from "../../src/text/stub.ts";
import { e, labels, layered, n } from "../fixtures/build.ts";
import {
  catalogSync,
  catalogSyncGrouped,
  dense,
  edgeCases,
  layoutFixtures,
  nested,
} from "../fixtures/diagrams.ts";
import { defects, engineOwned, mechanical } from "../geometry/checks.ts";
import { say } from "../say.ts";
import {
  type Applied,
  addEdge,
  addNode,
  lookLayer,
  moveNode,
  numberEdge,
  randomEdges,
  removeEdge,
  removeNode,
  renameNode,
} from "./ops.ts";
import { d10 } from "./stability.ts";

const m = createStubMeasurer();
const hash = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex");

describe("edge cases", () => {
  const base: Diagram = {
    format: 1,
    title: "Edge cases",
    ...layered([
      {
        id: "a",
        nodes: [n("a1", "a1", "service", "m"), n("a2", "a2", "service", "s")],
      },
      {
        id: "b",
        nodes: [
          n("b1", "b1", "service", "m"),
          n("b2", "b2", "service", "m"),
          n("b3", "b3", "store", "l"),
        ],
      },
      { id: "c", nodes: [n("c1", "c1", "queue", "m")] },
    ]),
    labels: labels({ a: "A", b: "B", c: "C" }),
    edges: [],
  };
  const cases: [string, Edge[], Record<string, string>][] = [
    ["a self-loop", [e("b2", "b2", "call")], { "b2-b2": "retry" }],
    [
      "two edges between one pair",
      [e("a1", "b1", "call"), { ...e("a1", "b1", "data"), id: "a1-b1-2" }],
      { "a1-b1": "read", "a1-b1-2": "write" },
    ],
    [
      "edges both ways between one pair",
      [e("a1", "b2", "call"), e("b2", "a1", "async")],
      { "a1-b2": "ask", "b2-a1": "answer" },
    ],
    ["an edge between neighbours", [e("b1", "b2", "call")], {}],
    ["a labelled edge between neighbours", [e("b1", "b2", "call")], { "b1-b2": "notify" }],
    ["an edge within a layer, past a neighbour", [e("b1", "b3", "data")], { "b1-b3": "copy" }],
    [
      "an edge that skips a layer",
      [e("a1", "c1", "async"), e("c1", "a2", "async")],
      { "a1-c1": "publish" },
    ],
    [
      "the left-most gap",
      [e("a1", "c1", "call"), e("a2", "c1", "call"), e("b1", "c1", "call")],
      {},
    ],
    [
      "many ends on one side",
      ["b1", "b2", "b3", "c1", "a2"].map((t, i) => e("a1", t, i % 2 ? "async" : "call")),
      Object.fromEntries(["b1", "b2", "b3", "c1", "a2"].map((t, i) => [`a1-${t}`, `e${i}`])),
    ],
    ["a fan-out bundle", ["b1", "b2", "b3", "c1"].map((t) => e("a2", t, "data")), {}],
  ];
  for (const [name, edges, texts] of cases) {
    it(name, () => {
      const d = { ...base, edges, labels: [...(base.labels ?? []), ...labels(texts)] };
      const scene = layout(d, m);
      expect(scene.edges).toHaveLength(edges.length);
      for (const x of scene.edges) expect(x.points.length).toBeGreaterThanOrEqual(2);
      expect(mechanical(defects(scene))).toEqual([]);
    });
  }

  it('draws a self-loop wide and deep enough to read as a loop (specs/decisions, "Edges meet any side")', () => {
    const loop = layout(edgeCases, m).edges.find((x) => x.from === x.to);
    const [a, b, c, d] = loop?.points ?? [];
    expect(loop?.points).toHaveLength(4);
    expect(Math.abs((c?.x ?? 0) - (b?.x ?? 0))).toBe(48);
    expect((b?.y ?? 0) - (a?.y ?? 0)).toBeGreaterThanOrEqual(28);
    expect(d?.y).toBe(a?.y);
  });

  it("an empty layer that an edge passes through", () => {
    const d: Diagram = {
      ...base,
      layers: [base.layers[0], { id: "empty" }, base.layers[2]].filter((l) => l !== undefined),
      edges: [e("a1", "c1", "call")],
      labels: [...(base.labels ?? []), ...labels({ empty: "Empty", "a1-c1": "through" })],
    };
    expect(mechanical(defects(layout(d, m)))).toEqual([]);
  });

  it("a diagram without layers", () => {
    const scene = layout({ ...base, layers: [], edges: [] }, m);
    expect(scene.nodes).toEqual([]);
    expect(scene.width).toBeGreaterThan(0);
  });

  it("an edge to a node that does not exist is left out", () => {
    const scene = layout({ ...base, edges: [e("a1", "nope", "call")] }, m);
    expect(scene.edges).toEqual([]);
  });
});

describe('stability (specs/decisions, "Layout computed again on every change")', () => {
  let ops = 0;
  let moved = 0;
  let routes = 0;
  const check = (before: Diagram, op: Applied) => {
    const r = d10(
      layoutFramed(before, m),
      layoutFramed(op.diagram, m),
      before,
      op.diagram,
      op.named,
    );
    ops++;
    moved += r.moved.length;
    routes += r.changedRoutes.length;
    return r.violations;
  };
  afterAll(() => {
    say(
      `${ops} single operations: ${(moved / ops).toFixed(1)} unnamed nodes and ${(routes / ops).toFixed(1)} routes moved per operation`,
    );
  });

  for (const [name, d] of [
    ["catalog-sync", catalogSync],
    ["catalog-sync-grouped", catalogSyncGrouped],
    ["nested", nested],
  ] as const) {
    const nodes = d.layers.flatMap((l) => nodesIn(d, l).map((x) => ({ node: x, layer: l.id })));

    it(`${name}: add a node to each layer`, () => {
      const out = d.layers.flatMap((l) =>
        check(d, addNode(d, l.id, n(`new_${l.id}`, "new node", "service", "m"))).map(
          (v) => `${l.id}: ${v}`,
        ),
      );
      expect(out).toEqual([]);
    });

    it(`${name}: remove each node`, () => {
      const out = nodes.flatMap(({ node }) =>
        check(d, removeNode(d, node.id)).map((v) => `${node.id}: ${v}`),
      );
      expect(out).toEqual([]);
    });

    it(`${name}: rename each node, which moves nothing`, () => {
      for (const { node } of nodes) {
        const op = renameNode(d, node.id, `${node.text} v2`);
        const before = layout(d, m);
        const after = layout(op.diagram, m);
        expect(check(d, op)).toEqual([]);
        const strip = (s: typeof before) => ({
          ...s,
          nodes: s.nodes.map((x) => ({ ...x, texts: x.id === node.id ? [] : x.texts })),
        });
        expect(hash(strip(after))).toEqual(hash(strip(before)));
      }
    });

    it(`${name}: remove each edge`, () => {
      const out = d.edges.flatMap((x) => check(d, removeEdge(d, x.id)).map((v) => `${x.id}: ${v}`));
      expect(out).toEqual([]);
    });

    it(`${name}: number each edge`, () => {
      const out = d.edges.flatMap((x, i) =>
        check(d, numberEdge(d, x.id, i + 1)).map((v) => `${x.id}: ${v}`),
      );
      expect(out).toEqual([]);
    });

    // specs/decisions, "Layers unseen, groups as systems": the look draws that layer and moves no node across, nor anything above it.
    it(`${name}: give each layer a look, which draws only that layer`, () => {
      const before = layoutFramed(d, m);
      const across = (f: typeof before) =>
        f.scene.nodes.map((x) => `${x.id} ${Math.round((x.rect.x - f.centre) * 100) / 100}`);
      const out = d.layers.flatMap((l, i) => {
        const op = lookLayer(d, l.id, i % 2 === 0 ? "band" : "box");
        const after = layoutFramed(op.diagram, m);
        const above = new Set(d.layers.slice(0, i).flatMap((x) => nodesIn(d, x).map((y) => y.id)));
        const ys = (f: typeof before) =>
          f.scene.nodes.filter((x) => above.has(x.id)).map((x) => `${x.id} ${x.rect.y}`);
        const bands = (f: typeof before) => (f.scene.bands ?? []).map((b) => b.id).sort();
        const out = check(d, op);
        if (across(after).join() !== across(before).join()) out.push("a box moved across");
        if (ys(after).join() !== ys(before).join()) out.push("a box above it moved");
        if (bands(after).join() !== [...bands(before), l.id].sort().join())
          out.push(`drew ${bands(after).join()}`);
        return out.map((v) => `${l.id}: ${v}`);
      });
      expect(out).toEqual([]);
    });
  }

  it("move a node to another layer", () => {
    const moves: [string, string][] = [
      ["auth", "processing"],
      ["redis", "kafka"],
      ["retry_runner", "stores"],
      ["operators", "entry"],
      ["full_load", "entry"],
      ["i18n", "processing"],
    ];
    const out = moves.flatMap(([id, layer]) =>
      check(catalogSync, moveNode(catalogSync, id, layer)).map((v) => `${id} to ${layer}: ${v}`),
    );
    expect(out).toEqual([]);
  });

  it("add an edge", () => {
    const added: [Edge, string?][] = [
      [e("tickets_pipe", "i18n", "call"), "text"],
      [e("tickets_pipe", "redis", "data")],
      [e("promotions", "http", "call"), "GET"],
      [e("admin", "mongo_catalog", "data"), "correction"],
      [e("relay", "upstream_change", "async")],
    ];
    const out = added.flatMap(([x, label]) =>
      check(catalogSync, addEdge(catalogSync, x, label)).map((v) => `${x.id}: ${v}`),
    );
    expect(out).toEqual([]);
  });

  it("add 40 random edges from a fixed seed, one at a time, without a defect", () => {
    let d = catalogSync;
    const out: string[] = [];
    let changed = 0;
    let nodesMoved = 0;
    for (const { edge: x, label } of randomEdges(catalogSync, 40, 7)) {
      const op = addEdge(d, x, label);
      const r = d10(layoutFramed(d, m), layoutFramed(op.diagram, m), d, op.diagram, op.named);
      out.push(...r.violations.map((v) => `${x.id}: ${v}`));
      out.push(...engineOwned(layout(op.diagram, m)).map((v) => `${x.id}: ${v}`));
      changed += r.changedRoutes.length;
      nodesMoved += r.moved.length;
      d = op.diagram;
    }
    say(
      `40 random additions: ${(changed / 40).toFixed(1)} routes and ${(nodesMoved / 40).toFixed(1)} nodes moved per addition`,
    );
    expect(out).toEqual([]);
  }, 60_000);
});

describe('determinism (DESIGNS.md, "The same file gives the same picture on any machine")', () => {
  for (const [name, d] of layoutFixtures) {
    it(`${name} gives an identical scene`, () => {
      expect(hash(layout(d, m))).toEqual(hash(layout(structuredClone(d), m)));
    });
  }

  it("the order of edges in the file decides nothing visible", () => {
    for (const d of [dense, catalogSyncGrouped]) {
      const reversed = { ...d, edges: [...d.edges].reverse() };
      const byId = (x: Diagram) =>
        layout(x, m)
          .edges.map((y) => [y.id, y] as const)
          .sort((a, b) => (a[0] < b[0] ? -1 : 1));
      expect(hash(byId(reversed))).toEqual(hash(byId(d)));
    }
  });
});
