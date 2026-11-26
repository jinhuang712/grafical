// Layers drawn for their look, and bands in lanes (specs/decisions, "Layers unseen, groups as systems").

import { describe, expect, it } from "vitest";
import { drawing } from "../../src/check/drawing.ts";
import { check } from "../../src/check/index.ts";
import { layout } from "../../src/layout/index.ts";
import type { Diagram } from "../../src/objects/index.ts";
import { writeDiagram } from "../../src/objects/io.ts";
import { labelOf } from "../../src/objects/labels.ts";
import { applyOps, readDiagram } from "../../src/pipeline/apply.ts";
import { fromYaml, m, node } from "./bands.shared.ts";

describe('a layer with a look (specs/decisions, "Layers unseen, groups as systems")', () => {
  const layered = (core = "", bundle = "") =>
    fromYaml(`grafical: 1
title: looks
layers:
  - {id: apps}
  - {id: core${core}}
  - {id: bundle${bundle}}
  - {id: stores}
labels:
  - {on: apps, text: Apps}
  - {on: core, text: Core services}
  - {on: bundle, text: Event bundle}
  - {on: stores, text: Stores}
nodes:
  - ${node("rider", "actor", "apps")}
  - ${node("driver", "actor", "apps")}
  - ${node("booking", "service", "core")}
  - ${node("payments", "service", "core")}
  - ${node("trips", "store", "stores")}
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
    expect(labelOf(d, "spare")).toBeUndefined();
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
  - {id: top}
  - {id: stores, lane: l}
nodes:
  - ${node("a", "service", "top")}
  - ${node("db", "store", "stores")}
lanes:
  - {id: l}
labels:
  - {on: top, text: Top}
  - {on: stores, text: Stores}
  - {on: l, text: ${lane}}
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
