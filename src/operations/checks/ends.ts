// The ends of each edge (specs/decisions, "Edges that end at containers"), checked over the whole diagram: what
// objects/members.ts and objects/meeting.ts say of an end, held against the rules for the two ends of one edge.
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
import { barLayers, isBar } from "../../objects/bars.ts";
import type { Diagram } from "../../objects/diagram.ts";
import type { Edge } from "../../objects/edge.ts";
import { closest } from "../../objects/file/suggest.ts";
import { meeting } from "../../objects/meeting.ts";
import { type EndKind, endIds, endKind, endLayers, endNodes } from "../../objects/members.ts";
import { nodesIn } from "../../objects/places.ts";
import { laneRun } from "../../objects/runs.ts";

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

/** The first layer two ends share, and the nodes that stand between them there. */
function between(d: Diagram, a: string, b: string): Facts {
  const inA = new Set(endNodes(d, a));
  const inB = new Set(endNodes(d, b));
  for (const layer of d.layers) {
    const all = nodesIn(d, layer);
    const ia = all.flatMap((n, k) => (inA.has(n.id) ? [k] : []));
    const ib = all.flatMap((n, k) => (inB.has(n.id) ? [k] : []));
    if (ia.length === 0 || ib.length === 0) continue;
    const [l, r] =
      Math.max(...ia) < Math.min(...ib)
        ? [Math.max(...ia), Math.min(...ib)]
        : [Math.max(...ib), Math.min(...ia)];
    const nodes = all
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
