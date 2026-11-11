import { createHash } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { check as checker } from "../../src/check/index.ts";
import {
  edgeTrouble,
  layout,
  layoutFramed,
  routeStats,
  validateAlignments,
  validateGroups,
} from "../../src/layout/index.ts";
import type { Diagram } from "../../src/model/objects/diagram.ts";
import type { Edge } from "../../src/model/objects/edge.ts";
import type { DiagramNode } from "../../src/model/objects/node.ts";
import type { Point, Rect, Scene, SceneEdge } from "../../src/scene.ts";
import { createMeasurer } from "../../src/text/index.ts";
import { createStubMeasurer } from "../../src/text/stub.ts";
import type { Measurer } from "../../src/text/types.ts";
import { e, n } from "../fixtures/build.ts";
import { catalogSync } from "../fixtures/catalog-sync.ts";
import { catalogSyncGrouped } from "../fixtures/catalog-sync-grouped.ts";
import { dense } from "../fixtures/dense.ts";
import { edgeCases } from "../fixtures/edge-cases.ts";
import { nested } from "../fixtures/nested.ts";
import { tiny } from "../fixtures/tiny.ts";
import { defects, groupIntruders, mechanical, taste, textCrossings } from "./checks.ts";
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
const fixtures: [string, Diagram][] = [
  ["tiny", tiny],
  ["edge-cases", edgeCases],
  ["catalog-sync-grouped", catalogSyncGrouped],
  ["catalog-sync", catalogSync],
  ["dense", dense],
  ["nested", nested],
];
const crossings = (d: Diagram) => routeStats(layout(d, m).edges.map((x) => x.points)).crossings;
const hash = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex");
/** Every defect the engine owns, from the layout's own checks. */
const engineOwned = (s: Scene) => [
  ...mechanical(defects(s)).filter((x) => !x.startsWith("overflow")),
  ...textCrossings(s).map((x) => `text crossing: ${x}`),
  ...groupIntruders(s).map((x) => `group intruder: ${x}`),
];

describe("no mechanical defects", () => {
  for (const [name, d] of fixtures) {
    it(name, () => {
      const scene = layout(d, m);
      expect(scene.nodes).toHaveLength(d.layers.reduce((s, l) => s + l.nodes.length, 0));
      expect(scene.edges).toHaveLength(d.edges.length);
      expect(engineOwned(scene)).toEqual([]);
      expect(validateAlignments(d)).toEqual([]);
      expect(validateGroups(d)).toEqual([]);
    });
  }

  it("route measures", () => {
    for (const [name, d] of fixtures) {
      const st = routeStats(layout(d, m).edges.map((x) => x.points));
      console.log(`${name}: crossings ${st.crossings}, bends ${st.bends}, length ${st.length} px`);
    }
    // The phase 0 spike: 68 crossings on catalog-sync, libavoid-js 40.
    expect(crossings(catalogSync)).toBeLessThan(40);
  });
});

describe("with the real measurer", () => {
  let real: Measurer;
  beforeAll(async () => {
    real = await createMeasurer();
  });
  for (const [name, d] of fixtures) {
    it(`${name} has no defect at all`, () => {
      const scene = layout(d, real);
      expect(checker(d, scene, real).map((x) => `${x.code} ${x.found}`)).toEqual([]);
      expect([...mechanical(defects(scene)), ...engineOwned(scene)]).toEqual([]);
    });
  }
});

/** Points where edges of one fan-out leave in all four directions: a junction that reads as a crossing. */
function crossLikeJunctions(edges: SceneEdge[]): string[] {
  const out: string[] = [];
  const bundles = new Map<string, SceneEdge[]>();
  for (const x of edges) {
    if (x.label !== undefined) continue;
    const key = `${x.from}:${x.kind}`;
    bundles.set(key, [...(bundles.get(key) ?? []), x]);
  }
  for (const [key, members] of bundles) {
    if (members.length < 2) continue;
    const dirs = new Map<string, Set<string>>();
    const at = (p: Point) => `${p.x},${p.y}`;
    const add = (p: Point, d: string) => dirs.set(at(p), (dirs.get(at(p)) ?? new Set()).add(d));
    const corners = members.flatMap((x) => x.points);
    for (const x of members) {
      for (let i = 1; i < x.points.length; i++) {
        const a = x.points[i - 1] as Point;
        const b = x.points[i] as Point;
        for (const p of corners) {
          const onV = a.x === b.x && p.x === a.x;
          const onH = a.y === b.y && p.y === a.y;
          const lo = onV ? Math.min(a.y, b.y) : Math.min(a.x, b.x);
          const hi = onV ? Math.max(a.y, b.y) : Math.max(a.x, b.x);
          const t = onV ? p.y : p.x;
          if (!(onV || onH) || t < lo || t > hi) continue;
          if (t > lo) add(p, onV ? "up" : "left");
          if (t < hi) add(p, onV ? "down" : "right");
        }
      }
    }
    for (const [p, set] of dirs) if (set.size === 4) out.push(`${key} at ${p}`);
  }
  return out;
}

