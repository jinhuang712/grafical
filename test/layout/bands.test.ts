// Edges that end at a layer: the layer is drawn as a band across the content, so an edge
// meets it straight past its other end, wherever that is clear.

import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { parse } from "yaml";
import { drawing } from "../../src/check/drawing.ts";
import { check } from "../../src/check/index.ts";
import { layout } from "../../src/layout/index.ts";
import {
  applyOps,
  type Diagram,
  type Op,
  readDiagram,
  validateDiagram,
  writeDiagram,
} from "../../src/model/index.ts";
import { renderSvg } from "../../src/render/index.ts";
import type { Point } from "../../src/scene.ts";
import { createMeasurer } from "../../src/text/index.ts";
import type { Measurer } from "../../src/text/types.ts";

/** The plain object a file holds, checked as the schema checks it. */
const fromYaml = (text: string) => validateDiagram(parse(text));

let m: Measurer;
beforeAll(async () => {
  m = await createMeasurer();
});

const node = (id: string, kind = "service") => `{id: ${id}, label: ${id}, kind: ${kind}}`;

function bends(points: Point[]): number {
  let n = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1] as Point;
    const b = points[i] as Point;
    const c = points[i + 1] as Point;
    if ((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) !== 0) n++;
  }
  return n;
}

describe("edges that end at a band", () => {
  // Found on 2026-10-16, drawing the owner's dispatch diagram with the gateway as a band:
  // the rider app's edge turned toward the gateway's node inside the band before it met
  // the band, and the band's edge to the payments API left from the socket's box.
  it("meet the band straight past the other end", () => {
    const d = fromYaml(`grafical: 1
title: band
layers:
  - {id: apps, label: Apps, nodes: [${node("rider", "actor")}, ${node("ops", "actor")}, ${node("driver", "actor")}]}
  - {id: gateway, label: Gateway, nodes: [${node("socket")}]}
  - {id: core, label: Core, nodes: [${node("booking")}, ${node("matcher")}, ${node("payments")}]}
edges:
  - {id: rider-gateway, from: rider, to: gateway}
  - {id: driver-socket, from: driver, to: socket}
  - {id: gateway-booking, from: gateway, to: booking}
  - {id: gateway-payments, from: gateway, to: payments}
  - {id: matcher-socket, from: matcher, to: socket}
`) as Diagram;
    const s = layout(d, m);
    expect(check(d, s, m).filter((x) => x.owner === "engine")).toEqual([]);
    for (const id of ["rider-gateway", "gateway-booking", "gateway-payments"]) {
      const e = s.edges.find((x) => x.id === id);
      if (e === undefined) throw new Error(id);
      expect(bends(e.points), id).toBe(0);
    }
  });
});

