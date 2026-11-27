// The words of a problem (specs/decisions, "Refusals say what happened and which commands can change it"): one short
// sentence per code, and next names real commands only, in the order the help lists them.

import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { CODES, DESCRIPTIONS } from "../../src/cli/codes.ts";
import { defectBlock, errorBlock, NEXT, nextOf } from "../../src/cli/problems.ts";
import { surfaceName } from "../../src/cli/surface.ts";
import type { Diagram } from "../../src/objects/index.ts";
import type { Op } from "../../src/operations/ops.ts";
import { applyOps, validateDiagram } from "../../src/pipeline/apply.ts";
import { commandOrder } from "./commands.ts";

/** Every list of commands NEXT holds, with the code and variant it is for. */
function lists(): [string, readonly string[]][] {
  return Object.entries(NEXT).flatMap(([code, n]) =>
    Array.isArray(n)
      ? [[code, n] as [string, readonly string[]]]
      : Object.entries(n as Record<string, readonly string[]>).map(
          ([v, x]) => [`${code} ${v}`, x] as [string, readonly string[]],
        ),
  );
}

describe("problems", () => {
  it("each code has one short sentence that says what happened", () => {
    expect(Object.keys(DESCRIPTIONS).sort()).toEqual([...CODES].sort());
    for (const [code, text] of Object.entries(DESCRIPTIONS)) {
      expect(text, code).toMatch(/^[A-Za-z].*\.$/);
      // One sentence: no full stop inside it, and short enough to read at a glance.
      expect(text.slice(0, -1), code).not.toMatch(/\.\s/);
      expect(text.length, code).toBeLessThanOrEqual(140);
    }
  });

  it("a bar that would cover a group's title names the commands that move the title or the layer", () => {
    expect(nextOf("bar-in-group", { layer: "mid", group: "sys" })).toEqual([
      "layer --move",
      "node --move",
      "label --set",
    ]);
  });

  // Found by review on 2026-10-18: a node leaving its layer that keeps an alignment was refused with only node move.
  it("a node being attached names the commands that take away its alignment, column or lane", () => {
    const read = (text: string) => {
      const d = validateDiagram(parse(text));
      if (Array.isArray(d)) throw new Error(JSON.stringify(d));
      return d;
    };
    const rows = `layers:
  - {id: top}
  - {id: low}
nodes:
  - {id: web, text: Web, layer: top}
  - {id: api, text: API, layer: top}
  - {id: db, text: DB, align: web, lane: ops, layer: low}
  - {id: cache, text: Cache, column: left, layer: low}
edges: []
`;
    const laned = read(`format: 1
title: attached
lanes:
  - {id: ops}
labels:
  - {on: top, text: Top}
  - {on: low, text: Low}
  - {on: ops, text: Ops}
${rows.replace(", column: left", "")}`);
    const columned = read(`format: 1
title: attached
columns:
  - {id: left}
labels:
  - {on: top, text: Top}
  - {on: low, text: Low}
${rows.replace(", lane: ops", "")}`);
    const next = (d: Diagram, op: Op) => {
      const r = applyOps(d, [op]);
      if (!("errors" in r)) throw new Error(JSON.stringify(op));
      return r.errors
        .filter((e) => e.code === "conflicting-position")
        .map((e) => `${e.field}: ${errorBlock(e).next.join(", ")}`);
    };
    expect(next(laned, { op: "node.move", ids: ["db"], attach: "api", side: "bottom" })).toEqual([
      "attach,align: node --set, node --move",
      "attach,lane: node --set, node --move",
    ]);
    expect(
      next(columned, { op: "node.move", ids: ["cache"], attach: "web", side: "bottom" }),
    ).toEqual(["attach,column: node --set, node --move"]);
  });

  // Found by review on 2026-10-18: a defect's ids were lists even of one, an error's and a warning's not.
  it("give a key for one thing one value, and a key for several a list, even of one", () => {
    const kinds = new Map([
      ["a", "node"],
      ["b", "node"],
      ["e", "edge"],
    ]);
    expect(
      defectBlock({ code: "node-overlap", owner: "engine", elements: ["a", "b"], facts: {} }, kinds)
        .detail,
    ).toEqual({ owner: "engine", nodes: ["a", "b"] });
    expect(
      defectBlock(
        { code: "edge-through-node", owner: "engine", elements: ["e", "a"], facts: {} },
        kinds,
      ).detail,
    ).toEqual({ owner: "engine", node: "a", edge: "e" });
  });

  // Found by review on 2026-10-18: an unknown weight named only diagram style, then edge weight for a legend's too.
  it("an unknown weight names the commands that set the edge's weight, or the legend's", () => {
    expect(nextOf("unknown-weight", { edge: "a-b", allowed: ["thin"] })).toEqual([
      "diagram --set",
      "edge --set",
    ]);
    expect(nextOf("unknown-weight", { edges: ["a-b"], allowed: ["thin"] })).toEqual([
      "diagram --set",
      "edge --set",
    ]);
    expect(nextOf("unknown-weight", { allowed: ["thin"] }, "legend.weights")).toEqual([
      "diagram --set",
      "legend --set",
    ]);
  });

  it("next names real commands only, in the order the help lists them", () => {
    expect(Object.keys(NEXT).sort()).toEqual([...CODES].sort());
    const order = commandOrder();
    for (const [at, inner] of lists()) {
      const names = inner.map(surfaceName);
      for (const name of names) expect(order, `${at}: ${name}`).toContain(name);
      const places = names.map((x) => order.indexOf(x));
      expect(places, at).toEqual([...places].sort((a, b) => a - b));
    }
  });
});
