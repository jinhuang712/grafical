// Every region that has an order moves by the same four places (specs/decisions, "Every noun is changed by `--set`,
// `--move` and `--remove`"): a group and a lane take --first, --last, --before and --after as a layer and a column do,
// several ids keep the order given, and a move changes nothing but an order.

import { describe, expect, it } from "vitest";
import type { Diagram } from "../../src/objects/index.ts";
import { writeDiagram } from "../../src/objects/io.ts";
import { labelOf } from "../../src/objects/labels.ts";
import { nodesIn } from "../../src/objects/places.ts";
import { diffDiagrams } from "../../src/operations/diff/index.ts";
import type { Op } from "../../src/operations/ops.ts";
import { applyOps } from "../../src/pipeline/apply.ts";
import { go, refused } from "../fixtures/apply.ts";

const rows = (d: Diagram) =>
  d.layers.map((l) =>
    nodesIn(d, l)
      .map((n) => n.id)
      .join(" "),
  );
const lanes = (d: Diagram) => (d.lanes ?? []).map((x) => x.id);

/** Every fact but an order: where each node lies, what holds each group, and every edge. */
function factsBesideOrder(d: Diagram) {
  const nodes = d.layers
    .flatMap((l) =>
      nodesIn(d, l).map((n) => [n.id, l.id, n.group, n.lane, n.column, n.align, n.label].join("|")),
    )
    .sort();
  const text = (id: string) => labelOf(d, id)?.text;
  const layers = d.layers.map((l) => `${l.id}|${l.lane ?? ""}|${text(l.id) ?? ""}`).sort();
  const groups = (d.groups ?? []).map((g) => `${g.id}|${g.in ?? ""}|${text(g.id)}`).sort();
  const laneFacts = (d.lanes ?? []).map((x) => `${x.id}|${text(x.id)}`).sort();
  return { nodes, layers, groups, lanes: laneFacts, edges: writeDiagram({ ...d, layers: [] }) };
}

function movesOnlyOrder(before: Diagram, after: Diagram) {
  const a = factsBesideOrder(before);
  const b = factsBesideOrder(after);
  expect(b.nodes).toEqual(a.nodes);
  expect(b.layers).toEqual(a.layers);
  expect(b.groups).toEqual(a.groups);
  expect(b.lanes).toEqual(a.lanes);
}

/** The diff of a and b, run on a one command at a time, gives b file for file. */
function replays(a: Diagram, b: Diagram): Op[] {
  const ops = diffDiagrams(a, b);
  const r = applyOps(a, ops);
  if ("errors" in r) throw new Error(JSON.stringify(r.errors.slice(0, 3)));
  expect(writeDiagram(r.diagram)).toBe(writeDiagram(b));
  return ops;
}

// Layers a and b; g1 holds p and p2, g2 holds q and q2, g3 holds r in layer a only.
const GROUPS = go(
  null,
  { op: "diagram.set", title: "t" },
  { op: "layer.set", ids: ["a", "b"] },
  { op: "group.set", ids: ["g1"], label: "G1" },
  { op: "group.set", ids: ["g2"], label: "G2" },
  { op: "group.set", ids: ["g3"], label: "G3" },
  { op: "node.set", ids: ["p"], layer: "a", label: "P", group: "g1" },
  { op: "node.set", ids: ["q"], layer: "a", label: "Q", after: "p", group: "g2" },
  { op: "node.set", ids: ["r"], layer: "a", label: "R", after: "q", group: "g3" },
  { op: "node.set", ids: ["p2"], layer: "b", label: "P2", group: "g1" },
  { op: "node.set", ids: ["q2"], layer: "b", label: "Q2", after: "p2", group: "g2" },
  { op: "edge.set", ids: ["p-q2"], from: "p", to: "q2" },
);

