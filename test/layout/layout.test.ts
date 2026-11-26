import { beforeAll, describe, expect, it } from "vitest";
import { check as checker } from "../../src/check/index.ts";
import type { Point, Rect } from "../../src/core/geometry.ts";
import { edgeTrouble, layout, routeStats } from "../../src/layout/index.ts";
import type { Scene, SceneEdge } from "../../src/layout/scene.ts";
import { validateAlignments, validateGroups } from "../../src/objects/cells/checks.ts";
import type { Diagram } from "../../src/objects/diagram.ts";
import { withLabel } from "../../src/objects/labels.ts";
import { nodesIn } from "../../src/objects/places.ts";
import { createMeasurer } from "../../src/text/index.ts";
import { createStubMeasurer } from "../../src/text/stub.ts";
import type { Measurer } from "../../src/text/types.ts";
import { e, labels, layered, n } from "../fixtures/build.ts";
import {
  catalogSync,
  catalogSyncGrouped,
  dense,
  layoutFixtures,
  nested,
} from "../fixtures/diagrams.ts";
import {
  defects,
  engineOwned,
  groupIntruders,
  mechanical,
  textCrossings,
} from "../geometry/checks.ts";
import { taste } from "../geometry/taste.ts";
import { say } from "../say.ts";

const m = createStubMeasurer();
const crossings = (d: Diagram) => routeStats(layout(d, m).edges.map((x) => x.points)).crossings;

describe("no mechanical defects", () => {
  for (const [name, d] of layoutFixtures) {
    it(name, () => {
      const scene = layout(d, m);
      expect(scene.nodes).toHaveLength(d.layers.reduce((s, l) => s + nodesIn(d, l).length, 0));
      expect(scene.edges).toHaveLength(d.edges.length);
      expect(engineOwned(scene)).toEqual([]);
      expect(validateAlignments(d)).toEqual([]);
      expect(validateGroups(d)).toEqual([]);
    });
  }

  it("route measures", () => {
    for (const [name, d] of layoutFixtures) {
      const st = routeStats(layout(d, m).edges.map((x) => x.points));
      say(`${name}: crossings ${st.crossings}, bends ${st.bends}, length ${st.length} px`);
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
  for (const [name, d] of layoutFixtures) {
    it(`${name} has no defect at all`, () => {
      const scene = layout(d, real);
      expect(checker(d, scene, real).map((x) => `${x.code} ${x.found}`)).toEqual([]);
      expect([...mechanical(defects(scene)), ...engineOwned(scene)]).toEqual([]);
    });
  }
});

/** The directions the runs of a fan-out take through each of its corners, by corner. */
function directionsAtCorners(members: SceneEdge[]): Map<string, Set<string>> {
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
  return dirs;
}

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
    for (const [p, set] of directionsAtCorners(members)) {
      if (set.size === 4) out.push(`${key} at ${p}`);
    }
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
    const empty = withLabel(
      { ...nested, groups: [...(nested.groups ?? []), { id: "zone", in: "region" }] },
      "zone",
      { text: "zone b" },
    );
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
      ...layered([
        { id: "top", nodes: [n("callers", "callers", "actor", "m")] },
        {
          id: "mid",
          nodes: [
            n("a", "relay", "service", "m", { group: "g" }),
            n("b", "worker", "service", "m", { group: "g" }),
          ],
        },
        {
          id: "low",
          nodes: [n("store", "store", "store", "m"), n("db", "database", "store", "m")],
        },
      ]),
      labels: labels({ top: "Top", mid: "Middle", low: "Low", g: "pipeline" }),
      groups: [{ id: "g" }],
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
    say("catalog-sync-grouped:", JSON.stringify(t));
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
      ...layered([
        { id: "top", nodes: [n("a", "A service", "service", "m")] },
        { id: "low", nodes: [n("b", "B", "store", "m"), n("c", "C", "store", "m")] },
      ]),
      labels: labels({ top: "Top", low: "Low" }),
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
