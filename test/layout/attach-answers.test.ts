// What an answer says of attached nodes and of the rows the engine adds for them (specs/decisions, "An agent states
// relations, and the engine turns them into cells of its grid", "Where a thing sits is said by eight relations, each
// held exactly"): such a row never appears in an answer, what is measured across it is measured in the agent's
// layers, and a wall parts a node together with what is attached to it.

import { describe, expect, it } from "vitest";
import { drawing, warningsOf } from "../../src/check/drawing.ts";
import type { Rect } from "../../src/core/geometry.ts";
import { layout } from "../../src/layout/index.ts";
import { gutterNames, type Noded } from "../../src/layout/stages/edge-label.ts";
import type { Diagram } from "../../src/objects/index.ts";
import { createStubMeasurer } from "../../src/text/stub.ts";
import { go, refused } from "../fixtures/apply.ts";

const m = createStubMeasurer();

/** A user over a web node, an API and a database, with a cache right of the API. */
const base = go(
  null,
  { op: "diagram.set", title: "t" },
  { op: "layer.set", ids: ["up", "mid"] },
  { op: "node.set", ids: ["user"], layer: "up", label: "User" },
  { op: "node.set", ids: ["web"], layer: "mid", label: "Web" },
  { op: "node.set", ids: ["api"], layer: "mid", label: "API", last: true },
  { op: "node.set", ids: ["db"], layer: "mid", label: "DB", type: "store", last: true },
  { op: "node.set", ids: ["cache"], label: "Cache", attach: "api", side: "right" },
  { op: "edge.set", ids: ["api-db"], from: "api", to: "db" },
);

/** `base` with an audit node on top of the API, and an edge from the user into the API past it. */
const topped = go(
  base,
  { op: "node.set", ids: ["audit"], label: "Audit", size: "s", attach: "api", side: "top" },
  { op: "edge.set", ids: ["user-api"], from: "user", to: "api" },
);

const drawn = (d: Diagram) => drawing(d, layout(d, m));

const sceneWall = (d: Diagram, id: string): Rect => {
  const w = layout(d, m).walls?.find((x) => x.id === id);
  if (w === undefined) throw new Error(`no wall ${id}`);
  return w.rect;
};
const rect = (d: Diagram, id: string): Rect => {
  const r = layout(d, m).nodes.find((n) => n.id === id)?.rect;
  if (r === undefined) throw new Error(`no node ${id}`);
  return r;
};

describe("an answer about attached nodes", () => {
  it("measures an edge across a row the engine adds in the agent's layers: no skip, and nothing passed", () => {
    const dr = drawn(topped);
    expect(dr.edges.find((e) => e.id === "user-api")).toMatchObject({ skip: 0, passes: [] });
    expect(warningsOf(dr, topped).filter((w) => w.code === "passing-layer")).toEqual([]);
  });

  it("names no row the engine adds: an attached node has no layer, and gutters lie between the agent's layers", () => {
    const dr = drawn(topped);
    const node = (id: string) => dr.nodes.find((x) => x.id === id);
    expect(node("api")).toMatchObject({ layer: "mid", place: 2, of: 3 });
    expect(node("cache")).toMatchObject({ layer: "-", place: 1, of: 1 });
    expect(node("audit")).toMatchObject({ layer: "-", place: 1, of: 1 });
    expect(dr.gutters.map((g) => `${g.above}/${g.below}`)).toEqual(["up/mid"]);
    expect(dr.counts.fullest).toEqual({ id: "mid", nodes: 3 });
  });

  it("names the agent's layers on either side of a gutter a refusal names, past a row the engine adds", () => {
    const c = { layers: [{ id: "up" }, { id: "-mid^-1" }, { id: "mid" }, { id: "-mid^1" }] };
    expect(gutterNames(c as unknown as Noded, [0, 1, 2])).toEqual(["up/mid", "mid/-"]);
  });
});

describe("a wall beside an attached node", () => {
  it("that names an attached node parts its root with it", () => {
    const d = go(base, { op: "wall.set", ids: ["w"], between: "web", and: "cache" });
    const w = sceneWall(d, "w");
    expect(w.x).toBeGreaterThanOrEqual(rect(d, "web").x + rect(d, "web").w);
    expect(w.x + w.w).toBeLessThanOrEqual(rect(d, "api").x);
  });

  it("that names an anchor runs past what is attached to it", () => {
    const d = go(base, {
      op: "wall.set",
      ids: ["w"],
      between: "api",
      and: "db",
      allow: "api-db",
    });
    const w = sceneWall(d, "w");
    expect(w.x).toBeGreaterThanOrEqual(rect(d, "cache").x + rect(d, "cache").w);
    expect(w.x + w.w).toBeLessThanOrEqual(rect(d, "db").x);
  });

  it("between an anchor and what is attached to it is refused, naming both", () => {
    const e = refused(base, { op: "wall.set", ids: ["w"], between: "api", and: "cache" });
    expect(e[0]).toMatchObject({ code: "wall-sides", facts: { nodes: ["api", "cache"] } });
  });

  it("across runs below a node attached under its upper side", () => {
    const d = go(
      base,
      { op: "node.set", ids: ["below"], label: "Below", size: "s", attach: "user", side: "bottom" },
      { op: "wall.set", ids: ["w"], between: "user", and: "web,api,db" },
    );
    const w = sceneWall(d, "w");
    expect(w.y).toBeGreaterThanOrEqual(rect(d, "below").y + rect(d, "below").h);
    expect(w.y + w.h).toBeLessThanOrEqual(rect(d, "web").y);
  });
});
