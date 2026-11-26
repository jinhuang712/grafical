import { createHash } from "node:crypto";
import { PNG } from "pngjs";
import { describe, expect, it } from "vitest";
import type { Point } from "../../src/core/geometry.ts";
import { layout } from "../../src/layout/index.ts";
import type { SceneEdge, SceneNode } from "../../src/layout/scene.ts";
import type { Op } from "../../src/operations/ops.ts";
import { applyOps } from "../../src/pipeline/apply.ts";
import { renderPng, renderSvg } from "../../src/render/index.ts";
import { createStubMeasurer } from "../../src/text/stub.ts";
import { PAINT } from "../../src/theme/themes.ts";
import { nested } from "../fixtures/diagrams.ts";
import { groupedScene } from "./grouped.ts";
import { escapeScene, mixedScene, tinyScene } from "./scenes.ts";

const sha = (d: string | Uint8Array): string => createHash("sha256").update(d).digest("hex");
const pixels = (png: Uint8Array): string => sha(PNG.sync.read(Buffer.from(png)).data);

// Pinned hashes. If the paint or the writer changes on purpose, update them.
const EXPECTED = {
  mixed: {
    svg: "4265e2b22b08b1919c69ef3c36bad24c76c9e60c74f874b0d395cd83f4306926",
    png: "d5e9681780929d6ff1e9f8557c7c7d442deadc5e1704a4aabfefbe16d54fc263",
  },
  tiny: {
    svg: "d94079fdb03a36c371ffd7ec591b3c9f0913cd4a3b4675ce6a6113c61818707c",
    png: "fc6b4be4333c56e0a9850b48aa28016e984a512f5522508f523d6e17bcf75798",
  },
  grouped: {
    svg: "60f175af8cb84953e2d62f12099fc12a1a289b72e9f61b3ec0844cbad9c944ef",
    png: "dd549ddde1f7e22761aa8a59ccec3bca98c1414759e047d60c573df55d5c4f89",
  },
  escape: {
    svg: "8fd21fe8b59a88bb37c573a42527d6a241ddda5ba0875a04f711390a35c59f12",
    png: "bc2cd0bf1d76548f470b56b161b96d0de06ec97bb2550ecceb80b7ff74599a21",
  },
};

describe("determinism", () => {
  const scenes = { mixed: mixedScene, grouped: groupedScene, tiny: tinyScene, escape: escapeScene };
  for (const [name, build] of Object.entries(scenes)) {
    it(`${name}: the same scene gives the same SVG bytes and PNG pixels`, () => {
      const a = renderSvg(build());
      const b = renderSvg(build());
      expect(a).toBe(b);
      const key = name as keyof typeof EXPECTED;
      expect({ svg: sha(a), png: pixels(renderPng(a, 2)) }).toEqual(EXPECTED[key]);
      expect(pixels(renderPng(b, 2))).toBe(pixels(renderPng(a, 2)));
    });
  }
});

