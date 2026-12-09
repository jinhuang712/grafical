import type { Point } from "../../core/geometry.ts";
import { lineHeight } from "../base/lines.ts";
import { BAND, GROUP, LANE } from "../base/sizes.ts";
import { ceil4 } from "../base/snap.ts";
import {
  layerSides,
  type Margin,
  marginOf,
  NO_MARGIN,
  regionMargins,
  widest as widestMargin,
} from "../base/space.ts";
import { columnOf, nodeOf } from "../grid/cells.ts";
import type { PGroup, PNode } from "../place/across.ts";
import { reach } from "../place/group-frames.ts";
import { type DrawnEdge, thingsOf } from "../scene/things.ts";
import { firstOnHead, hitsTaken, type Taken } from "./bands.ts";
import type { forbidden } from "./forbidden.ts";

type Barred = ReturnType<typeof forbidden>;
type BandLayer = Barred["bandLayers"] extends Map<number, infer B> ? B : never;

/**
 * How many times at most the bars' label seats are drawn again from the bar they made. The code says "a few times";
 * nothing in it or its history gives a reason for 4.
 */
const BAR_PASSES = 4;
/** How far the drawing reaches past the router's outermost run or label. The code and its history give no reason for 16 px. */
const ROUTE_REACH = 16;

/** How far the content reaches across about the centre line: the widest half, and its lowest and highest x. */
interface Span {
  half: number;
  low: number;
  high: number;
}

/** Widens a span to hold x, when x is a real place. */
function see(s: Span, x: number): void {
  if (!Number.isFinite(x)) return;
  s.half = Math.max(s.half, Math.abs(x));
  s.low = Math.min(s.low, x);
  s.high = Math.max(s.high, x);
}

/** Where each bar's label sits, the margins at the canvas sides, the lanes and their headers, and how far the drawing reaches across. */
export function across(c: Barred) {
  const bandLeft = seatBarLabels(c);
  // Across: the content is symmetric about the centre line.
  const span = contentSpan(c, bandLeft);
  const region = regionMargins(c.d);
  const room = marginReach(c, region);
  const [lowBefore, highBefore] = [span.low, span.high];
  see(span, room.left);
  see(span, room.right);
  // Room a margin takes at one side is not mirrored at the other.
  const indented = span.low < lowBefore || span.high > highBefore;
  const lanes = layerLaneColumn(c, { bandLeft, room, region, span });
  const cols = columnLaneHeads(c, region, span);
  // Layer lanes hold everything across, header included, and a group's label outside its
  // left or right side reaches out on one side only: the picture centres on what it holds,
  // not on the centre line, so that the header's or label's width is not mirrored as empty space.
  const [drawLo, drawHi] =
    lanes.layerLanes.length > 0
      ? [lanes.laneLeft - lanes.laneRoom.left, lanes.laneRight + lanes.laneRoom.right]
      : [span.low, span.high];
  const { layerLanes } = lanes;
  return {
    ...c,
    bandLeft,
    half: span.half,
    region,
    indented,
    laneStyle: c.T["lane-label"],
    laneLh: lineHeight("lane-label", c.m, c.T),
    layerLanes,
    laneLeft: lanes.laneLeft,
    laneRight: lanes.laneRight,
    headW: lanes.headW,
    laneAt: (i: number) => layerLanes.find((x) => x.first <= i && i <= x.last)?.id,
    ...cols,
    drawLo,
    drawHi,
  };
}

/** The leftmost a band reaches: the content's left, or a bar's label left of it. */
const bandsLeft = (c: Barred) =>
  Math.min(
    c.contentLeft - BAND.padX,
    ...[...c.bandLayers.values()]
      .filter((b) => Number.isFinite(b.labelX))
      .map((b) => b.labelX - BAND.labelInset),
  );

/**
 * Seats each bar's label, and gives where the bands reach on the left. The bar's middle is its drawn one: a band's
 * label left of the content widens every bar, so the seats are drawn again from the bar they made, a few times at most.
 */