describe('a layer with no node as one bar (specs/decisions, "A layer with no node as one bar")', () => {
  const bar = (look = "") =>
    fromYaml(`grafical: 1
title: bar
layers:
  - {id: apps, label: Apps, nodes: [${node("rider", "actor")}, ${node("driver", "actor")}]}
  - {id: gateway, label: API gateway${look}, nodes: []}
  - {id: core, label: Core, nodes: [${node("booking")}, ${node("matcher")}, ${node("payments")}]}
edges:
  - {id: rider-gateway, from: rider, to: gateway}
  - {id: driver-gateway, from: driver, to: gateway}
  - {id: gateway-booking, from: gateway, to: booking}
  - {id: gateway-payments, from: gateway, to: payments}
  - {id: driver-matcher, from: driver, to: matcher, pass: true}
`) as Diagram;

  it("draws one bar 40 px high across the content, in a box's look, its label in it", () => {
    const s = layout(bar(), m);
    const b = s.bands?.find((x) => x.id === "gateway");
    if (b === undefined) throw new Error("no bar");
    expect(b).toMatchObject({ bar: true, box: true });
    expect(b.rect.h).toBe(40);
    for (const n of s.nodes) {
      expect(b.rect.x).toBeLessThan(n.rect.x);
      expect(b.rect.x + b.rect.w).toBeGreaterThan(n.rect.x + n.rect.w);
    }
    const t = b.label?.bbox;
    if (t === undefined) throw new Error("no label");
    expect(t.y).toBeGreaterThan(b.rect.y);
    expect(t.y + t.h).toBeLessThan(b.rect.y + b.rect.h);
    expect(layout(bar(", look: band"), m).bands?.[0]?.box).toBeUndefined();
  });

  // Found on 2026-11-12: the label of an edge that passes a bar moved to the middle of its run, which lay in the
  // bar, beside the bar's own name.
  it("keeps the label of an edge that passes the bar off the bar", () => {
    const d = fromYaml(`grafical: 1
title: passing
layers:
  - {id: top, nodes: [${node("a")}]}
  - {id: bus, label: events, look: box, nodes: []}
  - {id: low, nodes: [${node("b")}]}
edges:
  - {id: a-bus, from: a, to: bus, label: locations}
  - {id: b-a, from: b, to: a, label: offer trip, pass: true}
`) as Diagram;
    const s = layout(d, m);
    expect(check(d, s, m).filter((x) => x.owner === "engine")).toEqual([]);
    const r = s.bands?.[0]?.rect;
    const t = s.edges.find((e) => e.id === "b-a")?.label?.bbox;
    if (r === undefined || t === undefined) throw new Error("no bar or no label");
    expect(t.y + t.h <= r.y || t.y >= r.y + r.h).toBe(true);
  });

  it("meets each edge straight past its other end, at the bar's top or bottom", () => {
    const d = bar();
    const s = layout(d, m);
    expect(check(d, s, m).filter((x) => x.owner === "engine")).toEqual([]);
    const r = s.bands?.[0]?.rect;
    if (r === undefined) throw new Error("no bar");
    for (const [id, y] of [
      ["rider-gateway", r.y],
      ["driver-gateway", r.y],
      ["gateway-booking", r.y + r.h],
      ["gateway-payments", r.y + r.h],
    ] as const) {
      const e = s.edges.find((x) => x.id === id);
      if (e === undefined) throw new Error(id);
      expect(bends(e.points), id).toBe(0);
      const end = id.startsWith("gateway") ? e.points[0] : e.points[e.points.length - 1];
      expect(end?.y, id).toBe(y);
    }
  });

  it("names the bar among the layers an edge that may pass it passes", () => {
    const d = bar();
    const edge = drawing(d, layout(d, m)).edges.find((l) => l.id === "driver-matcher");
    expect(edge?.passes).toEqual(["gateway"]);
  });

  // Found on 2026-10-19, redrawing a microservices diagram: the bar's name took the first stretch no edge
  // ended at, and the edge that passed the bar there went round the name with four bends.
  it("seats its label clear of the edges that pass it, which run straight", () => {
    const d = fromYaml(`grafical: 1
title: bundle
layers:
  - {id: services, nodes: [${node("orders")}, ${node("billing")}, ${node("shipping")}]}
  - {id: bundle, label: Message-oriented middleware, nodes: []}
  - id: stores
    nodes:
      - {id: orders-db, label: orders-db, kind: store, align: orders}
      - {id: shipping-db, label: shipping-db, kind: store, align: shipping}
edges:
  - {id: billing-bundle, from: billing, to: bundle}
  - {id: orders-orders-db, from: orders, to: orders-db, pass: true}
  - {id: shipping-shipping-db, from: shipping, to: shipping-db, pass: true}
`) as Diagram;
    const s = layout(d, m);
    expect(check(d, s, m).filter((x) => x.owner === "engine")).toEqual([]);
    const b = s.bands?.find((x) => x.id === "bundle");
    const t = b?.label?.bbox;
    if (b === undefined || t === undefined) throw new Error("no label");
    for (const e of s.edges) {
      if (e.id !== "billing-bundle") expect(bends(e.points), e.id).toBe(0);
      // Every edge that meets or crosses the bar keeps 16 px from its label.
      for (let i = 1; i < e.points.length; i++) {
        const p = e.points[i - 1] as Point;
        const q = e.points[i] as Point;
        if (Math.max(p.y, q.y) < b.rect.y || Math.min(p.y, q.y) > b.rect.y + b.rect.h) continue;
        const near = Math.max(t.x - Math.max(p.x, q.x), Math.min(p.x, q.x) - (t.x + t.w));
        expect(near, e.id).toBeGreaterThanOrEqual(16);
      }
    }
  });
});