describe('frames inside frames (specs/decisions, "Every layered diagram type")', () => {
  it("fills them by depth: the group fill and the background in turn, or shades", () => {
    const scene = layout(nested, createStubMeasurer());
    const frame = new RegExp(
      `<rect [^>]*rx="8" fill="(#[0-9a-f]{6})" stroke="${PAINT.group.stroke}"`,
      "g",
    );
    const fills = (svg: string) => [...svg.matchAll(frame)].map((x) => x[1] ?? "");
    // The groups by depth: 1, 2, 3 and 3.
    const { fill } = PAINT.group;
    expect(fills(renderSvg(scene))).toEqual([fill, PAINT.background, fill, fill]);
    // Shades: the first level keeps the group fill, and each level deeper lies nearer the border's color.
    const shades = fills(renderSvg({ ...scene, paint: { ...PAINT, nesting: "shade" } }));
    const channels = (hex: string) =>
      [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
    const border = channels(PAINT.group.stroke);
    const far = (hex: string) =>
      channels(hex).reduce((sum, c, i) => sum + Math.abs(c - (border[i] ?? 0)), 0);
    expect(shades).toHaveLength(4);
    expect(shades[0]).toBe(fill);
    expect(far(shades[1] ?? "")).toBeLessThan(far(shades[0] ?? ""));
    expect(far(shades[2] ?? "")).toBeLessThan(far(shades[1] ?? ""));
    expect(shades[3]).toBe(shades[2]);
  });

  it('dashes the frame of a boundary only (specs/decisions, "A type sets a shape and a dash, and one object cannot change them")', () => {
    const scene = layout(nested, createStubMeasurer());
    const frame = new RegExp(`<rect [^>]*rx="8" [^>]*stroke="${PAINT.group.stroke}"[^>]*/>`, "g");
    const frames = (svg: string) =>
      [...svg.matchAll(frame)].map((x) =>
        x[0].includes(`stroke-dasharray="${PAINT.group.kinds.boundary?.dash}"`),
      );
    expect(frames(renderSvg(scene))).toEqual([false, false, false, false]);
    const first = scene.groups?.[0]?.id;
    const dashed = {
      ...scene,
      groups: (scene.groups ?? []).map((g) =>
        g.id === first ? { ...g, type: "boundary" as const } : g,
      ),
    };
    expect(frames(renderSvg(dashed))).toEqual([true, false, false, false]);
  });
});

describe('the patch behind a label and a badge (specs/decisions, "Every attribute of a style may be set on the object itself")', () => {
  it("takes the fill its group or its lane is drawn with", () => {
    for (const into of [
      [
        { op: "group.set", ids: ["box"], label: "Box", style: "warm" },
        { op: "node.set", ids: ["a", "b"], group: "box" },
      ],
      [
        { op: "lane.set", ids: ["box"], label: "Box", style: "warm" },
        { op: "node.set", ids: ["a", "b"], lane: "box" },
      ],
    ]) {
      const r = applyOps(null, [
        { op: "diagram.set", title: "t" },
        { op: "style.set", ids: ["warm"], fill: "#fff1e6" },
        { op: "layer.set", ids: ["top", "low"] },
        { op: "node.set", ids: ["a"], layer: "top", label: "A" },
        { op: "node.set", ids: ["b"], layer: "low", label: "B" },
        { op: "edge.set", ids: ["a-b"], from: "a", to: "b", label: "writes", number: "1" },
        ...into,
      ] as Op[]);
      if ("errors" in r) throw new Error(JSON.stringify(r.errors));
      const svg = renderSvg(layout(r.diagram, createStubMeasurer()));
      const r0 = PAINT.edge.labelBackground.radius;
      expect(svg, into[0]?.op).toMatch(new RegExp(`<rect [^>]*rx="${r0}" fill="#fff1e6"/>`));
      expect(svg, into[0]?.op).toMatch(/<circle [^>]*fill="#fff1e6"/);
    }
  });
});

describe('crossings and joins (specs/decisions, "Edges meet any side")', () => {
  /** Plain edges, which carry no arrowhead, alone on the tiny scene's canvas. */
  const drawEdges = (edges: SceneEdge[]): string => renderSvg({ ...tinyScene(), nodes: [], edges });
  const edge = (id: string, points: Point[]): SceneEdge => ({
    id,
    from: "x",
    to: "y",
    type: "link",
    points,
  });

  it("hops the horizontal edge over the vertical one where two edges cross", () => {
    const svg = drawEdges([
      edge("across", [
        { x: 20, y: 60 },
        { x: 180, y: 60 },
      ]),
      edge("down", [
        { x: 100, y: 20 },
        { x: 100, y: 110 },
      ]),
    ]);
    expect(svg).toContain('d="M20 60L96 60A4 4 0 0 1 104 60L180 60"');
    expect(svg).toContain('d="M100 20L100 110"');
    expect(svg).not.toContain("<circle ");
  });

  it("gives crossings closer than a hop one wider hop", () => {
    const svg = drawEdges([
      edge("across", [
        { x: 180, y: 60 },
        { x: 20, y: 60 },
      ]),
      edge("one", [
        { x: 96, y: 20 },
        { x: 96, y: 110 },
      ]),
      edge("two", [
        { x: 104, y: 20 },
        { x: 104, y: 110 },
      ]),
    ]);
    expect(svg).toContain('d="M180 60L108 60A8 4 0 0 0 92 60L20 60"');
  });

  it('rounds a corner as far as its stretches allow in the curved style (specs/decisions, "Edges meet any side")', () => {
    const zed = edge("z", [
      { x: 20, y: 20 },
      { x: 20, y: 60 },
      { x: 180, y: 60 },
      { x: 180, y: 110 },
    ]);
    // Half of the 40 px stretch down, then half of the 50 px stretch down.
    expect(renderSvg({ ...tinyScene(), nodes: [], edges: [zed], lines: "round" })).toContain(
      'd="M20 20L20 40Q20 60 40 60L155 60Q180 60 180 85L180 110"',
    );
    // A node inside the first corner leaves it the orthogonal style's radius.
    const dotNode = { ...tinyScene().nodes[0], rect: { x: 26, y: 44, w: 10, h: 10 } } as SceneNode;
    expect(renderSvg({ ...tinyScene(), nodes: [dotNode], edges: [zed], lines: "round" })).toContain(
      'd="M20 20L20 54Q20 60 26 60L155 60',
    );
  });

  it("marks with a dot where a branch leaves the edge it ran along, and nowhere else", () => {
    const svg = drawEdges([
      edge("long", [
        { x: 20, y: 30 },
        { x: 20, y: 60 },
        { x: 180, y: 60 },
        { x: 180, y: 100 },
      ]),
      edge("short", [
        { x: 20, y: 30 },
        { x: 20, y: 60 },
        { x: 100, y: 60 },
        { x: 100, y: 100 },
      ]),
    ]);
    expect(svg.match(/<circle /g)).toHaveLength(1);
    expect(svg).toContain('<circle cx="100" cy="60"');
  });
});

describe("text", () => {
  it("writes one <text> per run, with the family and weight of its face", () => {
    const svg = renderSvg(mixedScene());
    const texts = svg.match(/<text [^>]*>[^<]*<\/text>/g) ?? [];
    const scene = mixedScene();
    const runs = [
      ...scene.title.runs,
      ...scene.edges.flatMap((e) => e.label?.runs ?? []),
      ...scene.nodes.flatMap((n) => n.texts.flatMap((t) => t.runs)),
    ];
    expect(texts).toHaveLength(runs.length);
    expect(svg).toContain(
      `<text x="32" y="40" font-family="Noto Sans SC" font-size="18" font-weight="600"`,
    );
    expect(svg).toContain(`font-family="Inter" font-size="18" font-weight="600"`);
    expect(svg).toContain(`font-family="Noto Sans SC" font-size="11" font-weight="400"`);
    expect(svg).toContain(`font-family="Inter" font-size="11" font-weight="400"`);
  });

  it("never writes a font stack", () => {
    const families = renderSvg(mixedScene()).match(/font-family="[^"]*"/g) ?? [];
    for (const f of families) expect(f).toMatch(/^font-family="(Inter|Noto Sans SC)"$/);
  });
});

describe("escaping and numbers", () => {
  it("escapes &, <, > and quotes in text and in the title", () => {
    const svg = renderSvg(escapeScene());
    expect(svg).toContain("R&amp;D &lt;&quot;core&quot;&gt; it&apos;s</text>");
    expect(svg).toContain("<title>R&amp;D &lt;&quot;core&quot;&gt; it&apos;s</title>");
    const mixed = renderSvg(mixedScene());
    expect(mixed).toContain("Mongo &amp; &lt;co&gt;");
    expect(mixed).not.toContain("Mongo & <co>");
  });

  it("rounds to 2 decimals without trailing zeros", () => {
    const svg = renderSvg(escapeScene());
    expect(svg).toContain('x="16.12" y="32.46"');
    expect(svg).not.toMatch(/\d\.\d{3,}/);
    expect(svg).not.toMatch(/\.\d*0["\s,]/);
  });
});

describe("structure", () => {
  it("has role img, a title and a desc, and draws in the fixed order", () => {
    const svg = renderSvg(mixedScene());
    expect(svg).toContain('role="img"');
    expect(svg).toContain("<title>目录同步 catalog-sync 总览</title>");
    expect(svg).toContain("<desc>Groups: none. 5 nodes, 4 edges.</desc>");
    const at = (s: string): number => svg.indexOf(s);
    expect(at("<title>")).toBeLessThan(at(`fill="${PAINT.background}"/>`));
    expect(at("<path")).toBeLessThan(at("api-gateway"));
    expect(at("<path")).toBeLessThan(at("api-gateway"));
    expect(at("api-gateway")).toBeLessThan(at(">目录同步</text>"));
  });

  it("is free of timestamps and ends with a newline", () => {
    const svg = renderSvg(tinyScene());
    expect(svg.endsWith("</svg>\n")).toBe(true);
    expect(svg).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  it("scales the PNG", () => {
    const svg = renderSvg(tinyScene());
    expect(PNG.sync.read(Buffer.from(renderPng(svg, 1))).width).toBe(200);
    expect(PNG.sync.read(Buffer.from(renderPng(svg, 3))).width).toBe(600);
  });
});

describe("the target look", () => {
  const svg = renderSvg(groupedScene());
  const at = (s: string): number => svg.indexOf(s);

  it("draws groups first, with an 8px radius, and never draws layer bands", () => {
    expect(svg).toContain(
      `rx="8" fill="${PAINT.group.fill}" stroke="${PAINT.group.stroke}" stroke-width="1"/>\n<text x="48" y="208"`,
    );
    expect(at('rx="8"')).toBeLessThan(at("<path"));
    expect(svg.match(/rx="8"/g)).toHaveLength(2);
    expect(renderSvg(mixedScene())).not.toContain("Edge</text>");
  });

  it("writes the subtitle, the legend and the footnote", () => {
    expect(svg).toContain("Two Go services coupled");
    expect(svg).toContain(">Kafka message</text>");
    expect(svg).toContain(">Not shown: retries, metrics.</text>");
    expect(svg).toContain(
      '<path d="M796 36L807 36" fill="none" stroke="#6f7681" stroke-width="1.25" stroke-dasharray="5 3"/>',
    );
  });

  it("uses two edge styles: solid for call and data, dashed for async", () => {
    const dashes = new Set(svg.match(/stroke-dasharray="[^"]*"/g));
    expect([...dashes].sort()).toEqual(['stroke-dasharray="4 3"', 'stroke-dasharray="5 3"']);
    const s = mixedScene();
    const data = s.edges.find((e) => e.type === "data");
    expect(data).toBeDefined();
    const out = renderSvg({ ...s, edges: data ? [data] : [] });
    expect(out.match(/<path d="M236 248[^>]*>/)?.[0]).not.toContain("dasharray");
  });

  it('draws an optional edge dotted, and a link with no arrowhead (specs/decisions, "Edges meet any side")', () => {
    const s = mixedScene();
    const data = s.edges.find((e) => e.type === "data");
    expect(data).toBeDefined();
    if (data === undefined) return;
    const head = new RegExp(`Z" fill="${PAINT.edge.kinds.data?.stroke}"/>`, "g");
    const heads = (out: string): number => (out.match(head) ?? []).length;
    const as = (kind: "data" | "optional" | "link") =>
      renderSvg({ ...s, edges: [{ ...data, type: kind }], legend: [] });
    expect(as("optional")).toContain('stroke-dasharray="1.5 2.5"');
    expect(heads(as("optional"))).toBe(heads(as("data")));
    expect(heads(as("link"))).toBe(heads(as("data")) - 1);
    const both = renderSvg({ ...s, edges: [{ ...data, both: true }], legend: [] });
    expect(heads(both)).toBe(heads(as("data")) + 1);
    const main = renderSvg({ ...s, edges: [{ ...data, width: 2.5 }], legend: [] });
    expect(main).toContain('stroke-width="2.5"');
    expect(as("data")).not.toContain('stroke-width="2.5"');
  });

  it("rounds corners and puts the arrowhead 9px long at the end", () => {
    expect(svg).toContain('<path d="M900 152L900 342Q900 348 894 348L809 348"');
    expect(svg).toContain(
      `<path d="M800 348L809 344L809 352Z" fill="${PAINT.edge.kinds.call?.stroke}"/>`,
    );
  });

  it("names the groups in the desc", () => {
    expect(svg).toContain("<desc>Groups: catalog-sync, catalog-api. 12 nodes");
  });
});