function seatBarLabels(c: Barred): number {
  let barLeft = bandsLeft(c);
  for (let pass = 0; pass < BAR_PASSES; pass++) {
    for (const [i, b] of c.bandLayers) {
      if (!b.bar || b.label === undefined) continue;
      c.bandLayers.set(i, seatBarLabel(c, i, b, barLeft));
    }
    const next = bandsLeft(c);
    if (next === barLeft) break;
    barLeft = next;
  }
  // A band reaches the label it carries, when that sits left of the content.
  return Math.min(
    c.contentLeft - BAND.padX,
    ...[...c.bandLayers.values()].map((b) => b.labelX - BAND.labelInset),
  );
}

/** Where layer i lies down the page, and the gutter below it, while the layers have no y: by their order alone. */
const rowY = (i: number) => 2 * i;
const gutterY = (i: number) => 2 * i + 1;

/**
 * Each routed edge as a line in rows, its x as routed and its y by the order of the layers alone: as assembled, it
 * leaves its first end at its port, runs down through each layer between its ends at its gap's x, turning in the
 * gutters, and meets its last end at its port.
 */
function routedRows(c: Barred): DrawnEdge[] {
  return c.routing.plans.flatMap((pl) => {
    if (pl.u.layer === pl.v.layer) return [];
    const xs = [pl.turn ?? pl.srcPort];
    for (let j = 0; j < pl.between.length; j++) xs.push(pl.gapX[j] ?? (xs[j] as number));
    const across = pl.dstSide === "top" || pl.dstSide === "bottom";
    xs.push(across ? pl.dstPort : (pl.turnIn ?? (xs[xs.length - 1] as number)));
    const layers = [pl.u.layer, ...pl.between, pl.v.layer];
    const points: Point[] = [{ x: xs[0] as number, y: rowY(pl.u.layer) }];
    for (let k = 1; k < layers.length; k++) {
      const [x0, x1] = [xs[k - 1] as number, xs[k] as number];
      const g = gutterY(Math.min(layers[k - 1] as number, layers[k] as number));
      points.push({ x: x0, y: g }, { x: x1, y: g }, { x: x1, y: rowY(layers[k] as number) });
    }
    return [{ id: pl.edge.id, points }];
  });
}

/**
 * The stretches of bar i that what is drawn takes, from the left: each line that meets the bar or passes it, where
 * the router ran it.
 */
function takenOn(c: Barred, i: number): Taken[] {
  const y = rowY(i);
  return thingsOf({ edges: routedRows(c) })
    .filter((t) => t.what === "line")
    .flatMap((t) => t.runs ?? [])
    .filter((s) => s.a.x === s.b.x && Math.min(s.a.y, s.b.y) <= y && Math.max(s.a.y, s.b.y) >= y)
    .map((s): Taken => [s.a.x, s.a.x]);
}

/**
 * A bar's label sits where the agent said, or in the middle of the bar when no edge meets that stretch: 16 px clear
 * of the stand-ins of the edges that end at it, and of each edge that passes it, where the router ran it
 * (DECISIONS.md, "A layer with no node as one bar"). Else it takes the first such stretch from the left. Failing
 * that, left of the content and of those edges, and the bar reaches it. A label at the stated fraction is fixed: the
 * router kept the passing edges off it where it could, and one still on it is refused (DECISIONS.md, "What a drawn
 * thing keeps off follows where its place comes from"). A label the engine seats moves no edge (DECISIONS.md, "A
 * text the engine seats moves no node and no edge", "Unreadable is refused and costly is reported").
 */
function seatBarLabel(c: Barred, i: number, b: BandLayer, barLeft: number): BandLayer {
  const taken = takenOn(c, i);
  const layer = c.d.layers[i];
  const stated = layer === undefined ? undefined : c.labels.get(layer.id)?.at;
  if (stated !== undefined) {
    const x = c.headX(stated, b.labelW);
    return {
      ...b,
      labelX: x,
      stated: true,
      ...(hitsTaken(taken, x, b.labelW) ? { blocked: true as const } : {}),
    };
  }
  const middle = (barLeft + c.contentRight + BAND.padX - b.labelW) / 2;
  if (!hitsTaken(taken, middle, b.labelW)) return { ...b, labelX: middle };
  const left = Math.min(
    c.contentLeft - BAND.padX - BAND.labelInset,
    ...taken.map((s) => s[0] - GROUP.clear),
  );
  return { ...b, labelX: firstOnHead(c, taken, b.labelW) ?? left - b.labelW };
}

