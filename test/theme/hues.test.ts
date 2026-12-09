// The hues (DECISIONS.md, "Built-in hues are color values, and each stylesheet draws them its own way") and whether
// what a built-in stylesheet writes reads on what lies behind it.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { OpError } from "../../src/core/errors.ts";
import { layout } from "../../src/layout/index.ts";
import { COLORS, HUES } from "../../src/objects/file/color.ts";
import type { Diagram } from "../../src/objects/index.ts";
import { writeDiagram } from "../../src/objects/io.ts";
import { applyOps, readDiagram } from "../../src/pipeline/apply.ts";
import { renderSvg } from "../../src/render/index.ts";
import { createMeasurer } from "../../src/text/index.ts";
import { parseStylesheet, provideStylesheet, THEMES, type Theme } from "../../src/theme/themes.ts";

const m = await createMeasurer();
const BUILT_IN = Object.entries(THEMES);

/** A `#rrggbb` color's relative luminance, as WCAG 2 defines it. */
function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
    const c = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The contrast of two colors, from 1 to 21. */
function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** The least contrast WCAG 2 asks of small text (AA). */
const READS = 4.5;

describe("the hues of each built-in stylesheet", () => {
  it("are the values the owner kept", () => {
    const file = join(import.meta.dirname, "../../plan/evidence/hue-values.txt");
    const rows = readFileSync(file, "utf8")
      .split("\n")
      .map((line) => line.split(/\s+/))
      .filter(([name]) => (HUES as readonly string[]).includes(name ?? ""));
    expect(rows.map(([name]) => name)).toEqual([...HUES]);
    const drawn = HUES.map((hue) => [
      hue,
      ...["default", "dark", "print"].flatMap((name) => {
        const { fill, border, color } = (THEMES[name] as Theme).paint.hues[hue];
        return [fill, border, color];
      }),
    ]);
    expect(drawn).toEqual(rows);
  });

  it.each(BUILT_IN)("read on the ground of %s", (_name, { paint: P }) => {
    for (const hue of HUES) {
      const { fill, color } = P.hues[hue];
      expect(contrast(color, P.background), `${hue} text on the ground`).toBeGreaterThan(READS);
      expect(contrast(color, fill), `${hue} text on its own fill`).toBeGreaterThan(READS);
      expect(contrast(P.text.nodeLabel, fill), `a label on ${hue}`).toBeGreaterThan(READS);
      expect(contrast(P.text.nodeSublabel, fill), `a sublabel on ${hue}`).toBeGreaterThan(READS);
    }
  });
});

describe("the text of each built-in stylesheet", () => {
  it.each(BUILT_IN)("reads on what lies behind it in %s", (_name, { paint: P }) => {
    const pairs: [string, string, string][] = [
      ["title", P.text.title, P.background],
      ["subtitle", P.text.subtitle, P.background],
      ["note", P.text.note, P.background],
      ["text", P.text.text, P.background],
      ["legend", P.text.legend, P.legend.fill],
      ["group label", P.text.groupLabel, P.group.fill],
      ["group sublabel", P.text.groupLabelMuted, P.group.fill],
      ["lane label", P.text.laneLabel, P.lane.headFill],
      ["edge label", P.text.edgeLabel, P.edge.labelBackground.fill],
      ...Object.entries(P.node.kinds)
        .filter(([, k]) => !["dot", "ring", "small-diamond"].includes(k.shape))
        .flatMap(([id, k]): [string, string, string][] => [
          [`${id} label`, P.text.nodeLabel, k.fill],
          [`${id} sublabel`, P.text.nodeSublabel, k.fill],
        ]),
    ];
    for (const [what, ink, ground] of pairs) {
      expect(contrast(ink, ground), what).toBeGreaterThan(READS);
    }
  });
});

