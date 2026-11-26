// Edges that end at a layer: the layer is drawn as a band across the content, so an edge
// meets it straight past its other end, wherever that is clear.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { drawing } from "../../src/check/drawing.ts";
import { check } from "../../src/check/index.ts";
import type { Point } from "../../src/core/geometry.ts";
import { layout } from "../../src/layout/index.ts";
import type { Diagram } from "../../src/objects/index.ts";
import type { Op } from "../../src/operations/ops.ts";
import { applyOps, readDiagram } from "../../src/pipeline/apply.ts";
import { renderSvg } from "../../src/render/index.ts";
import { bends, fromYaml, m, node } from "./bands.shared.ts";

describe("edges that end at a band", () => {
  // Found on 2026-10-16, drawing the owner's dispatch diagram with the gateway as a band:
  // the rider app's edge turned toward the gateway's node inside the band before it met
  // the band, and the band's edge to the payments API left from the socket's box.
  it("meet the band straight past the other end", () => {
    const d = fromYaml(`grafical: 1
title: band
layers:
  - {id: apps}
  - {id: gateway}
  - {id: core}
labels:
  - {on: apps, text: Apps}
  - {on: gateway, text: Gateway}
  - {on: core, text: Core}
nodes:
  - ${node("rider", "actor", "apps")}
  - ${node("ops", "actor", "apps")}
  - ${node("driver", "actor", "apps")}
  - ${node("socket", "service", "gateway")}
  - ${node("booking", "service", "core")}
  - ${node("matcher", "service", "core")}
  - ${node("payments", "service", "core")}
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
  - {id: apps}
  - {id: gateway${look}}
  - {id: core}
labels:
  - {on: apps, text: Apps}
  - {on: gateway, text: API gateway}
  - {on: core, text: Core}
nodes:
  - ${node("rider", "actor", "apps")}
  - ${node("driver", "actor", "apps")}
  - ${node("booking", "service", "core")}
  - ${node("matcher", "service", "core")}
  - ${node("payments", "service", "core")}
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
  - {id: top}
  - {id: bus, look: box}
  - {id: low}
nodes:
  - ${node("a", "service", "top")}
  - ${node("b", "service", "low")}
edges:
  - {id: a-bus, from: a, to: bus}
  - {id: b-a, from: b, to: a, pass: true}
labels:
  - {on: bus, text: events}
  - {on: a-bus, text: locations}
  - {on: b-a, text: offer trip}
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
  - {id: services}
  - {id: bundle}
  - {id: stores}
labels:
  - {on: bundle, text: Message-oriented middleware}
nodes:
  - ${node("orders", "service", "services")}
  - ${node("billing", "service", "services")}
  - ${node("shipping", "service", "services")}
  - {id: orders-db, label: orders-db, kind: store, align: orders, layer: stores}
  - {id: shipping-db, label: shipping-db, kind: store, align: shipping, layer: stores}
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
  - {id: apps}
  - {id: gateway}
labels:
  - {on: apps, text: Apps}
  - {on: gateway, text: Gateway${at}}
nodes:
  - ${node("rider", "actor", "apps")}
  - ${node("driver", "actor", "apps")}
  - ${node("guest", "actor", "apps")}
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
    const { b, t } = seat(named("  - {id: rider-gateway, from: rider, to: gateway}", ", at: 0"));
    expect(t.x).toBeLessThan(b.rect.x + 24);
  });
});

describe('a bar across a group (specs/decisions, "A layer with no node as one bar")', () => {
  const across = (bar: string, edges: string) =>
    fromYaml(`grafical: 1
title: across
layers:
  - {id: apps}
  - {id: bus${bar}}
  - {id: work}
nodes:
  - ${node("api", "actor", "apps")}
  - ${node("web", "actor", "apps")}
  - ${node("worker", "service", "work")}
  - ${node("mail", "service", "work")}
groups:
  - {id: team}
labels:
  - {on: apps, text: Apps}
  - {on: bus, text: Event bus}
  - {on: work, text: Work}
  - {on: team, text: Orders team}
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
