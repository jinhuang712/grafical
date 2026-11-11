// The drawing as discrete facts (specs/decisions, "Records over prose"): for each node its layer, its place in the
// layer, its size, its edges on each side and their length; for each edge the sides it
// leaves and enters, its bends, its length against the shortest it could be, the layers
// between its ends, the edges it crosses and the layers it passes without connecting; the
// legend's entries; and totals. The coding agent judges the drawing from them; grafical
// judges nothing.

import type { Warning } from "../errors.ts";
import { asideNodes, bendsOf, crossingsOf, legendEntries } from "../layout/index.ts";
import { addedLayer, placeSteps } from "../layout/steps.ts";
import { endKind, endLayers, endNodes } from "../model/ends.ts";

import type { Diagram } from "../model/index.ts";
import { withFollowedWeights } from "../model/like.ts";
import { groupChain } from "../model/objects/group.ts";
import { record } from "../records.ts";
import type { Point, Rect, Scene } from "../scene.ts";
import { themeOf } from "../theme/themes.ts";
import { type Composition, composition, type Gutter, gutterOf } from "./composition.ts";
import { segmentCrossesRect, segmentsOf } from "./geometry.ts";
import { MAX_BENDS } from "./taste.ts";

export type Side = "top" | "bottom" | "left" | "right";
const SIDES: Side[] = ["top", "bottom", "left", "right"];

export interface DrawnNode {
  id: string;
  layer: string;
  /** Its place in its layer, left to right, from 1, and how many nodes the layer holds. */
  place: number;
  of: number;
  width: number;
  height: number;
  /** Edge ends at the node: an edge from the node to itself counts twice. */
  edges: number;
  /** Edges that meet the node, by side; a side no edge meets is left out. */
  sides: Partial<Record<Side, number>>;
  /** The length of its edges together, each counted once. */
  reach: number;
}

export interface DrawnEdge {
  id: string;
  from: string;
  to: string;
  leaves: Side;
  enters: Side;
  bends: number;
  length: number;
  /** The shortest any edge between its two ends could be: the gap between them across and down. */
  direct: number;
  /** Its length over direct, to two decimals; null when the ends touch. */
  detour: number | null;
  /** Layers between the layers of its ends: 0 for one layer or two neighbouring layers. */
  skip: number;
  /** The edges it crosses, in id order. */
  crosses: string[];
  /** Layers between its ends that it runs through, among their nodes, without meeting a node of, and the bars it was let past. */
  passes: string[];
  /** The edges it leaves or arrives with through one port, drawn as one bundle there (specs/decisions, "Fan-outs of three bundle"), in id order. */
  bundle: string[];
  /** Its step's number, drawn on it (specs/decisions, "Step badges ride the edge"); absent for an edge with none. */
  step?: number;
}

export interface DrawnGroup {
  id: string;
  members: number;
  width: number;
  height: number;
}

/**
 * A style, a type, an edge width or a mark the picture draws, or a mark the diagram names, in the legend's grid order
 * (specs/decisions, "A legend for widths and marks", "The legend says only what the agent named").
 */
export interface DrawnLegend {
  /** The entry's address: `style:<style>`, `type:<type>`, `weight:<level>` or `mark:<text>`. */
  id: string;
  /** An edge width's sample width in pixels; null for any other entry. */
  width: number | null;
  /** The agent's words; null for a style, type or width it has not named, which the legend leaves out. */
  text: string | null;
}

/** A wall (specs/decisions, "Walls as space"): which way it runs, how long and how thick it is, and the edges through it. */
export interface DrawnWall {
  id: string;
  run: string;
  length: number;
  space: number;
  /** The edges that cross it, in id order. */
  edges: string[];
}

/** A note (specs/decisions, "Notes as callouts or footnotes"): what it is about, and how it is drawn: a callout, or a footnote and its number. */
export interface DrawnNote {
  on: string;
  as: string;
  number: number | null;
  lines: number;
}

/**
 * A text (specs/decisions, "A text sits in a cell, at a side of the picture or at its foot"): where it sits, the layer of its cell or the side it
 * sits at, how far along that side from 0 to 1, its size and the lines its words take.
 */
export interface DrawnText {
  id: string;
  place: string;
  in: string | null;
  at: number | null;
  width: number;
  height: number;
  lines: number;
}

