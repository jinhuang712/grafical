import { laneRun, wallRun } from "../../objects/runs.ts";
import { firstClear } from "../base/along.ts";
import { cmpIds } from "../base/ids.ts";
import { BAND, BAR, GROUP, LANE, WALL } from "../base/sizes.ts";
import { centreX, type PLayer, type PNode, reach } from "../place/across.ts";
import { routeAcross } from "../route/index.ts";
import type { RouteExtra } from "../route/types.ts";
import type { sides } from "./measure.ts";

type Sided = ReturnType<typeof sides>;
/** Where an edge meets a bar: the edge, which of its ends, and the x of its other end. */
type Meet = { edge: string; side: "from" | "to"; x: number };
/** Spans across, by layer or gap, that an edge may not take. */
type Spans<K> = Map<K, [number, number][]>;

/** The bars: layers with no node that an edge ends at. */
export function bars(c: Sided) {
  const { ends, layers, nodes, refined } = c;
  // Bars (specs/decisions, "A layer with no node as one bar"): a layer with no node that an edge ends at, or that has a look,
  // is one bar high, and each edge meets it straight past its other end. The router knows only nodes, so a
  // narrow stand-in sits in the bar there, shared by edges whose other ends lie close.
  const barStands = new Map<number, PNode[]>();
  const standOf = new Map<string, { from?: string; to?: string }>();
  for (const l of layers) {
    if (!ends.bars.has(l.id)) continue;
    l.layerH = BAR.h;
    barStands.set(l.index, standsOf(l, nearRuns(meetsOf(c, l)), standOf));
  }
  const routeEdges = refined.map((e) => {
    const s = standOf.get(e.id);
    return s === undefined ? e : { ...e, from: s.from ?? e.from, to: s.to ?? e.to };
  });
  const routeLayers = layers.map((l) => {
    const stands = barStands.get(l.index);
    return stands === undefined ? l : { ...l, nodes: stands };
  });
  const routeNodes = new Map(nodes);
  for (const stands of barStands.values()) for (const n of stands) routeNodes.set(n.id, n);

  return { ...c, barStands, standOf, routeEdges, routeLayers, routeNodes };
}

/** Where the edges meet bar l, from left to right: at the x of each edge's other end. */
function meetsOf(c: Sided, l: PLayer): Meet[] {
  const meets: Meet[] = [];
  for (const e of c.refined) {
    for (const side of ["from", "to"] as const) {
      const other = c.nodes.get(side === "from" ? e.to : e.from);
      if (e[side] === l.id && other !== undefined)
        meets.push({ edge: e.id, side, x: centreX(other) });
    }
  }
  return meets.sort((a, b) => a.x - b.x || cmpIds(a.edge, b.edge));
}

/** The meets in runs that lie too close for a stand-in each, so that they share one. */
function nearRuns(meets: Meet[]): Meet[][] {
  const runs: Meet[][] = [];
  for (const mt of meets) {
    const last = runs[runs.length - 1];
    const lastX = last?.[last.length - 1]?.x;
    if (last !== undefined && lastX !== undefined && mt.x - lastX < BAR.standW + BAR.standGap)
      last.push(mt);
    else runs.push([mt]);
  }
  return runs;
}

/** A stand-in node in bar l for each run of meets, noting in standOf which stand-in each edge's end meets. */
function standsOf(
  l: PLayer,
  runs: Meet[][],
  standOf: Map<string, { from?: string; to?: string }>,
): PNode[] {
  return runs.map((run, k): PNode => {
    const id = `${l.id}\u0000${k}`;
    for (const mt of run) standOf.set(mt.edge, { ...standOf.get(mt.edge), [mt.side]: id });
    const x0 = (run[0]?.x ?? 0) - BAR.standW / 2;
    const x1 = (run[run.length - 1]?.x ?? 0) + BAR.standW / 2;
    const is = { kind: "bar-end", id, bar: l.id } as const;
    return { id, is, layer: l.index, order: k, col: -1, x: x0, w: x1 - x0, h: BAR.h };
  });
}