describe('a bar\'s name (specs/decisions, "A layer with no node as one bar")', () => {
  const named = (edges: string, at = "") =>
    fromYaml(`grafical: 1
title: bar name
layers:
  - {id: apps, label: Apps, nodes: [${node("rider", "actor")}, ${node("driver", "actor")}, ${node("guest", "actor")}]}
  - {id: gateway, label: Gateway${at}, nodes: []}
edges:
${edges}
`) as Diagram;
  const seat = (d: Diagram) => {
    const s = layout(d, m);
    const b = s.bands?.find((x) => x.id === "gateway");
    const t = b?.label?.bbox;
    if (b === undefined || t === undefined) throw new Error("no label");
    return { b, t, s };
  };

  it("is centred on the bar when no edge comes near its middle", () => {
    const { b, t } = seat(named("  - {id: rider-gateway, from: rider, to: gateway}"));
    expect(t.x + t.w / 2).toBeCloseTo(b.rect.x + b.rect.w / 2, 0);
  });

  it("takes the first clear stretch from the left when an edge meets the middle", () => {
    const d = named("  - {id: driver-gateway, from: driver, to: gateway}");
    const { b, t, s } = seat(d);
    const e = s.edges.find((x) => x.id === "driver-gateway");
    const x = e?.points[e.points.length - 1]?.x ?? Number.NaN;
    expect(Math.abs(x - (b.rect.x + b.rect.w / 2))).toBeLessThan(t.w / 2 + 16);
    expect(t.x + t.w).toBeLessThanOrEqual(x - 16);
    expect(t.x + t.w / 2).toBeLessThan(b.rect.x + b.rect.w / 2);
  });

  it("is centred on the bar as drawn, which a band's name left of the content widens", () => {
    const d = readDiagram(
      readFileSync(new URL("../fixtures/clinic-rows.grafical", import.meta.url), "utf8"),
    ) as Diagram;
    const b = layout(d, m).bands?.find((x) => x.id === "row-bus");
    const t = b?.label?.bbox;
    if (b === undefined || t === undefined) throw new Error("no label");
    expect(t.x + t.w / 2).toBeCloseTo(b.rect.x + b.rect.w / 2, 0);
  });

  it("stays where an agent stated it", () => {
    const { b, t } = seat(
      named("  - {id: rider-gateway, from: rider, to: gateway}", ", labelAt: 0"),
    );
    expect(t.x).toBeLessThan(b.rect.x + 24);
  });
});

