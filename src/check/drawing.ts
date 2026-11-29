// The drawing as discrete facts (specs/decisions, "Records over prose"): for each node its layer, its place in the
// layer, its size, its edges on each side and their length; for each edge the sides it
// leaves and enters, its bends, its length against the shortest it could be, the layers
// between its ends, the edges it crosses and the layers it passes without connecting; the
// legend's entries; and totals. The coding agent judges the drawing from them; grafical
// judges nothing.

import type { Warning } from "../core/errors.ts";
import type { Point, Rect } from "../core/geometry.ts";
import { segmentCrossesRect, segmentsOf } from "../core/geometry.ts";
import { record } from "../core/records.ts";
import { asideNodes, bendsOf, crossingsOf, legendEntries } from "../layout/index.ts";
import type { Scene, SceneEdge, SceneText } from "../layout/scene.ts";
import { attachRow, placeAttached } from "../objects/attached.ts";
import { builtInType } from "../objects/classes/type.ts";
import type { Diagram, DiagramText } from "../objects/index.ts";
import { labelsOf } from "../objects/labels.ts";
import { endKind, endLayers, endNodes } from "../objects/members.ts";
import { everyNode, nodesIn } from "../objects/places.ts";
import { groupChain } from "../objects/regions/group.ts";
import { withFollowedWeights } from "../theme/look.ts";
import { themeOf } from "../theme/themes.ts";
import { rectsOf } from "./boxes.ts";
import { type Composition, composition, type Gutter, gutterOf } from "./composition.ts";
import { barsOf, bentEdges, countsOf, passedAmongNodes } from "./counts.ts";
import type {
  Counts,
  Drawing,
  DrawnEdge,
  DrawnGroup,
  DrawnLegend,
  DrawnNode,
  DrawnNote,
  DrawnText,
  DrawnWall,
  Side,
} from "./drawn.ts";
import { SIDES } from "./drawn.ts";
import {
  bundlesOf,
  crossedBy,
  gapOf,
  routeLength,
  runsThrough,
  type Span,
  sideOf,
  sidesMet,
  spansOf,
} from "./scene-facts.ts";

/** A detour is rounded to two decimals: its ratio is multiplied by this, rounded, and divided back. */
const DETOUR_SCALE = 100;

/** What every sort of fact is read from: the diagram with its attached nodes in rows, and the scene drawn from it. */
interface Ground {
  d: Diagram;
  scene: Scene;
  /** Every element an edge can end at, with the node it is drawn in. */
  rects: Map<string, Rect>;
  /** The span of each layer's nodes, and of each bar, for the edges that pass it. */
  spans: Map<string, Span>;
}

/** A layer's name in the output: a layer the engine added is "-". */
function layerName(id: string): string {
  return attachRow(id) ? "-" : id;
}

/**
 * The agent's layers between an edge's ends, as `skip`, and those of them it runs through without meeting a node of,
 * as `passes`. A row the engine adds is no layer of the agent's, so it counts in neither (specs/decisions, "An agent
 * states relations, and the engine turns them into cells of its grid").
 */
function passesOf(g: Ground, e: SceneEdge): { skip: number; passes: string[] } {
  const a = endLayers(g.d, e.from);
  const b = endLayers(g.d, e.to);
  if (a === undefined || b === undefined) return { skip: 0, passes: [] };
  const lo = Math.min(a[1], b[1]);
  const hi = Math.max(a[0], b[0]);
  const between = g.d.layers.slice(lo + 1, Math.max(lo + 1, hi)).filter((l) => !attachRow(l.id));
  const passes = between
    .filter((layer) => {
      const s = g.spans.get(layer.id);
      return s !== undefined && runsThrough(e.points, s);
    })
    .map((layer) => layer.id);
  return { skip: between.length, passes };
}

/** Each edge as drawn: its sides, bends, length and detour, the layers it skips and passes, what it crosses and bundles with, and its step. */
function drawnEdgesOf(
  g: Ground,
  crosses: Map<string, string[]>,
  bundles: Map<string, Set<string>>,
): DrawnEdge[] {
  const steps = new Map(
    g.d.edges.flatMap((e) => (e.number === undefined ? [] : [[e.id, e.number]])),
  );
  return g.scene.edges.map((e) => {
    const fromRect = g.rects.get(e.from);
    const toRect = g.rects.get(e.to);
    const length = routeLength(e.points);
    const direct =
      fromRect === undefined || toRect === undefined ? 0 : Math.round(gapOf(fromRect, toRect));
    const { skip, passes } = passesOf(g, e);
    const step = steps.get(e.id);
    return {
      id: e.id,
      from: e.from,
      to: e.to,
      leaves: fromRect === undefined ? "top" : sideOf(e.points[0] as Point, fromRect),
      enters: toRect === undefined ? "top" : sideOf(e.points.at(-1) as Point, toRect),
      bends: bendsOf(e.points),
      length: Math.round(length),
      direct,
      detour: direct > 0 ? Math.round((length / direct) * DETOUR_SCALE) / DETOUR_SCALE : null,
      skip,
      crosses: (crosses.get(e.id) ?? []).sort(),
      passes,
      bundle: [...(bundles.get(e.id) ?? [])].sort(),
      ...(step === undefined ? {} : { step }),
    };
  });
}

