import type { Diagram } from "../../objects/diagram.ts";
import { wallAllows } from "../../objects/members.ts";
import { everyNode } from "../../objects/places.ts";
import { laneRun, wallRun } from "../../objects/runs.ts";
import { SHAPES } from "../../shapes/index.ts";
import { drawnNode } from "../../theme/paint.ts";
import { firstClear } from "../base/along.ts";
import { cmpIds } from "../base/ids.ts";
import { BAND, BAR, GROUP, WALL } from "../base/sizes.ts";
import { columnOf } from "../grid/cells.ts";
import { centreX, type PLayer, type PNode } from "../place/across.ts";
import { reach } from "../place/group-frames.ts";
import { markRects } from "../place/size.ts";
import { routeAcross } from "../route/index.ts";
import type { RouteExtra, WallRoom } from "../route/types.ts";
import type { sides } from "./measure.ts";
import {
  closedAboveOf,
  forbidBottomOf,
  forbidThroughOf,
  forbidTopOf,
  gutterSidesOf,
  gutterTextsOf,
  type Placed,
  placedThings,
} from "./route-room.ts";

type Sided = ReturnType<typeof sides>;
/** Where an edge meets a bar: the edge, which of its ends, and the x of its other end. */
type Meet = { edge: string; side: "from" | "to"; x: number };
/** Spans across, by layer or gap, that an edge may not take. */
type Spans<K> = Map<K, [number, number][]>;