describe("moving groups", () => {
  it("swaps two groups in every layer they share", () => {
    const d = go(GROUPS, { op: "group.move", ids: ["g2"], before: "g1" });
    expect(rows(d)).toEqual(["q p r", "q2 p2"]);
    movesOnlyOrder(GROUPS, d);
  });

  it("puts several groups in the order given beside a group, though they span different layers", () => {
    // Placed one after the other, g1 went after g3 in layer a only and stayed after g2 in layer b: their borders crossed.
    const swapped = go(GROUPS, { op: "group.move", ids: ["g2"], before: "g1" });
    const d = go(swapped, { op: "group.move", ids: ["g3", "g1"], before: "g2" });
    expect(rows(d)).toEqual(["r p q", "p2 q2"]);
    movesOnlyOrder(GROUPS, d);
  });

  it("puts groups first or last, as one block, in the order given", () => {
    const first = go(GROUPS, { op: "group.move", ids: ["g3", "g2"], first: true });
    expect(rows(first)).toEqual(["r q p", "q2 p2"]);
    const last = go(GROUPS, { op: "group.move", ids: ["g1"], last: true });
    expect(rows(last)).toEqual(["q r p", "q2 p2"]);
    movesOnlyOrder(GROUPS, first);
    movesOnlyOrder(GROUPS, last);
  });

  it("puts an inner group first or last among what its own group holds", () => {
    const d = go(
      GROUPS,
      { op: "node.set", ids: ["s"], layer: "a", label: "S", before: "p", group: "g1" },
      { op: "group.set", ids: ["g4"], label: "G4", in: "g1" },
      { op: "node.set", ids: ["p"], group: "g4" },
    );
    expect(rows(d)).toEqual(["s p q r", "p2 q2"]);
    const moved = go(d, { op: "group.move", ids: ["g4"], first: true });
    expect(rows(moved)).toEqual(["p s q r", "p2 q2"]);
    movesOnlyOrder(d, moved);
  });

  it("refuses a move with no place, two places, or a group it cannot be placed by", () => {
    expect(refused(GROUPS, { op: "group.move", ids: ["g1"] })[0]?.code).toBe("missing-field");
    expect(
      refused(GROUPS, { op: "group.move", ids: ["g1"], first: true, last: true })[0]?.code,
    ).toBe("conflicting-position");
    expect(refused(GROUPS, { op: "group.move", ids: ["g1"], before: "g1" })[0]?.code).toBe(
      "bad-reference",
    );
    expect(refused(GROUPS, { op: "group.move", ids: ["g1", "g1"], first: true })[0]?.code).toBe(
      "bad-reference",
    );
    // First and last are among what one group holds, so the groups of one move share the group around them.
    const nested = go(GROUPS, { op: "group.set", ids: ["g3"], in: "g2" });
    expect(refused(nested, { op: "group.move", ids: ["g3", "g1"], first: true })[0]?.code).toBe(
      "bad-reference",
    );
    expect(refused(nested, { op: "group.move", ids: ["g2", "g3"], first: true })[0]?.code).toBe(
      "bad-reference",
    );
    const apart = go(
      GROUPS,
      { op: "layer.set", ids: ["c"] },
      { op: "group.set", ids: ["g5"], label: "G5" },
      { op: "node.set", ids: ["t"], layer: "c", label: "T", group: "g5" },
    );
    expect(refused(apart, { op: "group.move", ids: ["g5"], before: "g1" })[0]?.code).toBe(
      "no-shared-layer",
    );
  });
});

// Three lanes that run as columns, one node each in layer a.
const COLUMN_LANES = go(
  null,
  { op: "diagram.set", title: "t" },
  { op: "layer.set", ids: ["a"] },
  { op: "lane.set", ids: ["ops"], label: "Ops" },
  { op: "lane.set", ids: ["dev"], label: "Dev" },
  { op: "lane.set", ids: ["qa"], label: "QA" },
  { op: "node.set", ids: ["x"], layer: "a", label: "X", lane: "ops" },
  { op: "node.set", ids: ["y"], layer: "a", label: "Y", after: "x", lane: "dev" },
  { op: "node.set", ids: ["z"], layer: "a", label: "Z", after: "y", lane: "qa" },
  { op: "edge.set", ids: ["x-y"], from: "x", to: "y" },
);

// Two lanes that run as layers, two layers each, and a layer of no lane below.
const LAYER_LANES = go(
  null,
  { op: "diagram.set", title: "t" },
  { op: "layer.set", ids: ["a1", "a2", "b1", "b2", "c"] },
  ...["a1", "a2", "b1", "b2", "c"].map((l) => ({
    op: "node.set",
    ids: [`n${l}`],
    layer: l,
    label: l.toUpperCase(),
  })),
  { op: "lane.set", ids: ["ops"], label: "Ops" },
  { op: "lane.set", ids: ["dev"], label: "Dev" },
  { op: "layer.set", ids: ["a1", "a2"], lane: "ops" },
  { op: "layer.set", ids: ["b1", "b2"], lane: "dev" },
  { op: "edge.set", ids: ["a1-c"], from: "na1", to: "nc" },
);