export interface Counts {
  nodes: number;
  edges: number;
  /** Every point where two edges cross. */
  crossings: number;
  bends: number;
  /** Edges with more than two bends (specs/decisions, "A bent edge is reported and never refused"). */
  bent: number;
  /** The length of every edge together. */
  length: number;
  width: number;
  height: number;
  /** The layer with the most nodes, the node with the most edges and the longest edge; ties go to the first. */
  fullest: { id: string; nodes: number } | null;
  busiest: { id: string; edges: number } | null;
  longest: { id: string; length: number } | null;
  /** Edges that pass at least one layer. */
  passing: number;
  /** Edges that cross a group's border holding neither of their ends. */
  across: number;
  /** Pairs of runs of two edges, not one bundle, closer than 12 px side by side for over 100 px. */
  tight: number;
  /** Edge labels with under 8 px of room on two or more sides (specs/decisions, "Composition counts"). */
  crowded: number;
}

export interface Drawing {
  counts: Counts;
  /** The places behind the three composition counts. */
  composition: Composition;
  nodes: DrawnNode[];
  /** One for each pair of neighbouring layers that hold nodes. */
  gutters: Gutter[];
  edges: DrawnEdge[];
  groups: DrawnGroup[];
  walls: DrawnWall[];
  notes: DrawnNote[];
  texts: DrawnText[];
  legend: DrawnLegend[];
  /** The nodes wholly beside every node they connect to, with those nodes. */
  aside: { node: string; users: string[] }[];
}

/** The side of a node an edge's end point lies on: the nearest one. */
function sideOf(p: Point, r: Rect): Side {
  const gaps: Record<Side, number> = {
    top: Math.abs(p.y - r.y),
    bottom: Math.abs(p.y - (r.y + r.h)),
    left: Math.abs(p.x - r.x),
    right: Math.abs(p.x - (r.x + r.w)),
  };
  return SIDES.reduce((best, s) => (gaps[s] < gaps[best] ? s : best), "top" as Side);
}

/** The gap between two nodes across, plus the gap down: the shortest an edge between them can be. */
function gapOf(a: Rect, b: Rect): number {
  const dx = Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w));
  const dy = Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h));
  return dx + dy;
}

/**
 * The layers that hold no node, which an edge passes only as a bar the agent let it pass with `--pass on` (specs/decisions,
 * "A layer with no node as one bar"). An edge names such a bar in `passes`, and neither `passing` nor `passing-layer`
 * counts it, since the edge already says it passes.
 */
function barsOf(d: Diagram): Set<string> {
  return new Set(d.layers.filter((l) => l.nodes.length === 0).map((l) => l.id));
}

/** The layers an edge passes among their nodes: its `passes` without the bars it was let past. */
function passedAmongNodes(l: DrawnEdge, bars: Set<string>): string[] {
  return l.passes.filter((p) => !bars.has(p));
}