/** The bars: layers with no node that an edge ends at. */
export function bars(c: Sided) {
  const { ends, layers, nodes, refined } = c;
  // Bars (DECISIONS.md, "A layer with no node as one bar"): a layer with no node that an edge ends at, or that has a look,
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

  return { ...c, standOf, routeEdges, routeLayers, routeNodes };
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
function layerAt(c: Barred, i: number): number | undefined {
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

type Banded = ReturnType<typeof bands>;

/**
 * Walls that run across (DECISIONS.md, "Walls as space"): each takes its own space in the gutter just below the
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

/** Each column's heading across, where it has one: over the nodes of its column. */
function headingsOf(c: Banded): Placed["headings"] {
  return (c.d.columns ?? []).flatMap((col) => {
    if (c.labels.get(col.id)?.text === undefined) return [];
    const xs = c.layers
      .flatMap((l) => l.nodes)
      .filter((n) => columnOf(n.is) === col.id)
      .flatMap((n) => [n.x, n.x + n.w]);
    return xs.length === 0 ? [] : [{ id: col.id, x0: Math.min(...xs), x1: Math.max(...xs) }];
  });
}

/** What is placed before routing, as route-room.ts draws it in rows: walls, frames, and the texts whose place is known. */
function placedOf(c: Banded, acrossWalls: ReturnType<typeof acrossWallsOf>): Placed {
  const { placement } = c;
  const bandX0 = c.contentLeft - BAND.padX;
  const bandX1 = c.contentRight + BAND.padX;
  return {
    besideWalls: c.besideWalls.map((b) => ({ id: b.wall.id, ...b })),
    acrossWalls: acrossWalls.flatMap(({ wall, gutter }) => {
      const xs = [...wall.between, ...wall.and].flatMap((id) => spanOfId(c, id));
      if (xs.length === 0) return [];
      const [x0, x1] = [Math.min(...xs) - WALL.reach, Math.max(...xs) + WALL.reach];
      return [{ id: wall.id, x0, x1, gutter }];
    }),
    groups: placement.groups.map((g) => ({
      ...g,
      ...(g.titleAt === undefined ? {} : { title: { x: g.labelX, w: g.labelW, at: g.titleAt } }),
    })),
    lanes: laneRun(c.d) === "columns" ? placement.lanes : [],
    layerLanes: laneRun(c.d) === "layers" ? layerLanesOf(c) : [],
    headings: headingsOf(c),
    bars: statedBarsOf(c, bandX0, bandX1),
    nodes: nodesOf(c),
    bands: [...c.bandLayers].flatMap(([layer, b]) =>
      b.bar || !Number.isFinite(bandX0)
        ? []
        : [
            {
              id: b.id,
              x0: bandX0,
              x1: bandX1,
              layer,
              ...(b.label === undefined ? {} : { label: { x: b.labelX, w: b.labelW } }),
            },
          ],
    ),
    layers: c.layers.length,
  };
}

/** Each run of layers in one lane, where lanes run as layers: its first and last layer. */
function layerLanesOf(c: Banded): Placed["layerLanes"] {
  const laneOf = (i: number) => c.d.layers[c.layers[i]?.index ?? -1]?.lane;
  const out: Placed["layerLanes"] = [];
  c.layers.forEach((_, i) => {
    const id = laneOf(i);
    const last = out[out.length - 1];
    if (id === undefined) return;
    if (last !== undefined && last.id === id && last.last === i - 1) last.last = i;
    else out.push({ id, first: i, last: i });
  });
  return out;
}

/**
 * Each bar whose label sits at the agent's stated fraction, with the label where it sits along the bar: as wide as
 * the group's clearance the checker keeps it from the edges that pass it, past a text's.
 */
function statedBarsOf(c: Banded, x0: number, x1: number): Placed["bars"] {
  const more = GROUP.clear - GROUP.labelClear;
  return [...c.bandLayers].flatMap(([layer, b]) => {
    const at = layerAt(c, layer);
    if (!b.bar || b.label === undefined || at === undefined || !Number.isFinite(x0)) return [];
    const label = { x: c.headX(at, b.labelW) - more, w: b.labelW + 2 * more };
    return [{ id: b.id, x0, x1, layer, label }];
  });
}

/** Each node across with its corner marks, whose place its node's fixes. */
function nodesOf(c: Banded): Placed["nodes"] {
  const types = new Map(everyNode(c.d).map((n) => [n.id, n.type] as const));
  return c.layers.flatMap((l, layer) =>
    l.nodes.flatMap((n) => {
      const marks = c.marks.get(n.id);
      const type = types.get(n.id);
      if (marks === undefined || type === undefined) return [];
      const shape = SHAPES[drawnNode(c.theme.paint, c.d.types, type).shape];
      const rects = markRects(marks, { x: n.x, y: 0, w: n.w, h: 0 }, c.m, shape);
      const corners = rects.filter((r) => r.slot !== "left");
      if (corners.length === 0) return [];
      return [
        {
          id: n.id,
          x0: n.x,
          x1: n.x + n.w,
          layer,
          marks: corners.map((r) => ({
            x0: r.rect.x,
            x1: r.rect.x + r.rect.w,
            top: r.slot.startsWith("top"),
          })),
        },
      ];
    }),
  );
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
/** Each wall across as the router keeps edges out of it: its space, its gutter, and the edges it lets through. */
function wallRoomsOf(d: Diagram, placed: Placed): WallRoom[] {
  return placed.acrossWalls.flatMap(({ id, x0, x1, gutter }) => {
    const wall = d.walls?.find((w) => w.id === id);
    if (wall === undefined) return [];
    const lets = new Set(d.edges.filter((e) => wallAllows(d, wall, e)).map((e) => e.id));
    return [{ x0, x1, gutter, lets }];
  });
}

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
  const acrossWalls = acrossWallsOf(c);
  const placed = placedOf(c, acrossWalls);
  const things = placedThings(placed);
  const extra: RouteExtra = {
    sideways: c.sideways,
    forbidTop: forbidTopOf(things, c.layers.length),
    forbidBottom: forbidBottomOf(things, c.layers.length),
    forbidThrough: forbidThroughOf(things, c.layers.length),
    forbidGap: forbidGapOf(c),
    sideLabelX: placement.sideLabels,
    alone: new Set(c.ends.ends.keys()),
    bandEnds: bandEndsOf(c),
    closedAbove: closedAboveOf(things, c.layers.length),
    boxes: placement.groups.map((g) => ({
      id: g.id,
      x0: g.x0,
      x1: g.x1,
      top: g.top,
      bottom: g.bottom,
      members: new Set(g.members),
    })),
    gutterSides: gutterSidesOf(things, c.layers.length),
    gutterTexts: gutterTextsOf(things, c.layers.length),
    walls: wallRoomsOf(d, placed),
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
