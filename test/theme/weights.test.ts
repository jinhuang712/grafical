import { describe, expect, it } from "vitest";
import type { OpError } from "../../src/core/errors.ts";
import { layout } from "../../src/layout/index.ts";
import type { Diagram } from "../../src/objects/index.ts";
import { writeDiagram } from "../../src/objects/io.ts";
import { diffDiagrams } from "../../src/operations/diff/index.ts";
import { parseOp } from "../../src/operations/ops.ts";
import { applyOps, readDiagram } from "../../src/pipeline/apply.ts";
import { renderSvg } from "../../src/render/index.ts";
import { createMeasurer } from "../../src/text/index.ts";
import { edgeWidth, strokeLook } from "../../src/theme/paint.ts";
import {
  PAINT,
  parseStylesheet,
  provideStylesheet,
  type Theme,
  unknownWeights,
} from "../../src/theme/themes.ts";
import { fail, ok } from "../fixtures/apply.ts";
import { catalogSyncGrouped as fx } from "../fixtures/diagrams.ts";

const m = await createMeasurer();

const EDGE = "pipelines-mongo";
const OTHER = "service-mongo";

const edge = (d: Diagram, id: string) => d.edges.find((e) => e.id === id);
const widthOf = (d: Diagram, id: string) => layout(d, m).edges.find((e) => e.id === id)?.width;

describe('edge weights (DECISIONS.md, "Edge weights")', () => {
  it("a level or a width sets how thick an edge is drawn; thin is the default", () => {
    const d = ok(fx, [
      { op: "edge.set", ids: [EDGE], weight: "heavy" },
      { op: "edge.set", ids: [OTHER], weight: "3.5" },
    ]);
    expect(edge(d, EDGE)?.weight).toBe("heavy");
    expect(widthOf(d, EDGE)).toBe(4);
    expect(widthOf(d, OTHER)).toBe(3.5);
    expect(widthOf(fx, EDGE)).toBeUndefined();
    const text = writeDiagram(d);
    expect(text).toContain("weight: heavy");
    expect(text).toContain("weight: 3.5");
    expect(writeDiagram(readDiagram(text) as Diagram)).toBe(text);
  });

  it("without a weight, or at thin, the edge is thin again", () => {
    const heavy = ok(fx, [{ op: "edge.set", ids: [EDGE], weight: "heavy" }]);
    expect(
      edge(ok(heavy, [{ op: "edge.set", ids: [EDGE], weight: "-" }]), EDGE)?.weight,
    ).toBeUndefined();
    const thin = ok(heavy, [{ op: "edge.set", ids: [EDGE], weight: "thin" }]);
    expect(writeDiagram(thin)).toBe(writeDiagram(fx));
  });

  it("refuses an unknown level, a width out of range and an unknown edge", () => {
    expect(fail(fx, [{ op: "edge.set", ids: [EDGE], weight: "huge" }])[0]).toMatchObject({
      code: "unknown-weight",
      field: `edge ${EDGE}.weight`,
      found: "huge",
      facts: { allowed: ["thin", "thick", "heavy"] },
    });
    // The range is checked when an operation is parsed, as for every operation, and the
    // refusal names the levels and the limits.
    for (const weight of [20, 0.1, "Big"]) {
      const parsed = parseOp({ op: "edge.set", ids: [EDGE], weight: String(weight) }, 0);
      expect(parsed).toEqual([
        {
          code: "bad-value",
          index: 0,
          field: "weight",
          found: String(weight),
          facts: { allowed: ["thin", "thick", "heavy"], min: 0.5, max: 8 },
        },
      ]);
    }
    expect(Array.isArray(parseOp({ op: "edge.set", ids: [EDGE], weight: "8" }, 0))).toBe(false);
    const file = writeDiagram(ok(fx, [{ op: "edge.set", ids: [EDGE], weight: "3" }]));
    expect(readDiagram(file.replace("weight: 3", "weight: 12"))).toMatchObject([
      { code: "bad-value", found: "12", facts: { min: 0.5, max: 8 } },
    ]);
    // An id no edge has makes an edge, which needs its ends.
    expect(fail(fx, [{ op: "edge.set", ids: ["nope"], weight: "-" }])[0]).toMatchObject({
      code: "missing-field",
      field: "from",
    });
  });

  it("a file that names a level its stylesheet lacks is refused when checked", () => {
    const d = { ...fx, edges: fx.edges.map((e) => (e.id === EDGE ? { ...e, weight: "huge" } : e)) };
    expect(unknownWeights(d)[0]).toMatchObject({ code: "unknown-weight", found: "huge" });
    expect(unknownWeights(fx)).toEqual([]);
  });

  it("takes no word every object answers to for a level, in an operation or in a file", () => {
    const weight = "constructor";
    expect(fail(fx, [{ op: "edge.set", ids: [EDGE], weight }])[0]).toMatchObject({
      code: "unknown-weight",
      found: weight,
    });
    const d = { ...fx, edges: fx.edges.map((e) => (e.id === EDGE ? { ...e, weight } : e)) };
    expect(unknownWeights(d)[0]).toMatchObject({ code: "unknown-weight", found: weight });
  });

  it("the legend names a width heavier than thin once the agent names it", () => {
    const d = ok(fx, [{ op: "edge.set", ids: [EDGE], weight: "heavy" }]);
    expect(layout(d, m).legend).toEqual([]);
    const named = ok(d, [{ op: "legend.set", ids: ["weight:heavy"], text: "critical" }]);
    // Drawn at the width it stands for (DECISIONS.md, "The legend says only what the agent named").
    expect(layout(named, m).legend?.at(-1)).toMatchObject({
      id: "weight:heavy",
      sample: { width: 4 },
    });
  });

  it("a heavier edge grows its arrowhead by the same step, up to a limit", () => {
    const thin = strokeLook(undefined, PAINT);
    const thick = strokeLook(PAINT.edge.main.strokeWidth, PAINT);
    const heavy = strokeLook(4, PAINT);
    const huge = strokeLook(8, PAINT);
    expect(thin.arrow).toEqual(PAINT.edge.arrow);
    expect(thick.arrow).toEqual(PAINT.edge.main.arrow);
    expect(heavy.arrow.length).toBeGreaterThan(thick.arrow.length);
    expect(huge.arrow.length).toBe(12);
    expect(strokeLook(0.5, PAINT)).toEqual({ strokeWidth: 0.5, arrow: PAINT.edge.arrow });
  });

  it("is drawn with that stroke width", () => {
    const d = ok(fx, [{ op: "edge.set", ids: [EDGE], weight: "6" }]);
    expect(renderSvg(layout(d, m))).toContain('stroke-width="6"');
    expect(renderSvg(layout(fx, m))).not.toContain('stroke-width="6"');
  });

  it("the diff replays as weight operations", () => {
    const heavy = ok(fx, [
      { op: "edge.set", ids: [EDGE], weight: "heavy" },
      { op: "edge.set", ids: [OTHER], weight: "thick" },
    ]);
    const ops = diffDiagrams(fx, heavy);
    expect(ops).toContainEqual({ op: "edge.set", ids: [EDGE], weight: "heavy" });
    for (const [a, b] of [
      [fx, heavy],
      [heavy, fx],
    ] as const) {
      const r = applyOps(a, diffDiagrams(a, b));
      if ("errors" in r) throw new Error(JSON.stringify(r.errors));
      expect(writeDiagram(r.diagram)).toBe(writeDiagram(b));
    }
  });
});

