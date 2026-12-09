import { describe, expect, it } from "vitest";
import { PAGES } from "../../src/cli/help.ts";
import type { OpError } from "../../src/core/errors.ts";
import { layout } from "../../src/layout/index.ts";
import { stylesheetProblem } from "../../src/objects/file/fields.ts";
import type { Diagram } from "../../src/objects/index.ts";
import { writeDiagram } from "../../src/objects/io.ts";
import { applyOps, LOADED, readDiagram } from "../../src/pipeline/apply.ts";
import { renderSvg } from "../../src/render/index.ts";
import { createMeasurer } from "../../src/text/index.ts";
import { edgeTypes, groupTypes, hasHead, lineOf, typeValue } from "../../src/theme/paint.ts";
import {
  PAINT,
  parseStylesheet,
  provideStylesheet,
  THEMES,
  type Theme,
  themeOf,
} from "../../src/theme/themes.ts";
import { catalogSyncGrouped } from "../fixtures/diagrams.ts";

const m = await createMeasurer();

const SHEET = `<stylesheet> {
  format: 1
  base: dark
}

<type> group {
  fill: #102030
}

<type> async {
  dash: "2 2"
}

<type> title {
  text-size: 24
}
`;

describe('stylesheets (DECISIONS.md, "A stylesheet is a .grafical file, and the built-in ones form a library")', () => {
  it("start from a base theme and override any value", () => {
    const t = parseStylesheet(SHEET, "brand.grafical") as Theme;
    expect(Array.isArray(t)).toBe(false);
    expect(t.paint.group.fill).toBe("#102030");
    expect(t.paint.group.stroke).toBe(THEMES.dark?.paint.group.stroke);
    expect(t.paint.edge.kinds.async?.dash).toBe("2 2");
    expect(t.type.title.size).toBe(24);
    expect(t.type.title.weight).toBe(600);
  });

  it('dash a boundary in every built-in theme, and let a stylesheet change its dash (DECISIONS.md, "A type sets a shape and a dash, and one object cannot change them")', () => {
    for (const name of ["default", "dark", "print"]) {
      expect(THEMES[name]?.paint.group.kinds.boundary?.dash, name).toBe(
        PAINT.group.kinds.boundary?.dash,
      );
    }
    expect(PAINT.group.kinds.boundary?.dash).toBeTruthy();
    const t = parseStylesheet(
      `<stylesheet> {\n  format: 1\n}\n\n<type> boundary {\n  dash: "2 2"\n}\n`,
      "x.grafical",
    ) as Theme;
    expect(t.paint.group.kinds.boundary?.dash).toBe("2 2");
    const fill = parseStylesheet(
      `<stylesheet> {\n  format: 1\n}\n\n<type> boundary {\n  fill: #000000\n}\n`,
      "x.grafical",
    );
    expect(Array.isArray(fill)).toBe(true);
  });

  it("start from default when they name no base", () => {
    const t = parseStylesheet("<stylesheet> {\n  format: 1\n}\n", "x.grafical") as Theme;
    expect(t.paint).toEqual(THEMES.default?.paint);
  });

  it("refuse unknown blocks and attributes, bad colours and weights the fonts lack", () => {
    const errors = parseStylesheet(
      `<stylesheet> {
  format: 1
}

<type> group {
  fill: red
  shade: #000000
}

<type> call {
  dash: "3 3"
}

<type> title {
  text-weight: 700
}

<type> widget {
  fill: #000000
}
`,
      "x.grafical",
    ) as OpError[];
    expect(Array.isArray(errors)).toBe(true);
    expect(errors.every((e) => e.code === "bad-stylesheet")).toBe(true);
    const at = (field: string) => errors.find((e) => e.field === field);
    expect(at("type group.fill")?.found).toBe("red");
    expect(at("type group.shade")).toBeDefined();
    expect(at("type call.dash")).toBeDefined();
    expect(at("type title.text-weight")?.found).toBe("700");
    expect(at("type widget")).toBeDefined();
  });

  it("bound a border as a type or a style of the diagram's own is bounded, at 8 px", () => {
    const sheet = (block: string) =>
      parseStylesheet(`<stylesheet> {\n  format: 1\n}\n\n${block}\n`, "x.grafical");
    expect((sheet("<type> node {\n  border-width: 8\n}") as Theme).paint.node.strokeWidth).toBe(8);
    const refused = (block: string) => (sheet(block) as OpError[]).map((e) => [e.code, e.field]);
    expect(refused("<type> node {\n  border-width: 30\n}")).toEqual([
      ["bad-stylesheet", "type node.border-width"],
    ]);
    expect(refused("<type> group {\n  border-width: 30\n}")).toEqual([
      ["bad-stylesheet", "type group.border-width"],
    ]);
  });

  it('declare each type of node by its shape in the built-in ones only (DECISIONS.md, "The code is cut by five concepts: element, shape, class, theme and layout")', () => {
    for (const name of Object.keys(THEMES)) {
      const kinds = (THEMES[name] as Theme).paint.node.kinds;
      expect(Object.keys(kinds), name).toEqual(Object.keys(PAINT.node.kinds));
      for (const [id, k] of Object.entries(kinds)) expect(k.shape, `${name} ${id}`).toBeDefined();
    }
    expect(PAINT.node.kinds.store?.shape).toBe("cylinder");
    const sheet = (block: string) =>
      parseStylesheet(`<stylesheet> {\n  format: 1\n}\n\n${block}\n`, "x.grafical");
    // A stylesheet of the agent's changes a type's paint and the radius of any type's corners.
    const own = sheet("<type> state {\n  radius: 20\n  fill: #eeeeff\n}") as Theme;
    expect(own.paint.node.kinds.state).toMatchObject({ shape: "box", radius: 20 });
    const square = sheet("<type> service {\n  radius: 10\n}") as Theme;
    expect(square.paint.node.kinds.service).toMatchObject({ shape: "box", radius: 10 });
    // It adds no type and gives none another shape.
    const refused = (block: string) => (sheet(block) as OpError[]).map((e) => [e.code, e.field]);
    expect(refused("<type> blob {\n  fill: #ffffff\n}")).toEqual([["bad-stylesheet", "type blob"]]);
    expect(refused("<type> store {\n  shape: box\n}")).toEqual([
      ["bad-stylesheet", "type store.shape"],
    ]);
  });

  it('declare each type of edge and of group by its base in the built-in ones only (DECISIONS.md, "The code is cut by five concepts: element, shape, class, theme and layout")', () => {
    for (const name of Object.keys(THEMES)) {
      const P = (THEMES[name] as Theme).paint;
      expect(edgeTypes(P), name).toEqual(edgeTypes(PAINT));
      expect(groupTypes(P), name).toEqual(groupTypes(PAINT));
    }
    expect(edgeTypes(PAINT)).toEqual(["call", "async", "data", "link", "optional"]);
    expect(groupTypes(PAINT)).toEqual(["group", "boundary"]);
    expect(edgeTypes(PAINT).filter((k) => !hasHead(PAINT, undefined, k))).toEqual(["link"]);
    expect(typeValue(PAINT, undefined, "boundary", "dash")).toBe("6 4");
    expect(typeValue(PAINT, undefined, "group", "dash")).toBeUndefined();
    // Solid types draw one line, a dashed type draws its own, and a type with no head draws a plain one.
    expect(lineOf(PAINT, undefined, "call")).toBe(lineOf(PAINT, undefined, "data"));
    const lines = ["call", "async", "link", "optional"].map((k) => lineOf(PAINT, undefined, k));
    expect(new Set(lines).size).toBe(4);
    const sheet = (block: string) =>
      parseStylesheet(`<stylesheet> {\n  format: 1\n}\n\n${block}\n`, "x.grafical");
    // A stylesheet of the agent's changes a type's color, and a dashed type's dash.
    const own = sheet('<type> optional {\n  color: #112233\n  dash: "2 2"\n}') as Theme;
    expect(own.paint.edge.kinds.optional).toEqual({ stroke: "#112233", dash: "2 2" });
    // It adds no type, writes no base, head or shape, and dashes no solid type.
    const refused = (block: string) => (sheet(block) as OpError[]).map((e) => [e.code, e.field]);
    expect(refused("<type> wire {\n  base: @edge\n}")).toEqual([["bad-stylesheet", "type wire"]]);
    expect(refused("<type> call {\n  base: @edge\n}")).toEqual([
      ["bad-stylesheet", "type call.base"],
    ]);
    expect(refused("<type> link {\n  head: off\n}")).toEqual([
      ["bad-stylesheet", "type link.head"],
    ]);
    expect(refused("<type> boundary {\n  shape: box\n}")).toEqual([
      ["bad-stylesheet", "type boundary.shape"],
    ]);
    expect(refused('<type> data {\n  dash: "2 2"\n}')).toEqual([
      ["bad-stylesheet", "type data.dash"],
    ]);
  });

  it("refuse a base that is no built-in theme", () => {
    const errors = parseStylesheet("<stylesheet> {\n  format: 1\n  base: neon\n}\n", "x.grafical");
    expect((errors as OpError[])[0]).toMatchObject({
      code: "bad-stylesheet",
      field: "stylesheet.base",
    });
  });

  it('tell nested frames apart by alternating fills or by shades, and nothing else (DECISIONS.md, "Every layered diagram type")', () => {
    const sheet = (nesting: string) =>
      parseStylesheet(
        `<stylesheet> {\n  format: 1\n}\n\n<type> group {\n  nesting: ${nesting}\n}\n`,
        "x.grafical",
      );
    expect((sheet("shade") as Theme).paint.nesting).toBe("shade");
    expect((sheet("stripes") as OpError[])[0]).toMatchObject({
      code: "bad-stylesheet",
      field: "type group.nesting",
      found: "stripes",
    });
    expect(THEMES.default?.paint.nesting).toBe("alternate");
  });

  it("a diagram names a built-in theme or a stylesheet beside it", () => {
    expect(stylesheetProblem("dark", LOADED.builtIn)).toBeUndefined();
    expect(stylesheetProblem("brand.grafical", LOADED.builtIn)).toBeUndefined();
    expect(stylesheetProblem("styles/brand.grafical", LOADED.builtIn)).toBeUndefined();
    expect(stylesheetProblem("neon", LOADED.builtIn)).toBe("bad-value");
    // A word every object answers to names no stylesheet.
    expect(stylesheetProblem("constructor", LOADED.builtIn)).toBe("bad-value");
    expect(stylesheetProblem("../looks/brand.grafical", LOADED.builtIn)).toBeUndefined();
  });

  it("the example in library's help is a stylesheet", () => {
    const after = PAGES.library?.after ?? "";
    const from = after.indexOf("  <stylesheet> {");
    const to = after.indexOf("\nIts blocks:");
    const text = after
      .slice(from, to)
      .split("\n")
      .map((l) => l.slice(2))
      .join("\n");
    const t = parseStylesheet(text, "x.grafical") as Theme;
    expect(Array.isArray(t)).toBe(false);
    expect(t.paint.edge.weights.critical).toBe(6);
  });

  it("each built-in theme says what it looks like", () => {
    expect(Object.keys(THEMES).sort()).toEqual(["dark", "default", "print"]);
    expect(Object.values(THEMES).every((t) => (t.about ?? "").length > 0)).toBe(true);
  });
});