/** A diagram with a hue on a node, a group, an edge and a mark, drawn with a stylesheet. */
function drawn(stylesheet: string): { d: Diagram; svg: string } {
  const r = applyOps(null, [
    { op: "diagram.set", title: "T", stylesheet },
    { op: "type.set", ids: ["cold"], base: "service", fill: "#blue" },
    { op: "style.set", ids: ["late"], border: "#amber" },
    { op: "layer.set", ids: ["top", "low"] },
    { op: "group.set", ids: ["g"], label: "G", border: "#purple" },
    { op: "node.set", ids: ["a"], layer: "top", label: "A", fill: "#red", border: "#123456" },
    { op: "node.set", ids: ["b"], layer: "low", label: "B", type: "cold", style: "late" },
    { op: "node.set", ids: ["c"], layer: "low", label: "C", group: "g", last: true },
    { op: "edge.set", ids: ["a-b"], from: "a", to: "b", color: "#green" },
    { op: "mark.set", ids: ["a:top-left"], text: "P0", bg: "#gray", border: "#gray", fg: "#gray" },
  ]);
  if ("errors" in r) throw new Error(JSON.stringify(r.errors));
  return { d: r.diagram, svg: renderSvg(layout(r.diagram, m)) };
}

describe("a hue on an object", () => {
  it.each(BUILT_IN)("takes the shade of its attribute in %s", (name, { paint: P }) => {
    const { d, svg } = drawn(name);
    const { red, amber, green, blue, purple, gray } = P.hues;
    expect(svg).toContain(`fill="${red.fill}" stroke="#123456"`);
    expect(svg).toContain(`fill="${blue.fill}" stroke="${amber.border}"`);
    expect(svg).toContain(`fill="${P.group.fill}" stroke="${purple.border}"`);
    expect(svg).toContain(`stroke="${green.color}"`);
    expect(svg).toContain(`fill="${gray.fill}" stroke="${gray.border}"`);
    expect(svg).toMatch(new RegExp(`fill="${gray.color}"[^>]*>P0<`));
    for (const hue of HUES) expect(svg).not.toContain(`"#${hue}"`);
    // The file keeps the hue, so that another stylesheet draws it its own way.
    expect(writeDiagram(d)).toContain("fill: #red\n  border: #123456");
    expect(readDiagram(writeDiagram(d))).toEqual(d);
  });

  it("is refused under another name, with the colors there are and the one most likely meant", () => {
    const set = (fill: string) => {
      const r = applyOps(drawn("default").d, [{ op: "node.set", ids: ["a"], fill }]);
      return "errors" in r ? r.errors : [];
    };
    const refused = { code: "bad-value", field: "fill" };
    expect(set("red")).toMatchObject([
      { ...refused, facts: { allowed: COLORS, likely: ["#red"] } },
    ]);
    expect(set("#grey")).toMatchObject([{ ...refused, facts: { likely: ["#gray"] } }]);
    expect(set("#12345")).toMatchObject([refused]);
    expect(set("#abc")).toMatchObject([refused]);
  });
});

describe("a stylesheet of the agent's", () => {
  const sheet = (blocks: string) =>
    parseStylesheet(`<stylesheet> {\n  format: 1\n  base: dark\n}\n\n${blocks}\n`, "h.grafical");

  it("draws a hue its own way, and may name one in a type or a style", () => {
    const t = sheet(
      "<hue> red {\n  fill: #400000\n}\n\n<type> store {\n  fill: #red\n  border: #blue\n}\n\n<style> hot {\n  color: #red\n}",
    ) as Theme;
    const dark = (THEMES.dark as Theme).paint.hues;
    expect(t.paint.hues.red).toEqual({ ...dark.red, fill: "#400000" });
    expect(t.paint.node.kinds.store).toMatchObject({ fill: "#400000", stroke: dark.blue.border });
    provideStylesheet("h.grafical", t);
    expect(drawn("h.grafical").svg).toContain('fill="#400000" stroke="#123456"');
  });

  it("adds no hue, and gives each shade as #rrggbb", () => {
    const refused = (blocks: string) => (sheet(blocks) as OpError[]).map((e) => [e.code, e.field]);
    expect(refused("<hue> pink {\n  fill: #ffeeee\n}")).toEqual([["bad-stylesheet", "hue pink"]]);
    expect(refused("<hue> red {\n  fill: #blue\n}")).toEqual([["bad-stylesheet", "hue red.fill"]]);
  });
});