/** How far the nodes, groups, bands, side labels and routes reach across. */
function contentSpan(c: Barred, bandLeft: number): Span {
  const span: Span = { half: 0, low: 0, high: 0 };
  for (const n of c.nodes.values()) {
    see(span, n.x);
    see(span, n.x + n.w);
  }
  for (const g of c.groups) {
    const [x0, x1] = reach(g);
    see(span, x0);
    see(span, x1);
  }
  if (c.bandLayers.size > 0) {
    see(span, bandLeft);
    see(span, c.contentRight + BAND.padX);
  }
  for (const [id, x0] of c.placement.sideLabels) {
    see(span, x0);
    see(span, x0 + (c.labelSizes.get(id)?.w ?? 0));
  }
  if (Number.isFinite(c.routing.minX)) see(span, c.routing.minX - ROUTE_REACH);
  if (Number.isFinite(c.routing.maxX)) see(span, c.routing.maxX + ROUTE_REACH);
  return span;
}

/** How far the margins at the canvas sides reach: the leftmost and the rightmost, or infinite where none does. */
interface Reach {
  left: number;
  right: number;
}

/** Widens a reach by the margins of what spans x0 to x1, at each side that has one. */
function keep(r: Reach, x0: number, x1: number, room: Margin): void {
  if (room.left > 0) r.left = Math.min(r.left, x0 - room.left);
  if (room.right > 0) r.right = Math.max(r.right, x1 + room.right);
}

/** Each node of an outermost group, to that group. */
const outerFrames = (groups: readonly PGroup[]) =>
  new Map(
    groups
      .filter((g) => g.parent === undefined)
      .flatMap((g) => g.members.map((id) => [id, g] as const)),
  );

/**
 * A margin is room outside an object's own box, added to what parts it from its neighbour on that side, and the canvas
 * side is a neighbour (DECISIONS.md, "Every attribute of a style may be set on the object itself"): a node outside
 * every group, an outermost group's frame, a column's strip and a layer's content each keep their left and right
 * margins from it, or from the lane header when lanes run as layers. Inside a frame the frame is the neighbour, and
 * above and below the layers' margins already reach the canvas.
 */
function marginReach(c: Barred, region: (id: string | undefined) => Margin): Reach {
  const { d } = c;
  const r: Reach = { left: Number.POSITIVE_INFINITY, right: Number.NEGATIVE_INFINITY };
  const outerFrame = outerFrames(c.groups);
  for (const n of c.nodes.values()) {
    if (!outerFrame.has(n.id)) keep(r, n.x, n.x + n.w, marginOf(d, nodeOf(n.is)));
  }
  for (const g of c.groups) {
    if (g.parent !== undefined) continue;
    const [x0, x1] = reach(g);
    keep(
      r,
      x0,
      x1,
      marginOf(
        d,
        d.groups?.find((x) => x.id === g.id),
      ),
    );
  }
  for (const col of d.columns ?? []) {
    const strip = [...c.nodes.values()].filter((n) => columnOf(n.is) === col.id);
    if (strip.length === 0) continue;
    keep(
      r,
      Math.min(...strip.map((n) => n.x)),
      Math.max(...strip.map((n) => n.x + n.w)),
      region(col.id),
    );
  }
  layerReach(c, r, outerFrame);
  return r;
}

/** Widens a reach by each layer's margins, from where its nodes and the frames around them reach. */
function layerReach(c: Barred, r: Reach, outerFrame: ReturnType<typeof outerFrames>): void {
  const sideOf = layerSides(c.d);
  /** Where a node and the frame around it, if any, reach across. */
  const spanOf = (n: PNode): [number, number] => {
    const g = outerFrame.get(n.id);
    return g === undefined ? [n.x, n.x + n.w] : reach(g);
  };
  for (const l of c.layers) {
    if (l.nodes.length === 0) continue;
    const spans = l.nodes.map(spanOf);
    keep(r, Math.min(...spans.map((x) => x[0])), Math.max(...spans.map((x) => x[1])), sideOf(l.id));
  }
}

/** A lane that runs down the layers: its label and the first and last layer it holds. */
interface LayerLane {
  id: string;
  label: string;
  first: number;
  last: number;
}