type Barred = ReturnType<typeof bars>;
/** A layer drawn as a band or a bar: its label, where that starts and how wide it is, and whether it is a bar. */
interface BandLayer {
  id: string;
  label?: string;
  labelX: number;
  labelW: number;
  bar: boolean;
  blocked?: true;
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
  // Bands (specs/decisions, "Edges that end at containers", "Layers unseen, groups as systems"): the layers an edge ends at or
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
function layerAt(c: Barred, i: number): number | undefined {
  const layer = c.d.layers[i];
  return layer === undefined ? undefined : c.labels.get(layer.id)?.at;
}

/** The band of layer l, the i-th, with its label and where that starts. */
function bandLayer(c: Barred, content: Content, l: PLayer, i: number): BandLayer {
  const { d } = c;
  const { contentLeft } = content;
  const bar = c.ends.bars.has(l.id);
  // The lane already says it (specs/decisions, "Layers unseen, groups as systems").
  const laneId = d.layers.find((x) => x.id === l.id)?.lane;
  const inLane = laneText(c, laneId) === l.label;
  const label = inLane ? undefined : l.label;
  // A layer with no label draws no name (specs/decisions, "Layers unseen, groups as systems"), and its band has no head.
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

type Banded = ReturnType<typeof bands>;

/**
 * Where no vertical edge may pass: a band's label, above its layer, and a wall up and down, in the layers it spans
 * (specs/decisions, "Walls as space"). A group's label moves no edge: an edge across it refuses the write; nor does a
 * bar's, seated once the edges are routed (specs/decisions, "A label moves no node and no edge"). A column lane's
 * sides run the whole height: no edge runs along one.
 */
function forbidTopOf(c: Banded, laneSides: number[]): Spans<number> {
  const forbidTop: Spans<number> = new Map();
  for (const b of c.besideWalls) {
    for (let r = b.top; r <= b.bottom; r++) {
      forbidTop.set(r, [...(forbidTop.get(r) ?? []), [b.x0, b.x1]]);
    }
  }
  forbidBandLabels(c, forbidTop);
  forbidLaneSides(c, laneSides, forbidTop);
  return forbidTop;
}

/** Adds to forbidTop the label of each band that is no bar, above its layer. */
function forbidBandLabels(c: Banded, forbidTop: Spans<number>): void {
  for (const [li, b] of c.bandLayers) {
    if (b.label === undefined || b.bar) continue;
    const list = forbidTop.get(li) ?? [];
    list.push([b.labelX - GROUP.labelClear, b.labelX + b.labelW + GROUP.labelClear]);
    forbidTop.set(li, list);
  }
}

/** Adds to forbidTop each side of a column lane, in every layer. */
function forbidLaneSides(c: Banded, laneSides: number[], forbidTop: Spans<number>): void {
  if (laneSides.length === 0) return;
  for (const l of c.layers) {
    const list = forbidTop.get(l.index) ?? [];
    for (const x of laneSides) list.push([x - LANE.lineClear, x + LANE.lineClear]);
    forbidTop.set(l.index, list);
  }
}

/**
 * Walls that run across (specs/decisions, "Walls as space"): each takes its own space in the gutter just below the
 * lowest layer of its upper side, after the gutter's tracks.
 */
function acrossWallsOf(c: Banded) {
  const { d } = c;
  return (d.walls ?? []).flatMap((w) => {
    const way = wallRun(d, w);
    if (way?.run !== "across") return [];
    const gutter = Math.max(...way.first.map((id) => c.nodes.get(id)?.layer ?? 0));
    return [{ wall: w, gutter }];
  });
}

/** Where a node or a group of that id reaches across, or nothing when there is neither. */
function spanOfId(c: Banded, id: string): number[] {
  const n = c.nodes.get(id);
  if (n !== undefined) return [n.x, n.x + n.w];
  const g = c.groups.find((x) => x.id === id);
  if (g !== undefined) return [g.x0, g.x1];
  return [];
}

/**
 * Where an edge between two nodes of a layer may not take the gutter above it: a wall across there lies between the
 * gutter's tracks and the layer, a wall up and down runs through it or reaches into it, and a lane's border runs
 * below its tracks.
 */
function closedAboveOf(
  c: Banded,
  acrossWalls: ReturnType<typeof acrossWallsOf>,
  run: ReturnType<typeof laneRun>,
): Spans<number> {
  const { d, layers } = c;
  const closedAbove: Spans<number> = new Map();
  const close = (li: number, span: [number, number]) =>
    closedAbove.set(li, [...(closedAbove.get(li) ?? []), span]);
  for (const { wall, gutter } of acrossWalls) {
    const xs = [...wall.between, ...wall.and].flatMap((id) => spanOfId(c, id));
    if (xs.length > 0)
      close(gutter + 1, [Math.min(...xs) - WALL.reach, Math.max(...xs) + WALL.reach]);
  }
  // A wall up and down reaches past its nodes, into the gutters above and below its layers.
  for (const b of c.besideWalls) for (let r = b.top; r <= b.bottom + 1; r++) close(r, [b.x0, b.x1]);
  if (run === "layers") {
    const laneOf = (i: number) => d.layers[layers[i]?.index ?? -1]?.lane;
    for (let i = 1; i < layers.length; i++) {
      if (laneOf(i) !== laneOf(i - 1)) close(i, [-Infinity, Infinity]);
    }
  }
  return closedAbove;
}

/** Where no track may run in a gap, by `${layer}:${k}`: the label of an edge that runs sideways, in the gap it crosses. */
function forbidGapOf(c: Banded): Spans<string> {
  const forbidGap: Spans<string> = new Map();
  for (const [id, x0] of c.placement.sideLabels) {
    const slot = c.sideways.get(id);
    const right = slot === undefined ? undefined : c.nodes.get(slot.right);
    const w = c.labelSizes.get(id)?.w ?? 0;
    if (right === undefined) continue;
    const key = `${right.layer}:${right.order}`;
    const list = forbidGap.get(key) ?? [];
    list.push([x0 - GROUP.labelClear, x0 + w + GROUP.labelClear]);
    forbidGap.set(key, list);
  }
  return forbidGap;
}

/** The ends, by edge id, that meet a band across layers. */
const bandEndsOf = (c: Banded) =>
  new Map(
    [...c.ends.ends].map(([id, p]) => [
      id,
      {
        from: p.from?.kind === "layer" && p.from.across,
        to: p.to?.kind === "layer" && p.to.across,
      },
    ]),
  );

/** The edges that never leave by a side: those to a column lane, and those that meet a bar at its top or bottom. */
const noSideExitOf = (c: Banded, run: ReturnType<typeof laneRun>) =>
  new Set([
    ...(run === "columns"
      ? [...c.ends.ends]
          .filter(([, p]) => p.from?.kind === "lane" || p.to?.kind === "lane")
          .map(([id]) => id)
      : []),
    // An edge meets a bar at its top or bottom, never at a stand-in's side.
    ...c.standOf.keys(),
  ]);

/** Where no edge may pass, and the routing of the edges across. */
export function forbidden(c: Banded) {
  const { d, placement } = c;
  const run = laneRun(d);
  const colLanes = run === "columns" ? placement.lanes : [];
  const laneSides = colLanes.flatMap((l, k) => (k === 0 ? [l.x0, l.x1] : [l.x1]));
  const acrossWalls = acrossWallsOf(c);
  const extra: RouteExtra = {
    sideways: c.sideways,
    forbidTop: forbidTopOf(c, laneSides),
    forbidGap: forbidGapOf(c),
    sideLabelX: placement.sideLabels,
    alone: new Set(c.ends.ends.keys()),
    bandEnds: bandEndsOf(c),
    closedAbove: closedAboveOf(c, acrossWalls, run),
    boxes: placement.groups.map((g) => ({
      id: g.id,
      x0: g.x0,
      x1: g.x1,
      top: g.top,
      bottom: g.bottom,
      members: new Set(g.members),
    })),
    laneSides,
    noSideExit: noSideExitOf(c, run),
    paint: c.theme.paint,
    types: c.d.types,
  };
  const routing = routeAcross({
    layers: c.routeLayers,
    nodes: c.routeNodes,
    edges: c.routeEdges,
    labels: c.labelSizes,
    pitch: c.sp.trackPitch,
    extra,
  });

  return { ...c, run, colLanes, acrossWalls, routing };
}