describe('groups inside groups (specs/decisions, "Every layered diagram type")', () => {
  let scene: Scene;
  beforeAll(async () => {
    scene = layout(nested, await createMeasurer());
  });
  const frame = (id: string) => scene.groups?.find((g) => g.id === id);

  it("draws each inner frame inside its outer one, a padding clear of each side", () => {
    for (const [inner, outer] of [
      ["vpc", "region"],
      ["public", "vpc"],
      ["private", "vpc"],
    ] as const) {
      const a = frame(inner)?.rect as Rect;
      const b = frame(outer)?.rect as Rect;
      expect(a.x - b.x).toBeGreaterThanOrEqual(24);
      expect(b.x + b.w - (a.x + a.w)).toBeGreaterThanOrEqual(24);
      expect(a.y - b.y).toBeGreaterThanOrEqual(40);
      expect(b.y + b.h - (a.y + a.h)).toBeGreaterThanOrEqual(24);
    }
    expect(scene.groups?.map((g) => [g.id, g.depth ?? 1])).toEqual([
      ["region", 1],
      ["vpc", 2],
      ["public", 3],
      ["private", 3],
    ]);
  });

  it("draws no frame for an empty group inside another, and leaves the outer frame as it was", async () => {
    const empty = {
      ...nested,
      groups: [...(nested.groups ?? []), { id: "zone", label: "zone b", in: "region" }],
    };
    const drawn = layout(empty, await createMeasurer());
    expect(drawn.groups?.map((g) => g.id)).toEqual(["region", "vpc", "public", "private"]);
    expect(drawn.groups?.[0]?.rect).toEqual(frame("region")?.rect);
  });

  it("counts an inner group's nodes as the outer one's, and lets no other node in", () => {
    expect(frame("region")?.members).toEqual([
      "lb",
      "servers",
      "api",
      "worker",
      "db",
      "queue",
      "backup",
    ]);
    expect(groupIntruders(scene)).toEqual([]);
    expect(textCrossings(scene)).toEqual([]);
  });
});

describe("edges past a group they do not belong to", () => {
  it("run outside its frame, not in its margin or along its border", async () => {
    const d: Diagram = {
      grafical: 1,
      title: "Past a group",
      layers: [
        { id: "top", label: "Top", nodes: [n("callers", "callers", "actor", "m")] },
        {
          id: "mid",
          label: "Middle",
          nodes: [
            n("a", "relay", "service", "m", { group: "g" }),
            n("b", "worker", "service", "m", { group: "g" }),
          ],
        },
        {
          id: "low",
          label: "Low",
          nodes: [n("store", "store", "store", "m"), n("db", "database", "store", "m")],
        },
      ],
      groups: [{ id: "g", label: "pipeline" }],
      edges: [e("a", "b", "call"), e("b", "store", "data"), e("callers", "db", "call")],
    };
    const scene = layout(d, await createMeasurer());
    const frame = scene.groups?.[0]?.rect as Rect;
    const routePts = scene.edges.find((x) => x.id === "callers-db")?.points ?? [];
    const down = routePts.flatMap((p, i) => {
      const q = routePts[i + 1];
      return q !== undefined &&
        p.x === q.x &&
        Math.min(p.y, q.y) < frame.y + frame.h &&
        Math.max(p.y, q.y) > frame.y
        ? [p.x]
        : [];
    });
    expect(down.length).toBeGreaterThan(0);
    for (const x of down) expect(x < frame.x - 4 || x > frame.x + frame.w + 4).toBe(true);
  });
});