/** The lanes that run down the layers, when lanes run as layers, each with the first and last layer it holds. */
function layerLanesOf(c: Barred): LayerLane[] {
  if (c.run !== "layers") return [];
  const { d } = c;
  return (d.lanes ?? []).flatMap((lane) => {
    const laneLayers = c.layers
      .filter((l) => d.layers[l.index]?.lane === lane.id)
      .map((l) => l.index);
    if (laneLayers.length === 0) return [];
    return [
      {
        id: lane.id,
        label: c.labels.get(lane.id)?.text as string,
        first: laneLayers[0] as number,
        last: laneLayers[laneLayers.length - 1] as number,
      },
    ];
  });
}

/** What the layers hold across, before the lane header: the bands, else the content, else an empty middle. */
function heldAcross(c: Barred, bandLeft: number): [number, number] {
  if (c.bandLayers.size > 0) return [bandLeft, c.contentRight + BAND.padX];
  // A lane whose layers hold no node yet still has its header, beside an empty content at the centre.
  if (!Number.isFinite(c.contentLeft)) return [0, 0];
  return [c.contentLeft, c.contentRight];
}

/** What the lane header column is drawn from: where the bands reach, the margins' reach, the region margins, the span. */
interface LaneFrom {
  bandLeft: number;
  room: Reach;
  region: (id: string | undefined) => Margin;
  span: Span;
}

/**
 * Lanes (DECISIONS.md, "Lanes run one way"). Layer lanes share one header column, left of everything the layers
 * hold, edges included. A lane's margins are room outside its band (DECISIONS.md, "Every attribute of a style may
 * be set on the object itself"). Layer lanes share their left and right sides, so the widest margin of those lanes on
 * such a side keeps all of them from what lies past it.
 */
function layerLaneColumn(c: Barred, { bandLeft, room, region, span }: LaneFrom) {
  const layerLanes = layerLanesOf(c);
  const laneRoom = layerLanes.reduce((m, x) => widestMargin(m, region(x.id)), NO_MARGIN);
  if (layerLanes.length === 0) return { layerLanes, laneLeft: 0, laneRight: 0, headW: 0, laneRoom };
  const laneStyle = c.T["lane-label"];
  const widest = Math.max(...layerLanes.map((x) => c.m.measure(x.label, laneStyle).width));
  const headW = ceil4(Math.min(widest, LANE.headMax) + 2 * LANE.labelInset);
  let [left, right] = heldAcross(c, bandLeft);
  if (Number.isFinite(c.routing.minX)) left = Math.min(left, c.routing.minX);
  if (Number.isFinite(c.routing.maxX)) right = Math.max(right, c.routing.maxX);
  left = Math.min(left, room.left);
  right = Math.max(right, room.right);
  const laneLeft = left - LANE.padX - headW;
  const laneRight = right + LANE.padX;
  see(span, laneLeft);
  see(span, laneRight);
  see(span, laneLeft - laneRoom.left);
  see(span, laneRight + laneRoom.right);
  return { layerLanes, laneLeft, laneRight, headW, laneRoom };
}

/**
 * Column lanes have a header on top, as wide as the lane. A column lane's left and right margins keep its band from
 * the canvas side too.
 */
function columnLaneHeads(c: Barred, region: (id: string | undefined) => Margin, span: Span) {
  const { colLanes, m, T } = c;
  const laneStyle = T["lane-label"];
  const colLines = colLanes.map((l) =>
    c.withText ? m.wrap(l.label, laneStyle, l.x1 - l.x0 - 2 * LANE.labelInset) : [],
  );
  const laneLh = lineHeight("lane-label", m, T);
  const headH =
    colLanes.length === 0
      ? 0
      : ceil4(2 * LANE.labelTop + Math.max(1, ...colLines.map((ls) => ls.length)) * laneLh);
  let colLaneSides = false;
  for (const l of colLanes) {
    see(span, l.x0);
    see(span, l.x1);
    const room = region(l.id);
    see(span, l.x0 - room.left);
    see(span, l.x1 + room.right);
    if (room.left > 0 || room.right > 0) colLaneSides = true;
  }
  return { colLines, headH, colLaneSides };
}
