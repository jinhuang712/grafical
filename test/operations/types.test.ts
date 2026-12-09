// A type of the diagram's own is a sort of one kind of object (DECISIONS.md, "A type holds attributes", "A type
// sets a shape and a dash, and one object cannot change them"): it keeps the sort it was made for, and only a node's type chooses a shape.

import { describe, expect, it } from "vitest";
import { layout } from "../../src/layout/index.ts";
import { builtInType } from "../../src/objects/classes/type.ts";
import type { Diagram } from "../../src/objects/index.ts";
import { writeGrafical } from "../../src/objects/io.ts";
import { readDiagram } from "../../src/pipeline/apply.ts";
import { renderSvg } from "../../src/render/index.ts";
import { createMeasurer } from "../../src/text/index.ts";
import { PAINT } from "../../src/theme/themes.ts";
import { go, refused } from "../fixtures/apply.ts";
import { row } from "../fixtures/build.ts";

const m = await createMeasurer();

/** The built-in type an object's type starts from, a group's default when it states none. */
const builtIn = (d: Diagram, o: { type?: string } | undefined) =>
  builtInType(d.types, o?.type ?? "group");

// A node of the type db above a node it sends an event of the type ev to.
const BASE = go(
  null,
  { op: "diagram.set", title: "t" },
  { op: "layer.set", ids: ["top", "bot"] },
  { op: "type.set", ids: ["db"], base: "store" },
  { op: "type.set", ids: ["ev"], base: "async" },
  { op: "node.set", ids: ["a"], layer: "top", label: "A", type: "db" },
  { op: "node.set", ids: ["b"], layer: "bot", label: "B" },
  { op: "edge.set", ids: ["a-b"], from: "a", to: "b", type: "ev" },
);

describe("a type of one's own", () => {
  it("keeps the sort of object it was made for", () => {
    const toEdge = refused(BASE, { op: "type.set", ids: ["db"], base: "async" });
    expect(toEdge[0]).toMatchObject({ code: "unknown-type", field: "base", found: "async" });
    const toNode = refused(BASE, { op: "type.set", ids: ["ev"], base: "store" });
    expect(toNode[0]).toMatchObject({ code: "unknown-type", field: "base", found: "store" });
    // A base of its own sort is fine.
    const d = go(BASE, { op: "type.set", ids: ["db"], base: "queue" });
    expect(builtIn(d, row(d, 0)[0])).toBe("queue");
  });

  it("chooses a shape only for a node", () => {
    expect(refused(BASE, { op: "type.set", ids: ["ev"], shape: "pill" })[0]).toMatchObject({
      code: "unknown-field",
      field: "shape",
    });
    expect(
      refused(BASE, { op: "type.set", ids: ["ev2"], base: "call", shape: "pill" }),
    ).toHaveLength(1);
    // The node keeps the built-in type its own type starts from, whatever shape that type chooses.
    const d = go(BASE, { op: "type.set", ids: ["db"], shape: "pill" });
    expect(builtIn(d, row(d, 0)[0])).toBe("store");
    const again = readDiagram(writeGrafical(d)) as Diagram;
    expect(builtIn(again, row(again, 0)[0])).toBe("store");
  });

  it("draws the shape it chooses in the paint and the dash of its base", () => {
    const drawn = (base: string, shape: string) => {
      const d = go(BASE, { op: "type.set", ids: ["db"], base, shape });
      return layout(d, m).nodes.find((n) => n.id === "a");
    };
    const { store, external, state } = PAINT.node.kinds;
    expect(drawn("store", "pill")).toMatchObject({
      shape: "pill",
      paint: { fill: store?.fill, stroke: store?.stroke },
    });
    expect(drawn("external", "cylinder")).toMatchObject({
      shape: "cylinder",
      paint: { fill: external?.fill, stroke: external?.stroke, dash: external?.dash },
    });
    // A box's corners take the radius its base states.
    expect(drawn("state", "box")?.paint).toEqual({
      fill: state?.fill,
      stroke: state?.stroke,
      radius: state?.radius,
    });
    // A type that chooses no shape draws its base's, and one made from it draws the shape that one chose.
    expect(drawn("store", "pill")?.shape).toBe("pill");
    const sub = go(
      BASE,
      { op: "type.set", ids: ["db"], shape: "diamond" },
      { op: "type.set", ids: ["hot"], base: "db", border: "#cc0000" },
      { op: "node.set", ids: ["a"], type: "hot" },
    );
    expect(layout(sub, m).nodes.find((n) => n.id === "a")).toMatchObject({
      kind: "store",
      shape: "diamond",
      paint: { fill: store?.fill },
    });
  });

  it("draws a cylinder's dash, and refuses a dash on a dot or a ring", () => {
    const d = go(BASE, { op: "type.set", ids: ["db"], base: "external", shape: "cylinder" });
    const dash = PAINT.node.kinds.external?.dash;
    const paths = renderSvg(layout(d, m)).match(/<path [^>]*stroke-dasharray="[^"]*"/g) ?? [];
    expect(paths.filter((x) => x.includes(`stroke-dasharray="${dash}"`))).toHaveLength(2);
    // A dot and a ring would have dropped the dash their base gives them.
    for (const shape of ["dot", "ring"]) {
      expect(
        refused(BASE, { op: "type.set", ids: ["db"], base: "external", shape })[0],
      ).toMatchObject({ code: "solid-shape", field: "type db.dash", facts: { type: "db", shape } });
    }
    expect(
      refused(BASE, { op: "type.set", ids: ["start"], base: "initial", dash: "4 3" })[0],
    ).toMatchObject({ code: "solid-shape", field: "type start.dash", found: "4 3" });
  });

  it("leaves a file that reads back as it was written", () => {
    const d = go(BASE, { op: "type.set", ids: ["db"], base: "queue" });
    const again = readDiagram(writeGrafical(d));
    expect(Array.isArray(again)).toBe(false);
  });
});