describe("moving lanes", () => {
  it("swaps lanes that run as columns, and every layer follows their order", () => {
    const d = go(COLUMN_LANES, { op: "lane.move", ids: ["dev"], before: "ops" });
    expect(lanes(d)).toEqual(["dev", "ops", "qa"]);
    expect(rows(d)).toEqual(["y x z"]);
    movesOnlyOrder(COLUMN_LANES, d);
  });

  it("states the whole order of lanes in one command", () => {
    const d = go(COLUMN_LANES, { op: "lane.move", ids: ["qa", "ops", "dev"], first: true });
    expect(lanes(d)).toEqual(["qa", "ops", "dev"]);
    expect(rows(d)).toEqual(["z x y"]);
    const last = go(COLUMN_LANES, { op: "lane.move", ids: ["ops"], last: true });
    expect(lanes(last)).toEqual(["dev", "qa", "ops"]);
    movesOnlyOrder(COLUMN_LANES, d);
  });

  it("moves the layers of a lane that runs as layers as one block", () => {
    const d = go(LAYER_LANES, { op: "lane.move", ids: ["dev"], first: true });
    expect(lanes(d)).toEqual(["dev", "ops"]);
    expect(d.layers.map((l) => l.id)).toEqual(["b1", "b2", "a1", "a2", "c"]);
    const back = go(d, { op: "lane.move", ids: ["dev"], after: "ops" });
    expect(back.layers.map((l) => l.id)).toEqual(["a1", "a2", "b1", "b2", "c"]);
    movesOnlyOrder(LAYER_LANES, d);
  });

  it("moves a lane with no member in the lanes' order only", () => {
    const d = go(
      LAYER_LANES,
      { op: "lane.set", ids: ["qa"], label: "QA" },
      { op: "lane.move", ids: ["qa"], first: true },
    );
    expect(lanes(d)).toEqual(["qa", "ops", "dev"]);
    expect(d.layers.map((l) => l.id)).toEqual(["a1", "a2", "b1", "b2", "c"]);
  });

  it("refuses a move with no place, an unknown lane, or a lane placed by itself", () => {
    expect(refused(COLUMN_LANES, { op: "lane.move", ids: ["ops"] })[0]?.code).toBe("missing-field");
    expect(refused(COLUMN_LANES, { op: "lane.move", ids: ["ops"], before: "nope" })[0]?.code).toBe(
      "unknown-lane",
    );
    expect(refused(COLUMN_LANES, { op: "lane.move", ids: ["nope"], first: true })[0]?.code).toBe(
      "unknown-lane",
    );
    expect(refused(COLUMN_LANES, { op: "lane.move", ids: ["ops"], after: "ops" })[0]?.code).toBe(
      "bad-reference",
    );
  });
});

describe("diff of a lane's new order", () => {
  it("says a reorder of lanes as lane --move, and neither removes nor makes a lane for it", () => {
    for (const [a, b] of [
      [COLUMN_LANES, go(COLUMN_LANES, { op: "lane.move", ids: ["qa", "ops"], first: true })],
      [LAYER_LANES, go(LAYER_LANES, { op: "lane.move", ids: ["dev"], first: true })],
    ] as const) {
      const ops = replays(a, b);
      expect(ops.some((o) => o.op === "lane.move")).toBe(true);
      expect(ops.some((o) => o.op === "lane.remove" || (o.op === "lane.set" && "label" in o))).toBe(
        false,
      );
      replays(b, a);
    }
  });

  it("puts a new lane where it belongs among the others", () => {
    const b = go(
      COLUMN_LANES,
      { op: "lane.set", ids: ["sec"], label: "Sec" },
      { op: "lane.move", ids: ["sec"], after: "ops" },
      { op: "node.set", ids: ["w"], layer: "a", label: "W", after: "x", lane: "sec" },
    );
    expect(lanes(b)).toEqual(["ops", "sec", "dev", "qa"]);
    replays(COLUMN_LANES, b);
    replays(b, COLUMN_LANES);
  });
});