describe("the target look", () => {
  let scene: Scene;
  let m: Measurer;
  beforeAll(async () => {
    m = await createMeasurer();
    scene = layout(catalogSyncGrouped, m);
  });
  const edge = (id: string) => scene.edges.find((x) => x.id === id) as SceneEdge;
  const node = (id: string) => scene.nodes.find((x) => x.id === id)?.rect;

  it("meets the measured rules", () => {
    const t = taste(scene);
    console.log("catalog-sync-grouped:", JSON.stringify(t));
    expect(t.width).toBeLessThanOrEqual(1024);
    expect(t.straight).toBeGreaterThanOrEqual(0.5);
    expect(t.maxBends).toBeLessThanOrEqual(2);
    expect(t.crossings).toBeLessThanOrEqual(Math.floor(scene.edges.length / 10));
    expect(t.corridorViolations).toBe(0);
  });

  it("puts every node on one grid of five columns", () => {
    const centres = new Set(scene.nodes.map((x) => x.rect.x + x.rect.w / 2));
    expect(centres.size).toBe(5);
    // The chain from the upstream topics to the replicas is one straight line.
    for (const id of ["upstream-relay", "relay-line_topics", "line_topics-pipelines"]) {
      expect(edge(id).points).toHaveLength(2);
    }
  });

  it("lets an edge to a node wholly to one side leave from that side, with one bend", () => {
    // retry sits up and to the left of pipelines and geo down and to the left, with
    // nothing between in the layer; one of the two takes the left side.
    const from = node("pipelines") as Rect;
    const mid = { x: from.x, y: from.y + from.h / 2 };
    const out = scene.edges.filter(
      (x) => x.from === "pipelines" && x.points[0]?.x === mid.x && x.points[0]?.y === mid.y,
    );
    expect(out.map((x) => x.id)).toHaveLength(1);
    const [only] = out;
    if (only === undefined) throw new Error("no side exit");
    const to = node(only.to) as Rect;
    const pts = only.points;
    expect(pts).toHaveLength(3);
    expect(pts[1]?.y).toBe(mid.y);
    expect(pts[2]).toEqual({ x: pts[1]?.x, y: to.y > mid.y ? to.y : to.y + to.h });
  });

  it("runs edges between neighbours straight sideways, with their labels", () => {
    for (const id of ["pipelines-mongo", "service-mongo", "retry-line_topics"]) {
      const pts = edge(id).points;
      expect(pts).toHaveLength(2);
      expect(pts[0]?.y).toBe(pts[1]?.y);
    }
    expect(
      edge("pipelines-mongo")
        .label?.runs.map((r) => r.text)
        .join(""),
    ).toBe("persist");
  });

  it('bundles a fan-out of three or more unlabelled edges into one port and trunk (specs/decisions, "Fan-outs of three bundle")', () => {
    const crossings = edgeTrouble(catalogSyncGrouped, m).crossings;
    for (const from of ["pipelines", "service"]) {
      const out = scene.edges.filter(
        (x) => x.from === from && x.label === undefined && x.kind === "call",
      );
      expect(out.length).toBeGreaterThanOrEqual(3);
      expect(new Set(out.map((x) => `${x.points[0]?.x},${x.points[0]?.y}`)).size).toBe(1);
      const ids = new Set(out.map((x) => x.id));
      expect(crossings.filter(([a, b]) => ids.has(a) && ids.has(b))).toEqual([]);
    }
  });

  it('gives each edge a port of its own when two leave a side with room (specs/decisions, "Edges meet any side")', () => {
    const two: Diagram = {
      grafical: 1,
      title: "Two",
      layers: [
        { id: "top", label: "Top", nodes: [n("a", "A service", "service", "m")] },
        { id: "low", label: "Low", nodes: [n("b", "B", "store", "m"), n("c", "C", "store", "m")] },
      ],
      edges: [e("a", "b", "call"), e("a", "c", "call")],
    };
    const out = layout(two, m).edges;
    expect(new Set(out.map((x) => `${x.points[0]?.x},${x.points[0]?.y}`)).size).toBe(2);
  });

  it("merges a crowded side's fan-out into one trunk, with no junction that reads as a crossing", () => {
    const crowded = layout(dense, m);
    const out = crowded.edges.filter(
      (x) => x.from === "goods_pipe" && x.kind === "data" && x.label === undefined,
    );
    expect(out.length).toBeGreaterThan(8);
    expect(new Set(out.map((x) => `${x.points[0]?.x},${x.points[0]?.y}`)).size).toBe(1);
    expect(crossLikeJunctions(crowded.edges)).toEqual([]);
  });

  it("draws each group as one frame around its members, its label clear of edges", () => {
    expect(scene.groups?.map((g) => [g.id, g.members.length])).toEqual([
      ["catalog-sync", 5],
      ["catalog-api", 2],
    ]);
    expect(groupIntruders(scene)).toEqual([]);
    expect(textCrossings(scene)).toEqual([]);
    for (const g of scene.groups ?? []) {
      for (const id of g.members) {
        const r = node(id);
        if (r === undefined) throw new Error(id);
        expect(r.x).toBeGreaterThanOrEqual(g.rect.x + 24);
        expect(r.x + r.w).toBeLessThanOrEqual(g.rect.x + g.rect.w - 24);
      }
    }
  });

  it("has a subtitle, a footnote and a legend of the two edge types it names", () => {
    expect(scene.subtitle?.runs.length).toBeGreaterThan(0);
    expect(scene.note?.runs.length).toBeGreaterThan(0);
    // It names nothing, so it draws no legend (specs/decisions, "The legend says only what the agent named").
    expect(scene.legend).toEqual([]);
    const named = layout(
      {
        ...catalogSyncGrouped,
        legend: {
          types: [
            { id: "call", text: "call or read" },
            { id: "async", text: "message" },
          ],
        },
      },
      m,
    );
    expect(named.legend?.map((x) => x.id)).toEqual(["type:call", "type:async"]);
    const legendRight = Math.max(
      ...(named.legend ?? []).map((x) => x.label.bbox.x + x.label.bbox.w),
    );
    expect(legendRight).toBeLessThanOrEqual(named.width - 32);
  });
});