describe("a themed diagram", () => {
  const styled = (style: string): Diagram => {
    const r = applyOps(catalogSyncGrouped, [{ op: "diagram.set", stylesheet: style }]);
    if ("errors" in r) throw new Error(JSON.stringify(r.errors));
    return r.diagram;
  };

  it("round-trips its style and draws with the theme's paint", () => {
    const d = styled("dark");
    const text = writeDiagram(d);
    expect(text).toMatch(/stylesheet: "dark"\n}/);
    expect(writeDiagram(readDiagram(text) as Diagram)).toBe(text);
    const svg = renderSvg(layout(d, m));
    expect(svg).toContain(`fill="${THEMES.dark?.paint.background}"`);
    expect(svg).not.toContain(`fill="${PAINT.group.fill}"`);
  });

  it("lays out with the stylesheet's type sizes", () => {
    provideStylesheet("brand.grafical", parseStylesheet(SHEET, "brand.grafical") as Theme);
    const d = styled("brand.grafical");
    expect(themeOf(d).name).toBe("brand.grafical");
    const plain = layout(catalogSyncGrouped, m);
    const big = layout(d, m);
    expect(big.title.bbox.h).toBeGreaterThan(plain.title.bbox.h);
    expect(big.nodes[0]?.rect.y).toBeGreaterThan(plain.nodes[0]?.rect.y ?? 0);
  });

  it("the default theme draws exactly as before: no paint in the scene", () => {
    expect(layout(catalogSyncGrouped, m).paint).toBeUndefined();
  });

  it("refuses a style that is neither a theme nor a stylesheet file", () => {
    const r = applyOps(catalogSyncGrouped, [{ op: "diagram.set", stylesheet: "neon" }]);
    expect("errors" in r && r.errors[0]?.code).toBe("bad-value");
  });
});