describe('a bar across a group (specs/decisions, "A layer with no node as one bar")', () => {
  const across = (bar: string, edges: string) =>
    fromYaml(`grafical: 1
title: across
layers:
  - {id: apps, label: Apps, nodes: [${node("api", "actor")}, ${node("web", "actor")}]}
  - {id: bus, label: Event bus${bar}, nodes: []}
  - {id: work, label: Work, nodes: [${node("worker")}, ${node("mail")}]}
groups:
  - {id: team, label: Orders team}
${edges}
`) as Diagram;
  const grouped = (d: Diagram): Diagram => {
    const r = applyOps(d, [
      { op: "node.set", ids: ["api"], group: "team" },
      { op: "node.set", ids: ["worker"], group: "team" },
    ]);
    if ("errors" in r) throw new Error(JSON.stringify(r.errors));
    return r.diagram;
  };
  const ended = grouped(
    across(
      "",
      `edges:
  - {id: api-bus, from: api, to: bus}
  - {id: bus-worker, from: bus, to: worker}`,
    ),
  );
  const looked = grouped(
    across(
      ", look: box",
      `edges:
  - {id: api-worker, from: api, to: worker, pass: true}`,
    ),
  );

  it("is accepted and drawn with no defect, whether an edge ends at it or it has a look", () => {
    for (const d of [ended, looked]) {
      const s = layout(d, m);
      expect(check(d, s, m)).toEqual([]);
      const g = s.groups?.find((x) => x.id === "team");
      const b = s.bands?.find((x) => x.id === "bus");
      if (g === undefined || b === undefined) throw new Error("no group or bar");
      // The group's frame reaches above and below the bar, which is whole across the picture.
      expect(g.rect.y).toBeLessThan(b.rect.y);
      expect(g.rect.y + g.rect.h).toBeGreaterThan(b.rect.y + b.rect.h);
      expect(b.rect.x).toBeLessThan(g.rect.x);
      expect(b.rect.x + b.rect.w).toBeGreaterThan(g.rect.x + g.rect.w);
    }
  });

  it("is drawn after the group's frame, with its name", () => {
    const svg = renderSvg(layout(ended, m));
    const frame = svg.search(/<rect x="[^"]*" y="[^"]*" width="[^"]*" height="[^"]*" rx="8"/);
    const bar = svg.indexOf('class="bar"');
    const name = svg.indexOf(">Event bus<");
    expect(frame).toBeGreaterThan(-1);
    expect(bar).toBeGreaterThan(frame);
    expect(name).toBeGreaterThan(bar);
  });

  it("is refused where it would cover the group's title, which runs down a side strip", () => {
    const strip = (at: string) => {
      const r = applyOps(ended, [
        { op: "label.set", ids: ["team"], at, side: "left", place: "inside" } as Op,
      ]);
      if ("errors" in r) throw new Error(JSON.stringify(r.errors));
      return check(r.diagram, layout(r.diagram, m), m).filter((x) => x.code === "bar-in-group");
    };
    expect(strip("0.5")).toEqual([
      {
        code: "bar-in-group",
        owner: "agent",
        elements: ["bus", "team"],
        facts: { layer: "bus", group: "team" },
      },
    ]);
    expect(strip("0")).toEqual([]);
  });
});