/** Each node as drawn, layer by layer and left to right: its place, its size, its edges by side and their length. */
function drawnNodesOf(g: Ground, edges: DrawnEdge[]): DrawnNode[] {
  const atNode = sidesMet(edges);
  const reach = new Map<string, number>();
  for (const l of edges) {
    for (const id of new Set([l.from, l.to])) reach.set(id, (reach.get(id) ?? 0) + l.length);
  }
  // An attached node has no layer, wherever it is drawn: it counts among the attached nodes level with it.
  const attached = new Set(
    everyNode(g.d)
      .filter((n) => n.attach !== undefined)
      .map((n) => n.id),
  );
  return g.d.layers.flatMap((layer) => {
    const row = g.scene.nodes
      .filter((n) => n.layer === layer.id)
      .sort((p, q) => p.rect.x - q.rect.x);
    const own = row.filter((n) => !attached.has(n.id));
    const loose = row.filter((n) => attached.has(n.id));
    return [
      ...own.map((n, i) => ({ n, layer: layerName(layer.id), place: i + 1, of: own.length })),
      ...loose.map((n, i) => ({ n, layer: "-", place: i + 1, of: loose.length })),
    ].map(({ n, ...at }) => {
      const met = atNode.get(n.id) ?? {};
      const sides: Partial<Record<Side, number>> = {};
      for (const s of SIDES) if (met[s] !== undefined) sides[s] = met[s];
      return {
        id: n.id,
        ...at,
        width: Math.round(n.rect.w),
        height: Math.round(n.rect.h),
        edges: Object.values(sides).reduce((s, x) => s + (x ?? 0), 0),
        sides,
        reach: reach.get(n.id) ?? 0,
      };
    });
  });
}

/** Each group as drawn: how many members it has, and its size. */
function drawnGroupsOf(scene: Scene): DrawnGroup[] {
  return (scene.groups ?? []).map((g) => ({
    id: g.id,
    members: g.members.length,
    width: Math.round(g.rect.w),
    height: Math.round(g.rect.h),
  }));
}

/** Each wall as drawn: its length along its run, its thickness and the edges through it. */
function drawnWallsOf(scene: Scene): DrawnWall[] {
  return (scene.walls ?? []).map((w) => {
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
  });
}

/** Each note as drawn: its target, its form, its footnote number and how many lines it takes. */
function drawnNotesOf(scene: Scene): DrawnNote[] {
  return (scene.notes ?? []).map((x) => ({
    on: x.on,
    as: x.as,
    number: x.number ?? null,
    lines: new Set(x.text.runs.map((r) => r.y)).size,
  }));
}

/** What a text sits in: the layer of its cell, or the side it sits at; null for a text placed otherwise. */
function textHolder(x: SceneText, fact: DiagramText | undefined): string | null {
  if (x.place === "cell") return fact?.layer ?? null;
  if (x.place === "side") return fact?.side ?? null;
  return null;
}

/** Each text as drawn: where it sits and in what, how far along its side, its size and how many lines it takes. */
function drawnTextsOf(facts: Diagram, scene: Scene): DrawnText[] {
  return (scene.texts ?? []).map((x) => {
    const fact = facts.texts?.find((t) => t.id === x.id);
    return {
      id: x.id,
      place: x.place,
      in: textHolder(x, fact),
      at: x.place === "side" ? (fact?.at ?? 0) : null,
      width: Math.round(x.rect.w),
      height: Math.round(x.rect.h),
      lines: new Set(x.text.runs.map((r) => r.y)).size,
    };
  });
}

/** The legend's entries in its grid order, each field it lacks as null. */
function drawnLegendOf(facts: Diagram): DrawnLegend[] {
  return legendEntries(facts, themeOf(facts).paint).map((it) => ({
    id: it.id,
    width: it.width ?? null,
    text: it.text ?? null,
  }));
}

/** The agent's layer with the most nodes of its own, attached ones left out; ties go to the first. */
function fullestOf(d: Diagram): Counts["fullest"] {
  let fullest: Counts["fullest"] = null;
  for (const layer of d.layers.filter((l) => !attachRow(l.id))) {
    const count = nodesIn(d, layer).filter((n) => n.attach === undefined).length;
    if (fullest === null || count > fullest.nodes) fullest = { id: layer.id, nodes: count };
  }
  return fullest;
}

/**
 * One gutter for each pair of neighbouring layers of the agent's that have a span, top to bottom: a row the engine
 * adds between them lies inside the gutter.
 */