export function drawing(facts: Diagram, scene: Scene): Drawing {
  // Nodes placed by steps count in the layers they are drawn in (specs/decisions, "Steps from another node").
  const d = placeSteps(facts).d;
  const bars = barsOf(d);
  /** A layer's name in the output: a layer the engine added is "-". */
  const layerName = (id: string) => (addedLayer(id) ? "-" : id);
  // Every element an edge can end at, with the node it is drawn in.
  const rects = new Map<string, Rect>();
  for (const n of scene.nodes) rects.set(n.id, n.rect);
  for (const g of scene.groups ?? []) rects.set(g.id, g.rect);
  for (const b of scene.bands ?? []) rects.set(b.id, b.rect);
  for (const l of scene.lanes ?? []) rects.set(l.id, l.rect);

  // The span of each layer's nodes, for the edges that pass it.
  const spans = new Map<string, { y0: number; y1: number; x0: number; x1: number }>();
  for (const n of scene.nodes) {
    const s = spans.get(n.layer);
    const r = n.rect;
    if (s === undefined) spans.set(n.layer, { y0: r.y, y1: r.y + r.h, x0: r.x, x1: r.x + r.w });
    else {
      s.y0 = Math.min(s.y0, r.y);
      s.y1 = Math.max(s.y1, r.y + r.h);
      s.x0 = Math.min(s.x0, r.x);
      s.x1 = Math.max(s.x1, r.x + r.w);
    }
  }
  // A bar holds no node: an edge that runs over it passes its layer.
  for (const b of scene.bands ?? []) {
    if (spans.has(b.id)) continue;
    const r = b.rect;
    spans.set(b.id, { y0: r.y, y1: r.y + r.h, x0: r.x, x1: r.x + r.w });
  }

  const { points, pairs, at } = crossingsOf(scene.edges);
  const crosses = new Map<string, string[]>();
  for (const [a, b] of pairs) {
    crosses.set(a, [...(crosses.get(a) ?? []), b]);
    crosses.set(b, [...(crosses.get(b) ?? []), a]);
  }

  // Every edge meets its node at a port of its own, except the edges of a bundle (specs/decisions, "Edges meet any side", "Fan-outs of three bundle").
  const bundles = new Map<string, Set<string>>();
  const ends = (e: (typeof scene.edges)[number]) => [
    `${e.from}@${e.points[0]?.x},${e.points[0]?.y}`,
    `${e.to}@${e.points.at(-1)?.x},${e.points.at(-1)?.y}`,
  ];
  const atPort = new Map<string, string[]>();
  for (const e of scene.edges) {
    for (const k of ends(e)) atPort.set(k, [...(atPort.get(k) ?? []), e.id]);
  }
  for (const ids of atPort.values()) {
    for (const id of ids) {
      const set = bundles.get(id) ?? new Set();
      for (const o of ids) if (o !== id) set.add(o);
      bundles.set(id, set);
    }
  }

  const atNode = new Map<string, Partial<Record<Side, number>>>();
  const meet = (id: string, side: Side) => {
    const at = atNode.get(id) ?? {};
    at[side] = (at[side] ?? 0) + 1;
    atNode.set(id, at);
  };
  const steps = new Map(d.edges.flatMap((e) => (e.step === undefined ? [] : [[e.id, e.step]])));
  const drawnEdges: DrawnEdge[] = [];
  for (const e of scene.edges) {
    const first = e.points[0] as Point;
    const last = e.points[e.points.length - 1] as Point;
    const fromRect = rects.get(e.from);
    const toRect = rects.get(e.to);
    const leaves = fromRect === undefined ? "top" : sideOf(first, fromRect);
    const enters = toRect === undefined ? "top" : sideOf(last, toRect);
    meet(e.from, leaves);
    meet(e.to, enters);
    let length = 0;
    for (let i = 1; i < e.points.length; i++) {
      const a = e.points[i - 1] as Point;
      const b = e.points[i] as Point;
      length += Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    }
    const passes: string[] = [];
    const a = endLayers(d, e.from);
    const b = endLayers(d, e.to);
    let skip = 0;
    if (a !== undefined && b !== undefined) {
      skip = Math.max(0, Math.max(a[0], b[0]) - Math.min(a[1], b[1]) - 1);
      const lo = Math.min(a[1], b[1]);
      const hi = Math.max(a[0], b[0]);
      for (const layer of d.layers.slice(lo + 1, Math.max(lo + 1, hi))) {
        const s = spans.get(layer.id);
        if (s === undefined) continue;
        const through = e.points.some((p, k) => {
          const q = e.points[k + 1];
          if (q === undefined || p.x !== q.x) return false;
          return Math.min(p.y, q.y) < s.y1 && Math.max(p.y, q.y) > s.y0 && p.x > s.x0 && p.x < s.x1;
        });
        if (through) passes.push(layerName(layer.id));
      }
    }
    const direct =
      fromRect === undefined || toRect === undefined ? 0 : Math.round(gapOf(fromRect, toRect));
    const step = steps.get(e.id);
    drawnEdges.push({
      id: e.id,
      from: e.from,
      to: e.to,
      leaves,
      enters,
      bends: bendsOf(e.points),
      length: Math.round(length),
      direct,
      detour: direct > 0 ? Math.round((length / direct) * 100) / 100 : null,
      skip,
      crosses: (crosses.get(e.id) ?? []).sort(),
      passes,
      bundle: [...(bundles.get(e.id) ?? [])].sort(),
      ...(step === undefined ? {} : { step }),
    });
  }

  const reach = new Map<string, number>();
  for (const l of drawnEdges) {
    for (const id of new Set([l.from, l.to])) reach.set(id, (reach.get(id) ?? 0) + l.length);
  }
  const drawnNodes: DrawnNode[] = [];
  for (const layer of d.layers) {
    const inLayer = scene.nodes
      .filter((n) => n.layer === layer.id)
      .sort((p, q) => p.rect.x - q.rect.x);
    inLayer.forEach((n, i) => {
      const at = atNode.get(n.id) ?? {};
      const sides: Partial<Record<Side, number>> = {};
      for (const s of SIDES) if (at[s] !== undefined) sides[s] = at[s];
      drawnNodes.push({
        id: n.id,
        layer: layerName(layer.id),
        place: i + 1,
        of: inLayer.length,
        width: Math.round(n.rect.w),
        height: Math.round(n.rect.h),
        edges: Object.values(sides).reduce((s, x) => s + (x ?? 0), 0),
        sides,
        reach: reach.get(n.id) ?? 0,
      });
    });
  }

  const groups: DrawnGroup[] = (scene.groups ?? []).map((g) => ({
    id: g.id,
    members: g.members.length,
    width: Math.round(g.rect.w),
    height: Math.round(g.rect.h),
  }));

  let fullest: Counts["fullest"] = null;
  for (const layer of d.layers) {
    if (fullest === null || layer.nodes.length > fullest.nodes)
      fullest = { id: layerName(layer.id), nodes: layer.nodes.length };
  }
  let busiest: Counts["busiest"] = null;
  for (const entry of drawnNodes) {
    if (entry.edges > 0 && (busiest === null || entry.edges > busiest.edges))
      busiest = { id: entry.id, edges: entry.edges };
  }
  let longest: Counts["longest"] = null;
  for (const l of drawnEdges) {
    if (longest === null || l.length > longest.length) longest = { id: l.id, length: l.length };
  }
  const comp = composition(scene, (a, b) => bundles.get(a)?.has(b) === true);
  const gutters: Gutter[] = [];
  const drawn = d.layers.filter((l) => spans.has(l.id));
  drawn.forEach((l, i) => {
    const next = drawn[i + 1];
    const a = spans.get(l.id);
    const b = next === undefined ? undefined : spans.get(next.id);
    if (next === undefined || a === undefined || b === undefined) return;
    gutters.push({
      above: layerName(l.id),
      below: layerName(next.id),
      ...gutterOf([a.y1, b.y0], scene, comp, at),
    });
  });
  return {
    aside: asideNodes(scene),
    composition: comp,
    gutters,
    counts: {
      nodes: scene.nodes.length,
      edges: scene.edges.length,
      crossings: points,
      bends: drawnEdges.reduce((s, l) => s + l.bends, 0),
      bent: bentEdges(drawnEdges).length,
      length: drawnEdges.reduce((s, l) => s + l.length, 0),
      width: Math.round(scene.width),
      height: Math.round(scene.height),
      fullest,
      busiest,
      longest,
      passing: drawnEdges.filter((l) => passedAmongNodes(l, bars).length > 0).length,
      across: comp.across.length,
      tight: comp.tight.length,
      crowded: comp.crowded.length,
    },
    nodes: drawnNodes,
    edges: drawnEdges,
    groups,
    walls: (scene.walls ?? []).map((w) => {
      const across = w.run === "across";
      return {
        id: w.id,
        run: w.run,
        length: Math.round(across ? w.rect.w : w.rect.h),
        space: Math.round(across ? w.rect.h : w.rect.w),
        edges: scene.edges
          .filter((e) => segmentsOf(e.points).some((s) => segmentCrossesRect(s, w.rect)))
          .map((e) => e.id)
          .sort(),
      };
    }),
    notes: (scene.notes ?? []).map((x) => ({
      on: x.on,
      as: x.as,
      number: x.number ?? null,
      lines: new Set(x.text.runs.map((r) => r.y)).size,
    })),
    texts: (scene.texts ?? []).map((x) => {
      const fact = facts.texts?.find((t) => t.id === x.id);
      return {
        id: x.id,
        place: x.place,
        in:
          x.place === "cell"
            ? (fact?.layer ?? null)
            : x.place === "side"
              ? (fact?.side ?? null)
              : null,
        at: x.place === "side" ? (fact?.at ?? 0) : null,
        width: Math.round(x.rect.w),
        height: Math.round(x.rect.h),
        lines: new Set(x.text.runs.map((r) => r.y)).size,
      };
    }),
    legend: legendEntries(facts, themeOf(facts).paint).map((it) => ({
      id: it.id,
      width: it.width ?? null,
      text: it.text ?? null,
    })),
  };
}