describe('a layer with a look (specs/decisions, "Layers unseen, groups as systems")', () => {
  const layered = (core = "", bundle = "") =>
    fromYaml(`grafical: 1
title: looks
layers:
  - {id: apps, label: Apps, nodes: [${node("rider", "actor")}, ${node("driver", "actor")}]}
  - {id: core, label: Core services${core}, nodes: [${node("booking")}, ${node("payments")}]}
  - {id: bundle, label: Event bundle${bundle}, nodes: []}
  - {id: stores, label: Stores, nodes: [${node("trips", "store")}]}
edges:
  - {id: rider-booking, from: rider, to: booking}
  - {id: driver-payments, from: driver, to: payments}
  - {id: booking-trips, from: booking, to: trips, pass: true}
`) as Diagram;

  it("is drawn though no edge ends at it, with its label; a layer with none is not", () => {
    expect(layout(layered(), m).bands).toBeUndefined();
    const d = layered(", look: band", ", look: box");
    const s = layout(d, m);
    expect(check(d, s, m).filter((x) => x.owner === "engine")).toEqual([]);
    expect(s.bands?.map((b) => b.id)).toEqual(["core", "bundle"]);
    const [core, bundle] = s.bands ?? [];
    if (core === undefined || bundle === undefined) throw new Error("no band");
    // The band: around its nodes, its label in its head above them.
    expect(core).not.toHaveProperty("bar");
    expect(core).not.toHaveProperty("box");
    expect(core.label?.runs.map((r) => r.text).join("")).toBe("Core services");
    for (const id of ["booking", "payments"]) {
      const r = s.nodes.find((x) => x.id === id)?.rect;
      if (r === undefined) throw new Error(id);
      expect(core.rect.y).toBeLessThan(core.label?.bbox.y ?? 0);
      expect((core.label?.bbox.y ?? 0) + (core.label?.bbox.h ?? 0)).toBeLessThan(r.y);
      expect(r.y + r.h).toBeLessThan(core.rect.y + core.rect.h);
    }
    // The bar: one bar in a box's look, its label in it, passed by the edge that may.
    expect(bundle).toMatchObject({ bar: true, box: true });
    expect(bundle.rect.h).toBe(40);
    expect(bundle.label?.runs.map((r) => r.text).join("")).toBe("Event bundle");
    const edge = drawing(d, s).edges.find((l) => l.id === "booking-trips");
    expect(edge?.passes).toEqual(["bundle"]);
  });

  it("draws no name for a drawn layer without a label, and the file keeps it so", () => {
    const d0 = layered(", look: band", ", look: box");
    const r = applyOps(d0, [
      { op: "layer.set", ids: ["spare"], after: "bundle" },
      { op: "layer.set", ids: ["spare"], look: "band" },
      { op: "node.set", ids: ["cache"], layer: "spare", label: "cache", first: true },
    ]);
    if ("errors" in r) throw new Error(JSON.stringify(r.errors));
    const d = r.diagram;
    expect(d.layers.find((l) => l.id === "spare")).not.toHaveProperty("label");
    expect(readDiagram(writeDiagram(d))).toEqual(d);
    const s = layout(d, m);
    expect(check(d, s, m).filter((x) => x.owner === "engine")).toEqual([]);
    const spare = s.bands?.find((b) => b.id === "spare");
    expect(spare).toBeDefined();
    expect(spare).not.toHaveProperty("label");
    // The layer with a name still shows it.
    expect(s.bands?.find((b) => b.id === "core")?.label).toBeDefined();
    // A bar without a label is drawn as a bar, with no name in it.
    const bare = readDiagram(
      writeDiagram(d).replace(
        '<label> bundle-label {\n  on: @bundle\n  text: "Event bundle"\n}\n\n',
        "",
      ),
    ) as Diagram;
    const bs = layout(bare, m);
    const bundle = bs.bands?.find((b) => b.id === "bundle");
    expect(bundle).toMatchObject({ bar: true, box: true });
    expect(bundle).not.toHaveProperty("label");
    expect(check(bare, bs, m).filter((x) => x.owner === "engine")).toEqual([]);
  });
});

describe('a band in a lane of its name (specs/decisions, "Layers unseen, groups as systems")', () => {
  const inLane = (lane: string) =>
    fromYaml(`grafical: 1
title: lane
layers:
  - {id: top, label: Top, nodes: [${node("a")}]}
  - {id: stores, label: Stores, lane: l, nodes: [${node("db", "store")}]}
lanes:
  - {id: l, label: ${lane}}
edges:
  - {id: e, from: a, to: stores, kind: call}
`) as Diagram;
  const band = (d: Diagram) => layout(d, m).bands?.find((b) => b.id === "stores");

  it("draws the lane's label alone when the two texts match", () => {
    expect(band(inLane("Stores"))?.label).toBeUndefined();
  });

  it("draws both when they differ, and the file keeps the layer's label", () => {
    expect(band(inLane("Data team"))?.label?.runs).toBeDefined();
    expect(writeDiagram(inLane("Stores"))).toContain(
      '<label> stores-label {\n  on: @stores\n  text: "Stores"\n}',
    );
  });
});