function guttersOf(g: Ground, comp: Composition, at: Point[]): Gutter[] {
  const gutters: Gutter[] = [];
  const drawn = g.d.layers.filter((l) => g.spans.has(l.id) && !attachRow(l.id));
  drawn.forEach((l, i) => {
    const next = drawn[i + 1];
    const a = g.spans.get(l.id);
    const b = next === undefined ? undefined : g.spans.get(next.id);
    if (next === undefined || a === undefined || b === undefined) return;
    gutters.push({
      above: l.id,
      below: next.id,
      ...gutterOf([a.y1, b.y0], g.scene, comp, at),
    });
  });
  return gutters;
}

/** The drawing as discrete facts: the counts, the composition and gutters, and each node, edge, group, wall, note, text and legend entry. */
export function drawing(facts: Diagram, scene: Scene): Drawing {
  // Attached nodes count in the rows they are drawn in.
  const d = placeAttached(facts);
  const g: Ground = { d, scene, rects: rectsOf(scene), spans: spansOf(scene) };
  const { points, pairs, at } = crossingsOf(scene.edges);
  const bundles = bundlesOf(scene.edges);
  const edges = drawnEdgesOf(g, crossedBy(pairs), bundles);
  const nodes = drawnNodesOf(g, edges);
  const comp = composition(scene, (a, b) => bundles.get(a)?.has(b) === true);
  return {
    aside: asideNodes(scene),
    composition: comp,
    gutters: guttersOf(g, comp, at),
    counts: countsOf({ d, scene, nodes, edges, comp, crossings: points, fullest: fullestOf(d) }),
    nodes,
    edges,
    groups: drawnGroupsOf(scene),
    walls: drawnWallsOf(scene),
    notes: drawnNotesOf(scene),
    texts: drawnTextsOf(facts, scene),
    legend: drawnLegendOf(facts),
  };
}

/**
 * For each sort of edge between a node of the group and one end outside it, each node's first such edge. The key of a
 * sort holds its direction, its end outside the group and its look: kind, label, weight and arrowheads.
 */
function firstEdgesBySort(d: Diagram, inside: Set<string>): Map<string, Map<string, string>> {
  const by = new Map<string, Map<string, string>>();
  const followed = withFollowedWeights(d);
  const labels = labelsOf(followed);
  for (const e of followed.edges) {
    for (const [inner, end, way] of [
      [e.from, e.to, "out"],
      [e.to, e.from, "in"],
    ] as const) {
      if (!inside.has(inner) || endNodes(d, end).some((n) => inside.has(n))) continue;
      const look = [
        builtInType(followed.types, e.type),
        labels.get(e.id)?.text ?? "",
        e.weight ?? "thin",
        e.both === true,
      ];
      const key = JSON.stringify([way, end, ...look]);
      const firsts = by.get(key) ?? new Map<string, string>();
      if (!firsts.has(inner)) firsts.set(inner, e.id);
      by.set(key, firsts);
    }
  }
  return by;
}

/**
 * The groups each of whose nodes, two or more, has an edge to one end outside the group, or from it, the edges alike in
 * kind, label, weight and arrowheads, with those edges (specs/decisions, "An edge from every node of a group is a warning").
 * A group inside another that has the same edges is left out.
 */
function edgesPerMember(d: Diagram): { group: string; edges: string[] }[] {
  const found: { group: string; key: string; edges: string[] }[] = [];
  const parts = new Set(partsOf(d).keys());
  for (const g of d.groups ?? []) {
    // An attached node is a part of its node and has no edge of its own: the group's nodes are the others.
    const endIds = endNodes(d, g.id).filter((id) => !parts.has(id));
    if (endIds.length < 2) continue;
    for (const [key, firsts] of firstEdgesBySort(d, new Set(endIds))) {
      if (firsts.size === endIds.length)
        found.push({ group: g.id, key, edges: endIds.map((b) => firsts.get(b) ?? "") });
    }
  }
  return found
    .filter((x) => {
      const outer = groupChain(d.groups, x.group).slice(1);
      return !found.some((o) => o.key === x.key && outer.includes(o.group));
    })
    .map(({ group, edges }) => ({ group, edges }));
}

/** Each attached node, a part of its node, with the node it is attached to. */
function partsOf(d: Diagram): Map<string, string> {
  return new Map(
    everyNode(d).flatMap((n) => (n.attach === undefined ? [] : [[n.id, n.attach] as const])),
  );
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
  const d = placeAttached(facts);
  const bars = barsOf(d);
  const reached = new Set(
    d.edges
      .flatMap((e) => [e.from, e.to])
      .filter((id) => endKind(d, id) !== "node")
      .flatMap((id) => endNodes(d, id)),
  );
  const edgeCount = new Map(dr.nodes.map((b) => [b.id, b.edges]));
  const lonely = (id: string) => (edgeCount.get(id) ?? 0) === 0 && !reached.has(id);
  // An attached node is a part of its node, which no edge ends at: it is reached when its node is.
  const parts = partsOf(d);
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
      .filter((b) => lonely(b.id) && lonely(parts.get(b.id) ?? b.id))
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