describe('a type\'s radius, dash and head (DECISIONS.md, "The file and the model in the code are one thing in two forms")', () => {
  const typeOf = (d: Diagram, id: string) => d.types?.find((t) => t.id === id);
  const svg = (d: Diagram) => renderSvg(layout(d, m));

  it("are set, written as the built-in stylesheets write them, and read back", () => {
    const d = go(
      BASE,
      { op: "type.set", ids: ["db"], radius: "14", dash: "2 3" },
      { op: "type.set", ids: ["wire"], base: "link", head: "on", dash: "4 3" },
    );
    expect(typeOf(d, "db")).toMatchObject({ radius: 14, dash: "2 3" });
    expect(typeOf(d, "wire")).toMatchObject({ head: "on", dash: "4 3" });
    const text = writeGrafical(d);
    expect(text).toContain('<type> db {\n  base: @store\n  radius: 14\n  dash: "2 3"\n}');
    expect(text).toContain('<type> wire {\n  base: @link\n  dash: "4 3"\n  head: on\n}');
    const again = readDiagram(text) as Diagram;
    expect(writeGrafical(again)).toBe(text);
  });

  it("give the value back to the chain with -", () => {
    const d = go(
      BASE,
      { op: "type.set", ids: ["db"], radius: "14", dash: "2 3" },
      { op: "type.set", ids: ["ev"], head: "off" },
      { op: "type.set", ids: ["db"], radius: "-", dash: "-" },
      { op: "type.set", ids: ["ev"], head: "-" },
    );
    expect(typeOf(d, "db")).toEqual({ id: "db", base: "store" });
    expect(typeOf(d, "ev")).toEqual({ id: "ev", base: "async" });
  });

  it("are refused where the stylesheet refuses the value, or where they do not fit the type's sort", () => {
    const code = (op: object) => refused(BASE, { op: "type.set", ...op })[0];
    expect(code({ ids: ["db"], radius: "99" })).toMatchObject({
      code: "bad-value",
      field: "radius",
    });
    expect(code({ ids: ["db"], dash: "dashed" })).toMatchObject({ code: "invalid", field: "dash" });
    expect(code({ ids: ["ev"], head: "maybe" })).toMatchObject({
      code: "bad-value",
      field: "head",
    });
    expect(code({ ids: ["db"], shape: "round" })).toMatchObject({
      code: "bad-value",
      field: "shape",
    });
    expect(code({ ids: ["ev"], radius: "4" })).toMatchObject({
      code: "unknown-field",
      field: "radius",
    });
    expect(code({ ids: ["db"], head: "on" })).toMatchObject({
      code: "unknown-field",
      field: "head",
    });
  });

  it("are refused in a file where they do not fit the type's sort", () => {
    const text = writeGrafical(BASE)
      .replace("<type> db {\n  base: @store\n", "<type> db {\n  base: @store\n  head: off\n")
      .replace("<type> ev {\n  base: @async\n", "<type> ev {\n  base: @async\n  shape: pill\n");
    expect(readDiagram(text)).toEqual([
      {
        code: "unknown-field",
        index: 0,
        field: "type db.head",
        found: "head",
        facts: {
          allowed: ["base", "shape", "radius", "dash", "fill", "border", "border-width", "color"],
        },
      },
      {
        code: "unknown-field",
        index: 0,
        field: "type ev.shape",
        found: "shape",
        facts: { allowed: ["base", "dash", "head", "fill", "border", "border-width", "color"] },
      },
    ]);
  });

  it("draw a box's corners in the radius the type states", () => {
    const d = go(BASE, { op: "type.set", ids: ["db"], shape: "box", radius: "16" });
    expect(layout(d, m).nodes.find((n) => n.id === "a")?.paint.radius).toBe(16);
    expect(svg(d)).toContain('rx="16"');
    expect(svg(go(BASE, { op: "type.set", ids: ["db"], shape: "box" }))).not.toContain('rx="16"');
  });

  it("draw a head on a type based on one with none, and none where the type says off", () => {
    const linked = go(
      BASE,
      { op: "type.set", ids: ["wire"], base: "link" },
      { op: "edge.set", ids: ["a-b"], type: "wire" },
    );
    const heads = (d: Diagram) => svg(d).split("<path").length;
    const on = go(linked, { op: "type.set", ids: ["wire"], head: "on" });
    expect(heads(on)).toBe(heads(linked) + 1);
    const off = go(BASE, { op: "type.set", ids: ["ev"], head: "off" });
    expect(heads(off)).toBe(heads(BASE) - 1);
    // An edge of a type with no head takes no arrowhead at its start either.
    expect(refused(off, { op: "edge.set", ids: ["a-b"], both: "on" })[0]).toMatchObject({
      code: "both-on-link",
      facts: { type: "ev" },
    });
    expect(refused(on, { op: "edge.set", ids: ["a-b"], both: "on" })).toEqual([]);
  });

  it("are refused where they leave an edge with two heads on a type with none", () => {
    const both = go(BASE, { op: "edge.set", ids: ["a-b"], both: "on" });
    expect(refused(both, { op: "type.set", ids: ["ev"], head: "off" })[0]).toMatchObject({
      code: "both-on-link",
      field: "head",
      found: "off",
      facts: { edge: "a-b", type: "ev" },
    });
    expect(refused(both, { op: "type.set", ids: ["ev"], base: "link" })[0]).toMatchObject({
      code: "both-on-link",
      field: "base",
      found: "link",
      facts: { edge: "a-b", type: "ev" },
    });
    expect(refused(both, { op: "type.set", ids: ["ev"], dash: "2 2" })).toEqual([]);
  });

  it("draw a line, a border and a frame in the dash the type states", () => {
    const d = go(
      BASE,
      { op: "type.set", ids: ["ev"], dash: "2 3" },
      { op: "type.set", ids: ["db"], shape: "box", dash: "7 1" },
      { op: "type.set", ids: ["zone"], base: "group", dash: "9 2" },
      { op: "group.set", ids: ["sys"], label: "System", type: "zone" },
      { op: "node.set", ids: ["a"], group: "sys" },
    );
    const drawn = svg(d);
    for (const dash of ["2 3", "7 1", "9 2"]) {
      expect(drawn).toContain(`stroke-dasharray="${dash}"`);
    }
  });
});