/** The edges drawn with more than two bends (specs/decisions, "A bent edge is reported and never refused"), in drawing order. */
export function bentEdges(drawnAll: DrawnEdge[]): DrawnEdge[] {
  return drawnAll.filter((l) => l.bends > MAX_BENDS);
}

/**
 * The groups each of whose nodes, two or more, has an edge to one end outside the group, or from it, the edges alike in
 * kind, label, weight and arrowheads, with those edges (specs/decisions, "An edge from every node of a group is a warning").
 * A group inside another that has the same edges is left out.
 */
function edgesPerMember(d: Diagram): { group: string; edges: string[] }[] {
  const found: { group: string; key: string; edges: string[] }[] = [];
  for (const g of d.groups ?? []) {
    const endIds = endNodes(d, g.id);
    if (endIds.length < 2) continue;
    const inside = new Set(endIds);
    // Each node's first edge by its direction, its end outside the group and its look.
    const by = new Map<string, Map<string, string>>();
    for (const e of withFollowedWeights(d).edges) {
      for (const [inner, end, way] of [
        [e.from, e.to, "out"],
        [e.to, e.from, "in"],
      ] as const) {
        if (!inside.has(inner) || endNodes(d, end).some((n) => inside.has(n))) continue;
        const look = [e.kind, e.label ?? "", e.weight ?? "thin", e.both === true];
        const key = JSON.stringify([way, end, ...look]);
        const firsts = by.get(key) ?? new Map<string, string>();
        if (!firsts.has(inner)) firsts.set(inner, e.id);
        by.set(key, firsts);
      }
    }
    for (const [key, firsts] of by) {
      if (firsts.size === endIds.length)
        found.push({ group: g.id, key, edges: endIds.map((b) => firsts.get(b) ?? "") });
    }
  }
  return found
    .filter((x) => {
      const outer = groupChain(d, x.group).slice(1);
      return !found.some((o) => o.key === x.key && outer.includes(o.group));
    })
    .map(({ group, edges }) => ({ group, edges }));
}

