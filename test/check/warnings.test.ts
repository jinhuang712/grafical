// The measured conditions of a drawing, as warnings (specs/decisions, "An answer says what happened, and a write reports only what it changed"): each is a place that one
// of the counts counts, or a node with no edges, or a pair of edges that cross, and names what it is about.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { drawing, warningsOf } from "../../src/check/drawing.ts";
import { WARNING_CODES, type Warning, type WarningCode } from "../../src/errors.ts";
import { layout } from "../../src/layout/index.ts";
import { type Diagram, readDiagram } from "../../src/model/index.ts";
import { createMeasurer } from "../../src/text/index.ts";
import type { Measurer } from "../../src/text/types.ts";
import { e, n } from "../fixtures/build.ts";
import { catalogSync } from "../fixtures/catalog-sync.ts";
import { dense } from "../fixtures/dense.ts";
import { generate } from "../fuzz/gen.ts";

vi.setConfig({ testTimeout: 60_000 });

let m: Measurer;
beforeAll(async () => {
  m = await createMeasurer();
});

function fixture(name: string): Diagram {
  const d = readDiagram(
    readFileSync(join(import.meta.dirname, `../fixtures/${name}.grafical`), "utf8"),
  );
  if (Array.isArray(d)) throw new Error(name);
  return d;
}

/** Two nodes joined by an edge, and one node with none. */
const alone: Diagram = {
  grafical: 1,
  title: "Alone",
  layers: [
    { id: "top", label: "Top", nodes: [n("a", "A", "service", "m")] },
    { id: "low", label: "Low", nodes: [n("b", "B", "service", "m"), n("c", "C", "store", "m")] },
  ],
  edges: [e("a", "b", "call")],
};

/**
 * A group of three nodes, each with an edge to the hub, inside a group with one more node that has none; a second group
 * whose two nodes each get an edge from the hub, one of them labelled; and a third whose nodes each send the hub an
 * event and a call.
 */
const members = readDiagram(`<diagram> {
  format: 1
  title: "members"
}

<layer> top {
}

<layer> mid {
}

<layer> low {
}

<group> outer {
}

<group> ctx {
  in: @outer
}

<group> tools {
}

<group> ev {
}

<order> layers {
  of: @diagram
  axis: down
  items:
    @top
    @mid
    @low
}

<order> top-order {
  of: @top
  axis: across
  items:
    @a
    @b
    @c
    @z
}

<order> mid-order {
  of: @mid
  axis: across
  items:
    @hub
}

<order> low-order {
  of: @low
  axis: across
  items:
    @p
    @q
    @r
    @s
}

<node> a {
  type: @service
  text: "A"
  layer: @top
  group: @ctx
}

<node> b {
  type: @service
  text: "B"
  layer: @top
  group: @ctx
}

<node> c {
  type: @service
  text: "C"
  layer: @top
  group: @ctx
}

<node> z {
  type: @service
  text: "Z"
  layer: @top
  group: @outer
}

<node> hub {
  type: @service
  text: "Hub"
  layer: @mid
}

<node> p {
  type: @service
  text: "P"
  layer: @low
  group: @tools
}

<node> q {
  type: @service
  text: "Q"
  layer: @low
  group: @tools
}

<node> r {
  type: @service
  text: "R"
  layer: @low
  group: @ev
}

<node> s {
  type: @service
  text: "S"
  layer: @low
  group: @ev
}

<edge> a-hub {
  from: @a
  to: @hub
  type: @call
}

<edge> b-hub {
  from: @b
  to: @hub
  type: @call
}

<edge> c-hub {
  from: @c
  to: @hub
  type: @call
}

<edge> hub-p {
  from: @hub
  to: @p
  type: @call
}

<edge> hub-q {
  from: @hub
  to: @q
  type: @call
}

<edge> r-hub {
  from: @r
  to: @hub
  type: @async
}

<edge> s-hub {
  from: @s
  to: @hub
  type: @async
}

<edge> r-hub-2 {
  from: @r
  to: @hub
  type: @call
}

<edge> s-hub-2 {
  from: @s
  to: @hub
  type: @call
}

<label> top-label {
  on: @top
  text: "Top"
}

<label> mid-label {
  on: @mid
  text: "Mid"
}

<label> low-label {
  on: @low
  text: "Low"
}

<label> outer-label {
  on: @outer
  text: "Outer"
}

<label> ctx-label {
  on: @ctx
  text: "Context"
}

<label> tools-label {
  on: @tools
  text: "Tools"
}

<label> ev-label {
  on: @ev
  text: "Events"
}

<label> hub-q-label {
  on: @hub-q
  text: "runs"
}
`);

