// The bands (DECISIONS.md, "Edges that end at containers", "Layers unseen, groups as systems"): the layers an edge ends
// at or that have a look, drawn across the content, each with its label in its head, and the stretches of a head or a
// bar that a label keeps clear of.

import { laneRun } from "../../objects/runs.ts";
import { firstClear } from "../base/along.ts";
import { BAND, GROUP } from "../base/sizes.ts";
import type { PLayer } from "../place/across.ts";
import { reach } from "../place/group-frames.ts";
import type { bars } from "./bars.ts";

type Barred = ReturnType<typeof bars>;
/** A layer drawn as a band or a bar: its label, where that starts and how wide it is, and whether it is a bar. */
interface BandLayer {
  id: string;
  label?: string;
  labelX: number;
  labelW: number;
  bar: boolean;
  blocked?: true;
  /** true: a bar's label sits at the fraction the agent stated. */
  stated?: true;
}

/** How far the nodes and groups reach across: the content's left and right, or infinite with none. */
function contentReach(c: Barred): { contentLeft: number; contentRight: number } {
  let contentLeft = Number.POSITIVE_INFINITY;
  let contentRight = Number.NEGATIVE_INFINITY;
  for (const n of c.nodes.values()) {
    contentLeft = Math.min(contentLeft, n.x);
    contentRight = Math.max(contentRight, n.x + n.w);
  }
  for (const g of c.groups) {
    const [x0, x1] = reach(g);
    contentLeft = Math.min(contentLeft, x0);
    contentRight = Math.max(contentRight, x1);
  }
  return { contentLeft, contentRight };
}

/** The bands: layers an edge ends at or that have a look. */
export function bands(c: Barred) {
  // Bands (DECISIONS.md, "Edges that end at containers", "Layers unseen, groups as systems"): the layers an edge ends at or
  // that have a look, drawn across the content. Each band's label sits in its head above the layer, at the content's
  // left edge.
  const { contentLeft, contentRight } = contentReach(c);
  /** Where a layer's label starts at a fraction of its head, its own point meeting the head's. */
  const headX = (at: number, w: number) => {
    const left = contentLeft - BAND.padX + BAND.labelInset;
    const right = contentRight + BAND.padX - BAND.labelInset;
    return left + at * (right - left - w);
  };
  const bandLayers = new Map<number, BandLayer>();
  const content = { contentLeft, contentRight, headX };
  c.layers.forEach((l, i) => {
    if (!c.ends.bands.has(l.id) || !Number.isFinite(contentLeft)) return;
    bandLayers.set(i, bandLayer(c, content, l, i));
  });

  return { ...c, contentLeft, contentRight, headX, bandLayers };
}

/** Where the content reaches across, and where a layer's label starts at a fraction of its head. */
interface Content {
  contentLeft: number;
  contentRight: number;
  headX: (at: number, w: number) => number;
}

/** The text of the label on the lane `id`, or nothing when there is no such lane. */
function laneText(c: Barred, id: string | undefined): string | undefined {
  const lane = c.d.lanes?.find((x) => x.id === id);
  return lane === undefined ? undefined : c.labels.get(lane.id)?.text;
}

/** Where the label of the i-th layer sits along its head, or nothing when it states no place. */
export function layerAt(c: Barred, i: number): number | undefined {
  const layer = c.d.layers[i];
  return layer === undefined ? undefined : c.labels.get(layer.id)?.at;
}

/** The band of layer l, the i-th, with its label and where that starts. */
function bandLayer(c: Barred, content: Content, l: PLayer, i: number): BandLayer {
  const { d } = c;
  const { contentLeft } = content;
  const bar = c.ends.bars.has(l.id);
  // The lane already says it (DECISIONS.md, "Layers unseen, groups as systems").
  const laneId = d.layers.find((x) => x.id === l.id)?.lane;
  const inLane = laneText(c, laneId) === l.label;
  const label = inLane ? undefined : l.label;
  // A layer with no label draws no name (DECISIONS.md, "Layers unseen, groups as systems"), and its band has no head.
  if (label === undefined) {
    const labelX = contentLeft - BAND.padX + BAND.labelInset;
    return { id: l.id, labelX, labelW: 0, bar };
  }
  const labelW = c.m.measure(label, c.T["layer-label"]).width;
  // A bar's label is seated once the edges that pass it are routed, in the across stage.
  if (bar) return { id: l.id, label, labelX: Number.NaN, labelW, bar: true };
  const fraction = layerAt(c, i);
  if (fraction !== undefined) {
    return { id: l.id, label, labelX: content.headX(fraction, labelW), labelW, bar: false };
  }
  return {
    id: l.id,
    label,
    labelX: freeHead(content, l, labelW, cutsAt(c, i)),
    labelW,
    bar: false,
  };
}

/**
 * Where the frames cut the head above layer i, from the left: each side of a column lane and of a group that runs down
 * through it. A group whose top layer is i starts below the head, under its label. A band's label lies wholly inside or outside each frame,
 * as every text does; its place is settled before anything is drawn, so it reads the frames as placed.
 */
function cutsAt(c: Barred, i: number): [number, number][] {
  const cuts: [number, number][] = [];
  for (const g of c.placement.groups) {
    if (g.top < i && g.bottom >= i) cuts.push([g.x0, g.x0], [g.x1, g.x1]);
  }
  if (laneRun(c.d) === "columns") {
    for (const l of c.placement.lanes) cuts.push([l.x0, l.x0], [l.x1, l.x1]);
  }
  return cuts;
}

/** A stretch across a band's head or a bar that a label keeps a group's clearance from, from its left to its right. */
export type Taken = [number, number];

/** Whether a label w wide at x comes nearer a taken stretch than a group keeps clear. */
export const hitsTaken = (taken: Taken[], x: number, w: number) =>
  taken.some((s) => s[0] - GROUP.clear < x + w && x < s[1] + GROUP.clear);

/**
 * The first place from the left along a band's head or a bar, from inside its left end to inside its right, where a
 * label w wide keeps a group's clearance from every taken stretch; undefined for none.
 */
export function firstOnHead(
  { contentLeft, contentRight }: { contentLeft: number; contentRight: number },
  taken: Taken[],
  w: number,
): number | undefined {
  const lo = contentLeft - BAND.padX + BAND.labelInset;
  const hi = contentRight + BAND.padX - BAND.labelInset - w;
  return firstClear({ lo, hi }, "up", (x) => !hitsTaken(taken, x, w));
}

/**
 * Where a band's label w wide starts: above the first stretch of its layer with no node below it, so that no edge
 * into a node's top must cross it, and no frame's side across it; failing that, left of the content.
 */
function freeHead(content: Content, l: PLayer, w: number, cuts: Taken[]): number {
  const taken: Taken[] = [...l.nodes.map((n): Taken => [n.x, n.x + n.w]), ...cuts];
  return firstOnHead(content, taken, w) ?? content.contentLeft - BAND.padX - w - GROUP.clear;
}
