// Edge ends (specs/decisions, "Edges that end at containers"). An edge joins two nodes, or a node and a container,
// or two containers. A container is a group, drawn as its system box, a layer,
// drawn as a band across the diagram once an edge ends at it, or a lane (specs/decisions, "Lanes run one way").
// The rules here are facts, decided from layers and order alone, so they are
// operation errors:
// - an end must exist, and a group or lane end must hold at least one node. A layer
//   with no node may be an end, drawn as a bar, when the other end holds one. A bar may
//   cross a group's frame (specs/decisions, "A layer with no node as one bar"); the layout's check
//   refuses one that would cover the group's title;
// - an edge passes a bar between its ends only when it says it may;
// - neither end may lie inside the other, and a layer may not cross a column lane;
// - two lanes are never the ends of one edge: neighbouring lanes share a border;
// - an end that shares a layer with a group meets the group's side, so nothing may
//   stand between them in that layer.

import type { Facts, OpError } from "../../core/errors.ts";
import { closest } from "../file/suggest.ts";
import type { Diagram } from "./diagram.ts";
import type { Edge } from "./edge.ts";
import { groupNodes } from "./group.ts";
import { laneNodes, laneRun } from "./lane.ts";
import { everyNode } from "./node.ts";

export type EndKind = "node" | "group" | "layer" | "lane";

/** What an id names that an edge may end at, or undefined when nothing has that id. */
export function endKind(d: Diagram, id: string): EndKind | undefined {
  if (everyNode(d).some((n) => n.id === id)) return "node";
  if ((d.groups ?? []).some((g) => g.id === id)) return "group";
  if (d.layers.some((l) => l.id === id)) return "layer";
  if ((d.lanes ?? []).some((x) => x.id === id)) return "lane";
  return undefined;
}

/** Every id an edge may end at, for suggestions. */
export function endIds(d: Diagram): string[] {
  return [
    ...everyNode(d).map((n) => n.id),
    ...(d.groups ?? []).map((g) => g.id),
    ...d.layers.map((l) => l.id),
    ...(d.lanes ?? []).map((x) => x.id),
  ];
}

/** The node ids an end holds: itself for a node, its nodes through every level for a group, its nodes for a layer or lane. */
export function endNodes(d: Diagram, id: string): string[] {
  const kind = endKind(d, id);
  if (kind === "node") return [id];
  if (kind === "group") return groupNodes(d, id).map((n) => n.id);
  if (kind === "layer") return d.layers.find((l) => l.id === id)?.nodes.map((n) => n.id) ?? [];
  if (kind === "lane") return laneNodes(d, id);
  return [];
}

/** A layer with no node: an edge that ends at it draws it as a bar. */
export function isBar(d: Diagram, id: string): boolean {
  return d.layers.some((l) => l.id === id && l.nodes.length === 0);
}

/**
 * The layers drawn as bars: those with no node that an edge ends at or that have a look
 * (specs/decisions, "A layer with no node as one bar", "Layers unseen, groups as systems").
 */
export function barLayers(d: Diagram): Set<string> {
  const ends = new Set(d.edges.flatMap((e) => [e.from, e.to]));
  return new Set(
    d.layers
      .filter((l) => l.nodes.length === 0 && (ends.has(l.id) || l.look !== undefined))
      .map((l) => l.id),
  );
}

/** The first bar strictly between an edge's ends, top to bottom, if any. */
function barBetween(d: Diagram, bars: Set<string>, a: string, b: string): string | undefined {
  const ra = endLayers(d, a);
  const rb = endLayers(d, b);
  if (ra === undefined || rb === undefined) return undefined;
  const [lo, hi] = gapBetween(ra, rb);
  return d.layers.slice(lo + 1, Math.max(lo + 1, hi)).find((l) => bars.has(l.id))?.id;
}

/** The last layer above and the first below the gap between two layer spans; [0, 0] when they overlap. */
function gapBetween(ra: [number, number], rb: [number, number]): [number, number] {
  if (ra[1] < rb[0]) return [ra[1], rb[0]];
  if (rb[1] < ra[0]) return [rb[1], ra[0]];
  return [0, 0];
}