/** The facts each warning gives, by its code. */
const KEYS: Record<WarningCode, string[]> = {
  "bent-edge": ["edge", "bends", "skip"],
  "passing-layer": ["edge", "layers"],
  "edge-across-group": ["edge", "groups"],
  "tight-edges": ["edges", "over"],
  "crowded-label": ["edge"],
  "lonely-node": ["node"],
  "node-aside": ["node", "nodes"],
  "edge-per-member": ["group", "edges"],
  crossing: ["edges"],
};

describe('warnings (specs/decisions, "An answer says what happened, and a write reports only what it changed")', () => {
  it("are the places the counts count, each naming what it is about, in the order of their codes", () => {
    const diagrams = [
      fixture("dispatch"),
      fixture("catalog-sync-help3"),
      fixture("order-bus"),
      fixture("clinic-rows"),
      catalogSync,
      dense,
      alone,
      ...(Array.isArray(members) ? [] : [members]),
      ...[3, 4, 44].map((seed) => generate(seed, m).diagram),
    ];
    const seen = new Set<string>();
    for (const d of diagrams) {
      const dr = drawing(d, layout(d, m));
      const w = warningsOf(dr, d);
      const of = (code: WarningCode) => w.filter((x) => x.code === code);
      expect(of("bent-edge").length, d.title).toBe(dr.counts.bent);
      expect(of("passing-layer").length, d.title).toBe(dr.counts.passing);
      expect(of("edge-across-group").length, d.title).toBe(dr.counts.across);
      expect(of("tight-edges").length, d.title).toBe(dr.counts.tight);
      expect(of("crowded-label").length, d.title).toBe(dr.counts.crowded);
      // A node with no edges of its own, unless an edge reaches it through its group, layer or lane.
      const bare = dr.nodes.filter((b) => b.edges === 0).map((b) => b.id);
      for (const x of of("lonely-node")) expect(bare, d.title).toContain(x.facts.node);
      // One warning per pair of edges that cross, however often they cross.
      const pairs = dr.edges.reduce((s, l) => s + l.crosses.length, 0) / 2;
      expect(of("crossing").length, d.title).toBe(pairs);
      expect(pairs, d.title).toBeLessThanOrEqual(dr.counts.crossings);
      const groups = new Set((d.groups ?? []).map((g) => g.id));
      for (const x of w) {
        seen.add(x.code);
        expect(Object.keys(x.facts), `${d.title} ${x.code}`).toEqual(KEYS[x.code]);
        if (x.code === "edge-across-group") {
          expect(x.facts.groups?.length).toBeGreaterThan(0);
          for (const g of x.facts.groups ?? []) expect(groups).toContain(g);
        }
        if (x.code === "tight-edges") expect(x.facts.over).toBeGreaterThan(100);
        if (x.code === "crossing" || x.code === "tight-edges") {
          const [a, b] = x.facts.edges ?? [];
          expect(a !== undefined && b !== undefined && a < b, `${x.code} ${a} ${b}`).toBe(true);
        }
      }
      const order = w.map((x: Warning) => WARNING_CODES.indexOf(x.code));
      expect(order, d.title).toEqual([...order].sort((a, b) => a - b));
    }
    expect([...seen].sort()).toEqual([...WARNING_CODES].sort());
  });

  it('name no bar an edge was let past, which its drawn record still names (specs/decisions, "A layer with no node as one bar")', () => {
    for (const name of ["order-bus", "clinic-rows"]) {
      const d = fixture(name);
      const dr = drawing(d, layout(d, m));
      expect(dr.edges.filter((l) => l.passes.length > 0).length, name).toBeGreaterThan(0);
      expect(
        warningsOf(dr, d).filter((w) => w.code === "passing-layer"),
        name,
      ).toEqual([]);
      expect(dr.counts.passing, name).toBe(0);
    }
  });

  it("name a node with no edges", () => {
    const w = warningsOf(drawing(alone, layout(alone, m)), alone);
    expect(w).toEqual([{ code: "lonely-node", facts: { node: "c" } }]);
  });

  it("leave out a node an edge reaches through its group, its layer or its lane", () => {
    // Every node but the last has no edge of its own: an edge ends at the group of b, at the layer of c and d, and at the
    // lane of e. Only f stands alone.
    const d = readDiagram(`<diagram> {
  format: 1
  title: "reached"
}

<layer> top {
}

<layer> mid {
}

<layer> low {
  lane: @ops
}

<layer> end {
}

<group> g {
}

<lane> ops {
}

<order> layers {
  of: @diagram
  axis: down
  items:
    @top
    @mid
    @low
    @end
}

<order> top-order {
  of: @top
  axis: across
  items:
    @a
    @b
}

<order> mid-order {
  of: @mid
  axis: across
  items:
    @c
    @d
}

<order> low-order {
  of: @low
  axis: across
  items:
    @e
}

<order> end-order {
  of: @end
  axis: across
  items:
    @f
}

<node> a {
  type: @service
  text: "A"
  layer: @top
}

<node> b {
  type: @service
  text: "B"
  layer: @top
  group: @g
}

<node> c {
  type: @service
  text: "C"
  layer: @mid
}

<node> d {
  type: @service
  text: "D"
  layer: @mid
}

<node> e {
  type: @service
  text: "E"
  layer: @low
}

<node> f {
  type: @service
  text: "F"
  layer: @end
}

<edge> a-g {
  from: @a
  to: @g
  type: @call
}

<edge> a-mid {
  from: @a
  to: @mid
  type: @call
}

<edge> a-ops {
  from: @a
  to: @ops
  type: @call
}

<label> top-label {
  on: @top
  text: "Top"
}

<label> mid-label {
  on: @mid
  text: "Mid"
}

<label> low-label {
  on: @low
  text: "Low"
}

<label> end-label {
  on: @end
  text: "End"
}

<label> g-label {
  on: @g
  text: "G"
}

<label> ops-label {
  on: @ops
  text: "Ops"
}
`);
    if (Array.isArray(d)) throw new Error(JSON.stringify(d));
    const w = warningsOf(drawing(d, layout(d, m)), d).filter((x) => x.code === "lonely-node");
    expect(w).toEqual([{ code: "lonely-node", facts: { node: "f" } }]);
    // Without the edges to the group, the layer and the lane, each of those nodes stands alone.
    const bare = { ...d, edges: [] };
    expect(
      warningsOf(drawing(bare, layout(bare, m)), bare)
        .filter((x) => x.code === "lonely-node")
        .map((x) => x.facts.node),
    ).toEqual(["a", "b", "c", "d", "e", "f"]);
  });

  it("name a group each of whose nodes has an edge alike to one end, or from it", () => {
    if (Array.isArray(members)) throw new Error(JSON.stringify(members));
    const w = warningsOf(drawing(members, layout(members, m)), members).filter(
      (x) => x.code === "edge-per-member",
    );
    // Context's nodes each call the hub, but Z in the group around it does not; the hub's edges into Tools differ
    // in label; each node of Events sends the hub both an event and a call, which are two edges alike apart.
    expect(w).toEqual([
      { code: "edge-per-member", facts: { group: "ctx", edges: ["a-hub", "b-hub", "c-hub"] } },
      { code: "edge-per-member", facts: { group: "ev", edges: ["r-hub", "s-hub"] } },
      { code: "edge-per-member", facts: { group: "ev", edges: ["r-hub-2", "s-hub-2"] } },
    ]);
    // Once Z calls the hub too, the group around Context has the same edges, and only it is named.
    const all = { ...members, edges: [...members.edges, e("z", "hub", "call")] };
    expect(
      warningsOf(drawing(all, layout(all, m)), all)
        .filter((x) => x.code === "edge-per-member")
        .map((x) => x.facts.group),
    ).toEqual(["outer", "ev", "ev"]);
  });

  it("name the groups an edge runs through that hold neither of its ends", () => {
    const d = fixture("dispatch");
    const w = warningsOf(drawing(d, layout(d, m)), d).filter((x) => x.code === "edge-across-group");
    expect(w.map((x) => `${x.facts.edge} ${x.facts.groups?.join(",")}`)).toEqual([
      "events-notify-svc booking",
      "events-payments-api matching",
    ]);
  });
});