describe("edge cases", () => {
  const base: Diagram = {
    grafical: 1,
    title: "Edge cases",
    layers: [
      {
        id: "a",
        label: "A",
        nodes: [n("a1", "a1", "service", "m"), n("a2", "a2", "service", "s")],
      },
      {
        id: "b",
        label: "B",
        nodes: [
          n("b1", "b1", "service", "m"),
          n("b2", "b2", "service", "m"),
          n("b3", "b3", "store", "l"),
        ],
      },
      { id: "c", label: "C", nodes: [n("c1", "c1", "queue", "m")] },
    ],
    edges: [],
  };
  const cases: [string, Edge[]][] = [
    ["a self-loop", [e("b2", "b2", "call", "retry")]],
    [
      "two edges between one pair",
      [e("a1", "b1", "call", "read"), { ...e("a1", "b1", "data", "write"), id: "a1-b1-2" }],
    ],
    [
      "edges both ways between one pair",
      [e("a1", "b2", "call", "ask"), e("b2", "a1", "async", "answer")],
    ],
    ["an edge between neighbours", [e("b1", "b2", "call")]],
    ["a labelled edge between neighbours", [e("b1", "b2", "call", "notify")]],
    ["an edge within a layer, past a neighbour", [e("b1", "b3", "data", "copy")]],
    ["an edge that skips a layer", [e("a1", "c1", "async", "publish"), e("c1", "a2", "async")]],
    ["the left-most gap", [e("a1", "c1", "call"), e("a2", "c1", "call"), e("b1", "c1", "call")]],
    [
      "many ends on one side",
      ["b1", "b2", "b3", "c1", "a2"].flatMap((t, i) => [
        e("a1", t, i % 2 ? "async" : "call", `e${i}`),
      ]),
    ],
    ["a fan-out bundle", ["b1", "b2", "b3", "c1"].map((t) => e("a2", t, "data"))],
  ];
  for (const [name, edges] of cases) {
    it(name, () => {
      const d = { ...base, edges };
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
      layers: [base.layers[0], { id: "empty", label: "Empty", nodes: [] }, base.layers[2]].filter(
        (l) => l !== undefined,
      ),
      edges: [e("a1", "c1", "call", "through")],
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
    console.log(
      `${ops} single operations: ${(moved / ops).toFixed(1)} unnamed nodes and ${(routes / ops).toFixed(1)} routes moved per operation`,
    );
  });

  for (const [name, d] of [
    ["catalog-sync", catalogSync],
    ["catalog-sync-grouped", catalogSyncGrouped],
    ["nested", nested],
  ] as const) {
    const nodes = d.layers.flatMap((l) => l.nodes.map((x) => ({ node: x, layer: l.id })));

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
        const op = renameNode(d, node.id, `${node.label} v2`);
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
        const above = new Set(d.layers.slice(0, i).flatMap((x) => x.nodes.map((y) => y.id)));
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
    const added = [
      e("tickets_pipe", "i18n", "call", "text"),
      e("tickets_pipe", "redis", "data"),
      e("promotions", "http", "call", "GET"),
      e("admin", "mongo_catalog", "data", "correction"),
      e("relay", "upstream_change", "async"),
    ];
    const out = added.flatMap((x) =>
      check(catalogSync, addEdge(catalogSync, x)).map((v) => `${x.id}: ${v}`),
    );
    expect(out).toEqual([]);
  });

  it("add 40 random edges from a fixed seed, one at a time, without a defect", () => {
    let d = catalogSync;
    const out: string[] = [];
    let changed = 0;
    let nodesMoved = 0;
    for (const x of randomEdges(catalogSync, 40, 7)) {
      const op = addEdge(d, x);
      const r = d10(layoutFramed(d, m), layoutFramed(op.diagram, m), d, op.diagram, op.named);
      out.push(...r.violations.map((v) => `${x.id}: ${v}`));
      out.push(...engineOwned(layout(op.diagram, m)).map((v) => `${x.id}: ${v}`));
      changed += r.changedRoutes.length;
      nodesMoved += r.moved.length;
      d = op.diagram;
    }
    console.log(
      `40 random additions: ${(changed / 40).toFixed(1)} routes and ${(nodesMoved / 40).toFixed(1)} nodes moved per addition`,
    );
    expect(out).toEqual([]);
  }, 60_000);
});

