// Step badges (specs/decisions, "Step badges ride the edge"): each sits on its own edge, clear of everything else, its
// text beside it; and the checker finds one that touches something.

import { beforeAll, describe, expect, it } from "vitest";
import { check } from "../../src/check/index.ts";
import { segmentsOf, toRect, toSegment } from "../../src/geometry.ts";
import { layout } from "../../src/layout/index.ts";
import { readDiagram } from "../../src/model/index.ts";
import type { Diagram } from "../../src/model/objects/diagram.ts";
import type { SceneBadge, SceneEdge } from "../../src/scene.ts";
import { createMeasurer } from "../../src/text/index.ts";
import type { Measurer } from "../../src/text/types.ts";
import { STEP } from "../../src/theme/geometry.ts";
import {
  catalogSync,
  catalogSyncGrouped,
  dense,
  edgeLooks,
  flowchart,
  lanesColumns,
  lanesLayers,
  nested,
  stateMachine,
  steps,
} from "../fixtures/diagrams.ts";

let m: Measurer;
beforeAll(async () => {
  m = await createMeasurer();
});

/** The diagram with every edge numbered in its order. */
const numbered = (d: Diagram): Diagram => ({
  ...d,
  edges: d.edges.map((e, i) => ({ ...e, step: Math.min(i + 1, 99) })),
});

const FIXTURES = {
  catalogSync,
  catalogSyncGrouped,
  dense,
  edgeLooks,
  flowchart,
  lanesColumns,
  lanesRows: lanesLayers,
  nested,
  stateMachine,
};

const centre = (b: SceneBadge) => ({ x: b.x, y: b.y });

describe('step badges (specs/decisions, "Step badges ride the edge")', () => {
  for (const [name, d] of Object.entries(FIXTURES)) {
    it(`${name}, every edge numbered: each badge on its edge, its text beside it, nothing touched`, () => {
      const facts = numbered(d);
      const scene = layout(facts, m);
      const drawn = scene.edges.filter((e): e is SceneEdge & { step: SceneBadge } => !!e.step);
      expect(drawn.map((e) => e.id).sort()).toEqual(facts.edges.map((e) => e.id).sort());
      for (const e of drawn) {
        const fact = facts.edges.find((x) => x.id === e.id);
        expect(e.step.label.runs.map((r) => r.text).join("")).toBe(String(fact?.step));
        const on = Math.min(...segmentsOf(e.points).map((s) => toSegment(centre(e.step), s)));
        // On its edge, or on its way into a group, a layer or a lane it ends at.
        expect(on, e.id).toBeLessThan(STEP.r + STEP.arrowClear + 0.01);
        if (e.label) {
          expect(toRect(centre(e.step), e.label.bbox), e.id).toBeGreaterThanOrEqual(STEP.r);
        }
      }
      expect(check(facts, scene, m).filter((x) => x.code === "step-collision")).toEqual([]);
    });
  }

  it("draws no badge on an edge with no number", () => {
    const scene = layout(catalogSyncGrouped, m);
    expect(scene.edges.some((e) => e.step !== undefined)).toBe(false);
  });

  it("finds a badge moved onto another edge, a node and a label as step-collision, owned by the engine", () => {
    const scene = layout(steps, m);
    const a = scene.edges.find((e) => e.id === "gateway-checkout") as SceneEdge;
    const b = scene.edges.find((e) => e.id === "checkout-payments") as SceneEdge;
    const checkoutNode = scene.nodes.find((n) => n.id === "checkout");
    if (a.step === undefined || b.label === undefined || checkoutNode === undefined)
      throw new Error("fixture");
    const at = (x: number, y: number) => ({ ...(a.step as SceneBadge), x, y });
    const p = b.points[0] as { x: number; y: number };
    const q = b.points[1] as { x: number; y: number };
    const cases: [string, SceneBadge][] = [
      ["edge", at((p.x + q.x) / 2, p.y)],
      ["node", at(checkoutNode.rect.x + checkoutNode.rect.w / 2, checkoutNode.rect.y + 4)],
      ["label", at(b.label.bbox.x + 2, b.label.bbox.y + 2)],
    ];
    for (const [is, badge] of cases) {
      const moved = {
        ...scene,
        edges: scene.edges.map((e) => (e === a ? { ...e, step: badge } : e)),
      };
      const found = check(steps, moved, m).filter((x) => x.code === "step-collision");
      expect(found.map((x) => x.facts?.is)).toContain(is);
      expect(found.every((x) => x.owner === "engine" && x.elements[0] === a.id)).toBe(true);
    }
  });

  // Found on 2026-11-12: beside a heavy edge's 12 px head the gap kept a fixed 12 px, so its label ran into the node.
  it("keeps a sideways label clear of a heavy edge's heads, both ends numbered", () => {
    const d = readDiagram(`<diagram> {
  format: 1
  title: "Heavy head room"
}

<layer> row {
}

<order> layers {
  of: @diagram
  axis: down
  items:
    @row
}

<order> row-order {
  of: @row
  axis: across
  items:
    @a
    @b
}

<node> a {
  text: "Alpha"
  layer: @row
}

<node> b {
  text: "Beta"
  layer: @row
}

<edge> a-b {
  from: @a
  to: @b
  weight: heavy
  both: true
  number: 1
}

<label> a-b-label {
  on: @a-b
  text: "publish"
}
`) as Diagram;
    const scene = layout(d, m);
    const label = scene.edges.find((e) => e.id === "a-b")?.label;
    const b = scene.nodes.find((n) => n.id === "b");
    if (label === undefined || b === undefined) throw new Error("diagram");
    expect(label.bbox.x + label.bbox.w).toBeLessThanOrEqual(b.rect.x);
    expect(check(d, scene, m).filter((x) => x.code === "label-collision")).toEqual([]);
  });
});