/** The layers an end covers, first and last. Undefined for an empty group or lane. */
export function endLayers(d: Diagram, id: string): [number, number] | undefined {
  const kind = endKind(d, id);
  if (kind === "layer") {
    const r = d.layers.findIndex((l) => l.id === id);
    return r < 0 ? undefined : [r, r];
  }
  const inside = new Set(endNodes(d, id));
  const spanned: number[] = [];
  d.layers.forEach((l, r) => {
    if (l.nodes.some((n) => inside.has(n.id))) spanned.push(r);
  });
  if (spanned.length === 0) return undefined;
  return [spanned[0] as number, spanned[spanned.length - 1] as number];
}

/**
 * Where an edge between ends a and b meets them: across layers (a's layers all above
 * or all below b's), or beside each other in a shared layer, given as that layer and
 * the order of the two nodes that face each other in it. Undefined when the ends
 * share layers but no layer has them side by side with nothing between.
 */
export type Meeting = { kind: "across" } | { kind: "beside"; layer: number; a: string; b: string };

/** Where an edge between ends a and b meets them, as the Meeting type says. */
export function meeting(d: Diagram, a: string, b: string): Meeting | undefined {
  const ra = endLayers(d, a);
  const rb = endLayers(d, b);
  if (ra === undefined || rb === undefined) return undefined;
  if (ra[1] < rb[0] || rb[1] < ra[0]) return { kind: "across" };
  const inA = new Set(endNodes(d, a));
  const inB = new Set(endNodes(d, b));
  const lo = Math.max(ra[0], rb[0]);
  const hi = Math.min(ra[1], rb[1]);
  for (let r = lo; r <= hi; r++) {
    const pair = facing(d.layers[r]?.nodes ?? [], inA, inB);
    if (pair !== undefined) return { kind: "beside", layer: r, a: pair[0], b: pair[1] };
  }
  return undefined;
}

/** The nodes of a and of b that face each other in one layer with nothing between, a's first. */
function facing(
  nodes: { id: string }[],
  inA: Set<string>,
  inB: Set<string>,
): [string, string] | undefined {
  const ia = nodes.map((n, k) => (inA.has(n.id) ? k : -1)).filter((k) => k >= 0);
  const ib = nodes.map((n, k) => (inB.has(n.id) ? k : -1)).filter((k) => k >= 0);
  if (ia.length === 0 || ib.length === 0) return undefined;
  const aLeft = Math.max(...ia) < Math.min(...ib);
  const [l, rr] = aLeft ? [Math.max(...ia), Math.min(...ib)] : [Math.max(...ib), Math.min(...ia)];
  if (rr - l !== 1) return undefined;
  const na = nodes[aLeft ? l : rr]?.id as string;
  const nb = nodes[aLeft ? rr : l]?.id as string;
  return [na, nb];
}

/** The first layer two ends share, and the nodes that stand between them there. */
function between(d: Diagram, a: string, b: string): Facts {
  const inA = new Set(endNodes(d, a));
  const inB = new Set(endNodes(d, b));
  for (const layer of d.layers) {
    const ia = layer.nodes.flatMap((n, k) => (inA.has(n.id) ? [k] : []));
    const ib = layer.nodes.flatMap((n, k) => (inB.has(n.id) ? [k] : []));
    if (ia.length === 0 || ib.length === 0) continue;
    const [l, r] =
      Math.max(...ia) < Math.min(...ib)
        ? [Math.max(...ia), Math.min(...ib)]
        : [Math.max(...ib), Math.min(...ia)];
    const nodes = layer.nodes
      .slice(l + 1, Math.max(l + 1, r))
      .filter((n) => !inA.has(n.id) && !inB.has(n.id))
      .map((n) => n.id);
    return { layer: layer.id, nodes };
  }
  return {};
}

/** The rules for each edge's two ends. `index` goes on every error. */
export function checkEnds(d: Diagram, index: number): OpError[] {
  const ids = endIds(d);
  const bars = barLayers(d);
  return d.edges.flatMap((e, ei) => {
    const missing = missingEnds(d, ids, e, ei, index);
    if (missing.length > 0) return missing;
    const wrong = wrongEnds(d, bars, e);
    return wrong === undefined
      ? []
      : [{ code: wrong.code, index, field: `edges[${ei}]`, found: e.id, facts: wrong.facts }];
  });
}