/**
 * The measured conditions of the drawing, as warnings, in the order of their codes (specs/decisions, "An answer says
 * what happened, and a write reports only what it changed"): the edges bent more than twice, the edges that pass layers, the edges across a group's border, the tight runs,
 * the crowded labels, the nodes no edge reaches, the nodes beside all they connect to, the groups each of whose nodes has an edge alike to one end, and each
 * pair of edges that cross. The first five are the places that bent, passing, across, tight and crowded count. `facts`
 * is the diagram drawn.
 */
export function warningsOf(dr: Drawing, facts: Diagram): Warning[] {
  const c = dr.composition;
  // An edge to a group, a layer or a lane reaches every node it holds: those nodes are connected in the picture.
  const d = placeSteps(facts).d;
  const bars = barsOf(d);
  const reached = new Set(
    d.edges
      .flatMap((e) => [e.from, e.to])
      .filter((id) => endKind(d, id) !== "node")
      .flatMap((id) => endNodes(d, id)),
  );
  return [
    ...bentEdges(dr.edges).map(
      (l): Warning => ({ code: "bent-edge", facts: { edge: l.id, bends: l.bends, skip: l.skip } }),
    ),
    ...dr.edges.flatMap((l): Warning[] => {
      const layers = passedAmongNodes(l, bars);
      return layers.length === 0 ? [] : [{ code: "passing-layer", facts: { edge: l.id, layers } }];
    }),
    ...c.across.map(
      (a): Warning => ({ code: "edge-across-group", facts: { edge: a.id, groups: a.groups } }),
    ),
    ...c.tight.map(
      (t): Warning => ({
        code: "tight-edges",
        facts: { edges: [t.a, t.b], over: Math.round(t.hi - t.lo) },
      }),
    ),
    ...c.crowded.map((x): Warning => ({ code: "crowded-label", facts: { edge: x.id } })),
    ...dr.nodes
      .filter((b) => b.edges === 0 && !reached.has(b.id))
      .map((b): Warning => ({ code: "lonely-node", facts: { node: b.id } })),
    ...dr.aside.map(
      (a): Warning => ({ code: "node-aside", facts: { node: a.node, nodes: a.users } }),
    ),
    ...edgesPerMember(d).map((x): Warning => ({ code: "edge-per-member", facts: x })),
    ...dr.edges.flatMap((l) =>
      l.crosses
        .filter((o) => l.id < o)
        .map((o): Warning => ({ code: "crossing", facts: { edges: [l.id, o] } })),
    ),
  ];
}

/** The counts as one record, named counts. */
function countsText(c: Counts): string {
  return record("counts", { ...c });
}

/** What a change does to the counts: after less before, for each number among them. */
export function delta(before: Counts, after: Counts): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(after)) {
    const was = before[k as keyof Counts];
    if (typeof v === "number" && typeof was === "number") out[k] = v - was;
  }
  return out;
}

/** The whole drawing as records: the counts, then each node, group and edge, then the legend. */
export function drawingText(dr: Drawing): string {
  const out = [countsText(dr.counts)];
  for (const b of dr.nodes) out.push(record("node", { ...b }));
  for (const g of dr.groups) out.push(record("group", { ...g }));
  for (const w of dr.walls) out.push(record("wall", { ...w }));
  for (const x of dr.notes) out.push(record("note", { ...x }));
  for (const x of dr.texts) out.push(record("text", { ...x }));
  for (const l of dr.edges) out.push(record("edge", { ...l }));
  for (const g of dr.gutters) out.push(record("gutter", { ...g }));
  for (const x of dr.legend) out.push(record("legend", { ...x }));
  return `${out.join("\n")}\n`;
}