describe('weights in a stylesheet (DECISIONS.md, "Edge weights")', () => {
  const sheet = (body: string) =>
    parseStylesheet(`<stylesheet> {\n  format: 1\n}\n\n${body}`, "w.grafical");

  it("retunes heavy, adds levels, and keeps the presets", () => {
    const t = sheet(
      "<weight> heavy {\n  width: 5\n}\n\n<weight> critical {\n  width: 6.5\n}\n",
    ) as Theme;
    expect(t.paint.edge.weights).toEqual({ heavy: 5, critical: 6.5 });
    expect(edgeWidth({ weight: "critical" }, t.paint)).toBe(6.5);
    expect(edgeWidth({ weight: "thick" }, t.paint)).toBe(PAINT.edge.main.strokeWidth);
  });

  it("sets thin and thick and their arrowheads", () => {
    const t = sheet(
      "<weight> thin {\n  width: 1\n}\n\n<weight> thick {\n  width: 3\n  arrow-width: 10\n}\n",
    ) as Theme;
    expect(edgeWidth({}, t.paint)).toBe(1);
    expect(edgeWidth({ weight: "thick" }, t.paint)).toBe(3);
    expect(t.paint.edge.main.arrow.halfWidth).toBe(5);
  });

  it("refuses bad names and widths out of range", () => {
    const errors = (body: string) => sheet(body) as OpError[];
    expect(errors("<weight> Big {\n  width: 3\n}\n")[0]).toMatchObject({ code: "bad-stylesheet" });
    expect(errors("<weight> big {\n  width: 12\n}\n")[0]).toMatchObject({ code: "bad-stylesheet" });
  });

  it("a diagram may name a level its stylesheet adds", () => {
    const t = sheet("<weight> critical {\n  width: 6.5\n}\n") as Theme;
    provideStylesheet("w.grafical", t);
    const styled = ok(fx, [
      { op: "diagram.set", stylesheet: "w.grafical" },
      { op: "edge.set", ids: [EDGE], weight: "critical" },
    ]);
    expect(unknownWeights(styled)).toEqual([]);
    expect(widthOf(styled, EDGE)).toBe(6.5);
    // Back to the default theme, the level is gone.
    const plain = { ...styled };
    delete plain.stylesheet;
    expect(unknownWeights(plain)[0]).toMatchObject({ code: "unknown-weight", found: "critical" });
  });
});