describe('a group\'s type (DECISIONS.md, "A type sets a shape and a dash, and one object cannot change them")', () => {
  const grouped = go(
    BASE,
    { op: "group.set", ids: ["sys"], label: "System" },
    { op: "node.set", ids: ["a"], group: "sys" },
  );
  const sys = (d: Diagram) => d.groups?.find((g) => g.id === "sys");

  it("is group unless stated, and a group of the built-in type writes none", () => {
    expect(sys(grouped)?.type).toBeUndefined();
    expect(writeGrafical(grouped)).not.toMatch(/<group> sys \{\n {2}type:/);
    const d = go(grouped, { op: "group.set", ids: ["sys"], type: "boundary" });
    expect(sys(d)?.type).toBe("boundary");
    expect(writeGrafical(d)).toMatch(/<group> sys \{\n {2}type: @boundary\n/);
    expect(sys(go(d, { op: "group.set", ids: ["sys"], type: "group" }))?.type).toBeUndefined();
  });

  it("reads back from the file as it was written", () => {
    const d = go(
      grouped,
      { op: "type.set", ids: ["zone"], base: "boundary", border: "#9aa1ab" },
      { op: "group.set", ids: ["sys"], type: "zone" },
    );
    const text = writeGrafical(d);
    const again = readDiagram(text);
    if (Array.isArray(again)) throw new Error(JSON.stringify(again));
    expect(sys(again)).toMatchObject({ type: "zone" });
    expect(builtIn(again, sys(again))).toBe("boundary");
    expect(writeGrafical(again)).toBe(text);
  });

  it("may be one of the diagram's own, which reaches every group of it", () => {
    const d = go(
      grouped,
      { op: "type.set", ids: ["zone"], base: "group" },
      { op: "group.set", ids: ["sys"], type: "zone" },
    );
    expect(sys(d)).toMatchObject({ type: "zone" });
    expect(builtIn(d, sys(d))).toBe("group");
    // A change to the type reaches the group, and so does taking the type away.
    const dashed = go(d, { op: "type.set", ids: ["zone"], base: "boundary" });
    expect(builtIn(dashed, sys(dashed))).toBe("boundary");
    const gone = go(dashed, { op: "type.remove", ids: ["zone"] });
    expect(sys(gone)?.type).toBe("boundary");
  });

  it("refuses a type of another sort, and names the group's", () => {
    const own = go(grouped, { op: "type.set", ids: ["zone"], base: "boundary" });
    expect(refused(own, { op: "group.set", ids: ["sys"], type: "db" })[0]).toMatchObject({
      code: "unknown-type",
      found: "db",
      facts: { allowed: ["group", "boundary", "zone"] },
    });
    expect(refused(own, { op: "group.set", ids: ["sys"], type: "dashed" })[0]).toMatchObject({
      code: "unknown-type",
      facts: { likely: ["boundary"] },
    });
    expect(refused(own, { op: "node.set", ids: ["a"], type: "zone" })[0]?.code).toBe(
      "unknown-type",
    );
    expect(refused(own, { op: "type.set", ids: ["zone"], base: "store" })[0]?.code).toBe(
      "unknown-type",
    );
    expect(refused(own, { op: "type.set", ids: ["zone"], shape: "pill" })[0]?.code).toBe(
      "unknown-field",
    );
  });

  it("goes back to the kind that draws it with -", () => {
    const d = go(
      grouped,
      { op: "type.set", ids: ["zone"], base: "boundary" },
      { op: "group.set", ids: ["sys"], type: "zone" },
      { op: "group.set", ids: ["sys"], type: "-" },
    );
    expect(sys(d)?.type).toBe("boundary");
  });

  it("stays with a copy of the group", () => {
    const d = go(
      grouped,
      { op: "group.set", ids: ["sys"], type: "boundary" },
      { op: "group.copy", id: "sys", into: "sys2", label: "System 2", suffix: "-2", after: "sys" },
    );
    expect(d.groups?.find((g) => g.id === "sys2")?.type).toBe("boundary");
  });
});
