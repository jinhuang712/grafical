// Edges between neighbours in one layer run straight sideways (specs/decisions, "Our own gap router"): from one
// node's side to the other's, at the layer's middle. Which edges do, and where on the
// side, depends only on the facts and the measured labels, so that placement can
// leave room for the labels before anything is routed.
//
// A pair of neighbours holds as many unlabelled edges as fit on the smaller side.
// With a label, it holds at most two lines. A single label sits on its edge. Two sit
// above the upper edge and below the lower one, inside the layer. The others go round
// through the gutter below the layer.

import type { Diagram } from "../../objects/diagram.ts";
import { cmpIds } from "../base/ids.ts";
import { ROUTE } from "../base/sizes.ts";
import { round4 } from "../base/snap.ts";
import type { Rows } from "../grid/cells.ts";
import { cellBox, layerHeights, shapesOf } from "./size.ts";

export interface SideSlot {
  /** y of the edge, from the middle of the layer. */
  offset: number;
  label: "above" | "below" | "on" | undefined;
  /** The ids of the two neighbours, left first. */
  left: string;
  right: string;
}

/** Least distance between two edges on one side, and between an edge and a corner. */
const PITCH = ROUTE.portPitch;
/** The tighter pitch edges on a side take where the preferred one does not fit. */
const TIGHT = 8;

/** The pitch for this many edges on a side this high, or undefined if they do not fit. */
export function sidePitch(count: number, h: number): number | undefined {
  const room = h - 2 * ROUTE.portMin;
  if ((count - 1) * PITCH <= room) return PITCH;
  if ((count - 1) * TIGHT <= room) return TIGHT;
  return undefined;
}

/** Where a node stands: its layer, its order in the layer, and the height it takes there. */
interface Spot {
  layer: number;
  order: number;
  h: number;
}

/** Two neighbours in a layer, left first, the height of the shorter, and the edges between them. */
interface Pair {
  left: string;
  right: string;
  h: number;
  ids: string[];
}

/** An edge of the diagram. */
type Edge = Diagram["edges"][number];

/** What sideways edges need to know of their labels. */
interface Labels {
  /** The one-line width of an edge's label, or undefined for none. */
  w: (id: string) => number | undefined;
  /** The height of an edge's label's box. */
  h: (id: string) => number;
  /** Whether an edge's label may sit on its edge. */
  rides: (id: string) => boolean;
}

/** An edge that runs sideways, with where its label goes. */
type SideEdge = { id: string; label: SideSlot["label"] };

/** Where what takes each cell stands, the first time it appears: a text between two nodes keeps them apart. */
function spotsOf(d: Diagram, rows: Rows): Map<string, Spot> {
  const at = new Map<string, Spot>();
  // compute() has sized every node (size.ts); a node takes its layer's height.
  const shape = shapesOf(d);
  const heights = layerHeights(d, rows);
  rows.forEach((row, layer) => {
    row.forEach((o, order) => {
      if (!at.has(o.id))
        at.set(o.id, { layer, order, h: heights.get(o.id) ?? cellBox(o, shape).h });
    });
  });
  return at;
}

/** Whether an edge joins two neighbours of one layer, and no stated top or bottom sends it round. */
function sideways(e: Edge, u: Spot | undefined, v: Spot | undefined): boolean {
  if (u === undefined || v === undefined || e.from === e.to || u.layer !== v.layer) return false;
  if (Math.abs(u.order - v.order) !== 1) return false;
  // A stated top or bottom goes round through a gutter (specs/decisions, "An agent may state the side of an edge").
  return ![e.out, e.in].some((s) => s === "top" || s === "bottom");
}

/** The pairs of neighbours that sideways edges join, by key, with their edges in id order. */
function pairsOf(d: Diagram, at: Map<string, Spot>): Map<string, Pair> {
  const pairs = new Map<string, Pair>();
  for (const e of [...d.edges].sort((a, b) => cmpIds(a.id, b.id))) {
    const u = at.get(e.from);
    const v = at.get(e.to);
    if (!sideways(e, u, v) || u === undefined || v === undefined) continue;
    const [left, right] = u.order < v.order ? [e.from, e.to] : [e.to, e.from];
    const key = `${left}\u0000${right}`;
    const p = pairs.get(key) ?? { left, right, h: Math.min(u.h, v.h), ids: [] };
    p.ids.push(e.id);
    pairs.set(key, p);
  }
  return pairs;
}

/** As many unlabelled edges as fit on the smaller side. */
function plainEdges(p: Pair, plain: string[]): SideEdge[] {
  let count = plain.length;
  while (count > 0 && sidePitch(count, p.h) === undefined) count--;
  return plain.slice(0, count).map((id) => ({ id, label: undefined }));
}

/** One or two edges, the first labelled: two only while each label stays inside the layer. */
function labelledEdges(p: Pair, fits: string[], plain: string[], labels: Labels): SideEdge[] {
  const first = fits[0] as string;
  const second = fits[1] ?? plain[0];
  const secondLabelled = second !== undefined && fits.includes(second);
  // Two edges are 16 px apart; each label must stay inside the layer.
  const below = secondLabelled ? labels.h(second) : 0;
  const two = p.h / 2 >= PITCH / 2 + ROUTE.labelGap + Math.max(labels.h(first), below);
  const both = two && secondLabelled;
  const out: SideEdge[] = [{ id: first, label: !both && labels.rides(first) ? "on" : "above" }];
  if (second !== undefined && two) out.push({ id: second, label: both ? "below" : undefined });
  return out;
}

/** The edges of a pair that run sideways, with where their labels go; the others go round. */
function sideEdgesOf(p: Pair, labels: Labels): SideEdge[] {
  const labelled = p.ids.filter((id) => (labels.w(id) ?? 0) > 0);
  const fits = labelled.filter((id) => (labels.w(id) ?? 0) <= ROUTE.sideLabelMax);
  const plain = p.ids.filter((id) => !labelled.includes(id));
  if (labelled.length === 0) return plainEdges(p, plain);
  if (fits.length === 0) return plain.slice(0, 1).map((id) => ({ id, label: undefined }));
  return labelledEdges(p, fits, plain, labels);
}

/**
 * The sideways edges and their lines. `labelW` gives the one-line width of an
 * edge's label, or undefined for none; `labelH` the height of its label's box;
 * `rides` whether its label may sit on its edge.
 */
export function planSideways(
  d: Diagram,
  rows: Rows,
  labelW: (id: string) => number | undefined,
  labelH: (id: string) => number,
  rides: (id: string) => boolean,
): Map<string, SideSlot> {
  const labels: Labels = { w: labelW, h: labelH, rides };
  const pairs = pairsOf(d, spotsOf(d, rows));
  const out = new Map<string, SideSlot>();
  for (const key of [...pairs.keys()].sort(cmpIds)) {
    const p = pairs.get(key);
    if (p === undefined) continue;
    const sideEdges = sideEdgesOf(p, labels);
    const pitch = sidePitch(sideEdges.length, p.h) ?? TIGHT;
    sideEdges.forEach((slot, i) => {
      out.set(slot.id, {
        offset: round4((i - (sideEdges.length - 1) / 2) * pitch),
        label: slot.label,
        left: p.left,
        right: p.right,
      });
    });
  }
  return out;
}