/** The errors for an edge's ends that are unknown, or are a group or lane that holds no node. */
function missingEnds(d: Diagram, ids: string[], e: Edge, ei: number, index: number): OpError[] {
  const errors: OpError[] = [];
  for (const end of ["from", "to"] as const) {
    const id = e[end];
    const kind = endKind(d, id);
    if (kind === undefined) {
      errors.push({
        code: "unknown-node",
        index,
        field: `edges[${ei}].${end}`,
        found: id,
        facts: { near: closest(id, ids) },
      });
    } else if (kind !== "node" && endLayers(d, id) === undefined) {
      errors.push({
        code: "empty-container",
        index,
        field: `edges[${ei}].${end}`,
        found: id,
        facts: { is: kind, count: 0, min: 1, edge: e.id },
      });
    }
  }
  return errors;
}

/** The code and facts of the first rule two known ends break. */
interface EndFault {
  code: OpError["code"];
  facts: Facts;
}

/** The first rule an edge's known ends break: a bar between them, their kinds, nesting, or no meeting. */
function wrongEnds(d: Diagram, bars: Set<string>, e: Edge): EndFault | undefined {
  const bar = e.pass === true ? undefined : barBetween(d, bars, e.from, e.to);
  if (bar !== undefined)
    return { code: "bar-crossed", facts: { ends: [e.from, e.to], layer: bar } };
  const fromKind = endKind(d, e.from);
  const toKind = endKind(d, e.to);
  if (fromKind === "node" && toKind === "node") return undefined;
  // A bar is met straight past the other end, so the other end must hold a node.
  if (isBar(d, e.from) && isBar(d, e.to))
    return { code: "bar-to-bar", facts: { ends: [e.from, e.to] } };
  if (fromKind === "lane" && toKind === "lane") {
    return { code: "lane-to-lane", facts: { lanes: [e.from, e.to] } };
  }
  return nestedEnds(d, e, fromKind, toKind) ?? blockedEnds(d, e);
}

/** An edge-inside fault when one end lies inside the other or their layers meet. */
function nestedEnds(
  d: Diagram,
  e: Edge,
  fromKind: EndKind | undefined,
  toKind: EndKind | undefined,
): EndFault | undefined {
  const a = new Set(endNodes(d, e.from));
  const shared = endNodes(d, e.to).filter((n) => a.has(n));
  if (shared.length === 0 && !layersMeet(d, e, fromKind, toKind)) return undefined;
  return {
    code: "edge-inside",
    facts: { ends: [e.from, e.to], ...(shared.length > 0 ? { nodes: shared } : {}) },
  };
}

/**
 * Whether two ends overlap by layers: a layer crosses every column lane, and a layer, or a
 * layer lane that covers whole layers as a layer does, overlaps an end whose layers it shares.
 */
function layersMeet(
  d: Diagram,
  e: Edge,
  fromKind: EndKind | undefined,
  toKind: EndKind | undefined,
): boolean {
  const crossing =
    (fromKind === "layer" || toKind === "layer") &&
    (fromKind === "lane" || toKind === "lane") &&
    laneRun(d) === "columns";
  if (crossing) return true;
  const layerLike = (k: EndKind | undefined) =>
    k === "layer" || (k === "lane" && laneRun(d) === "layers");
  if (!layerLike(fromKind) && !layerLike(toKind)) return false;
  const ra = endLayers(d, e.from) as [number, number];
  const rb = endLayers(d, e.to) as [number, number];
  return !(ra[1] < rb[0] || rb[1] < ra[0]);
}

/** An edge-blocked fault when the ends share layers but never stand side by side. */
function blockedEnds(d: Diagram, e: Edge): EndFault | undefined {
  if (meeting(d, e.from, e.to) !== undefined) return undefined;
  return { code: "edge-blocked", facts: { ends: [e.from, e.to], ...between(d, e.from, e.to) } };
}