describe('determinism (DESIGNS.md, "The same file gives the same picture on any machine")', () => {
  for (const [name, d] of fixtures) {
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

describe("alignment", () => {
  /** A node's centre across, relative to the centre line. */
  const centre = (f: ReturnType<typeof layoutFramed>, id: string) => {
    const r = f.scene.nodes.find((x) => x.id === id)?.rect;
    if (r === undefined) throw new Error(`no node ${id}`);
    return r.x + r.w / 2 - f.centre;
  };

  it("an aligned node sits in its target's column, directly under it", () => {
    const f = layoutFramed(tiny, m);
    expect(centre(f, "db")).toBe(centre(f, "api"));
    expect(mechanical(defects(f.scene))).toEqual([]);
  });

  it("two alignments in one layer hold when the order allows both", () => {
    const d: Diagram = {
      ...tiny,
      layers: tiny.layers.map((l) =>
        l.id === "storage"
          ? {
              ...l,
              nodes: [
                n("db", "orders db", "store", "l", { align: "api" }),
                n("queue", "order events", "queue", "s", { align: "worker" }),
              ],
            }
          : l,
      ),
    };
    expect(validateAlignments(d)).toEqual([]);
    const f = layoutFramed(d, m);
    expect(centre(f, "db")).toBe(centre(f, "api"));
    expect(centre(f, "queue")).toBe(centre(f, "worker"));
  });

  it("an alignment against the order of the layers is reported", () => {
    // db comes before queue, but queue's target comes before db's.
    const d: Diagram = {
      ...tiny,
      layers: tiny.layers.map((l) =>
        l.id === "storage"
          ? {
              ...l,
              nodes: [
                n("db", "orders db", "store", "l", { align: "worker" }),
                n("queue", "order events", "queue", "s", { align: "api" }),
              ],
            }
          : l,
      ),
    };
    const problems = validateAlignments(d);
    expect(problems.map((p) => `${p.code} ${p.node}`)).toEqual(["alignment-conflict queue"]);
    // It names the nodes in the way: worker right of api, and db, aligned to worker, left of queue.
    expect(problems[0]?.facts).toEqual({
      node: "queue",
      layer: expect.any(String),
      nodes: ["worker", "db"],
    });
    // The first alignment in layer order holds, and the layout still runs.
    const f = layoutFramed(d, m);
    expect(centre(f, "db")).toBe(centre(f, "worker"));
    expect(mechanical(defects(f.scene))).toEqual([]);
  });

  it("alignments that point at each other hold together", () => {
    const d: Diagram = {
      ...tiny,
      layers: [
        { id: "l1", label: "L1", nodes: [n("p", "p", "service", "m", { align: "q" })] },
        { id: "l2", label: "L2", nodes: [n("q", "q", "service", "m", { align: "p" })] },
      ],
      edges: [],
    };
    expect(validateAlignments(d)).toEqual([]);
  });

  it("reports unknown targets, the same layer and itself", () => {
    const d: Diagram = {
      ...tiny,
      layers: [
        {
          id: "l1",
          label: "L1",
          nodes: [n("s", "s", "service", "m", { align: "s" })],
        },
        {
          id: "l2",
          label: "L2",
          nodes: [n("r", "r", "service", "m", { align: "nope" })],
        },
        {
          id: "l3",
          label: "L3",
          nodes: [n("t", "t", "service", "m", { align: "u" }), n("u", "u", "service", "m")],
        },
      ],
      edges: [],
    };
    expect(
      validateAlignments(d)
        .map((p) => `${p.code} ${p.node}`)
        .sort(),
    ).toEqual(["same-layer t", "self-alignment s", "unknown-node r"]);
  });
});

describe("groups", () => {
  const two = (layerList: DiagramNode[][]): Diagram => ({
    grafical: 1,
    title: "G",
    layers: layerList.map((nodes, i) => ({ id: `l${i}`, label: `L${i}`, nodes })),
    groups: [
      { id: "g", label: "system g" },
      { id: "h", label: "system h" },
    ],
    edges: [],
  });

  it("a node between two members of a group is reported", () => {
    const d = two([
      [
        n("a", "a", "service", "m", { group: "g" }),
        n("x", "x", "service", "m"),
        n("b", "b", "service", "m", { group: "g" }),
      ],
    ]);
    expect(validateGroups(d).map((p) => `${p.code} ${p.group} ${p.node}`)).toEqual([
      "group-split g x",
    ]);
  });

  it("groups that swap sides between layers are reported", () => {
    const d = two([
      [n("a", "a", "service", "m", { group: "g" }), n("b", "b", "service", "m", { group: "h" })],
      [n("c", "c", "service", "m", { group: "h" }), n("d", "d", "service", "m", { group: "g" })],
    ]);
    expect(validateGroups(d).map((p) => `${p.code} ${p.group}`)).toEqual(["group-conflict h"]);
    // The layers h's frame covers, first and last, are named.
    expect(validateGroups(d)[0]?.facts).toMatchObject({ group: "h", top: "l0", bottom: "l1" });
    // The layout still runs, and nodes the group that holds.
    const s = layout(d, m);
    expect(s.groups?.map((g) => g.id)).toEqual(["g"]);
    expect(groupIntruders(s)).toEqual([]);
  });

  it("a node beside a group in one layer stays out of its frame in every layer", () => {
    const d = two([
      [n("a", "a", "service", "m", { group: "g" }), n("x", "x", "service", "m")],
      [
        n("b", "b", "service", "m", { group: "g" }),
        n("c", "c", "service", "m", { group: "g" }),
        n("d", "d", "service", "m", { group: "g" }),
      ],
    ]);
    expect(validateGroups(d)).toEqual([]);
    expect(groupIntruders(layout(d, m))).toEqual([]);
  });
});

// The median on 2026-11-09: 6.7 ms on the development machine, 21 ms on the macOS runner and 32 to 46 ms
// on the Ubuntu runner. On Linux the bound only catches a layout that got many times slower; GOALS.md,
// "T2: Speed" is measured by `pnpm bench speed`.
const LAYOUT_MS = process.platform === "linux" ? 100 : 30;

describe("speed", () => {
  it("lays out 50 nodes and 70 edges in under 30 ms, 100 ms on Linux", () => {
    expect(dense.layers.reduce((s, l) => s + l.nodes.length, 0)).toBe(50);
    expect(dense.edges).toHaveLength(70);
    for (let i = 0; i < 5; i++) layout(dense, m);
    // The best of up to three medians: a suite running in parallel can load the machine for a while, and a layout
    // that got slower stays slow in every round.
    let median = Number.POSITIVE_INFINITY;
    let worst = 0;
    for (let round = 0; round < 3 && median >= LAYOUT_MS; round++) {
      const times: number[] = [];
      for (let i = 0; i < 21; i++) {
        const t0 = performance.now();
        layout(dense, m);
        times.push(performance.now() - t0);
      }
      times.sort((a, b) => a - b);
      if ((times[10] ?? 0) < median) {
        median = times[10] ?? 0;
        worst = times[20] ?? 0;
      }
    }
    const t0 = performance.now();
    layout(catalogSync, m);
    const small = performance.now() - t0;
    console.log(
      `layout: dense median ${median.toFixed(2)} ms, worst ${worst.toFixed(2)} ms; catalog-sync ${small.toFixed(2)} ms`,
    );
    expect(median).toBeLessThan(LAYOUT_MS);
  });
});
