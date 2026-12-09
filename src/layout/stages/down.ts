import { shapeOf } from "../../theme/paint.ts";
import { BAND, FRAME, GROUP, HEADING, LANE, TEXT, WALL } from "../base/sizes.ts";
import { ceil4 } from "../base/snap.ts";
import { NO_MARGIN, widest as widestMargin } from "../base/space.ts";
import { columnOf } from "../grid/cells.ts";
import { seatText, type TextBox } from "../labels/text.ts";
import type { PGroup } from "../place/across.ts";
import { outsideOf } from "../place/group-frames.ts";
import { gutterHeight } from "../route/gutter-height.ts";
import type { SceneText } from "../scene/scene.ts";
import type { head } from "./head.ts";

type Framed = ReturnType<typeof head>;

/** A run no longer than this is a point: it takes no room that a group's head keeps clear of. */
const POINT_RUN = 1e-6;

/** The room a group's title takes outside its top or bottom side. */
const outsideRoom = (g: PGroup, side: "top" | "bottom") => (outsideOf(g, side) ? GROUP.head : 0);
/** Whether a group's title sits in its head: where the agent put it inside the top, or where it said nothing. */
const inHead = (g: PGroup) =>
  g.titleAt === undefined || (g.titleAt.side === "top" && g.titleAt.place === "inside");
/** Whether a group's title sits in its foot. */
const inFoot = (g: PGroup) => g.titleAt?.side === "bottom" && g.titleAt.place === "inside";

/**
 * The room above a group's first layer: what its title takes outside, its head or padding, and the heads of the groups
 * inside it that start in the same layer, which sit below its own (DECISIONS.md, "Every layered diagram type"). A
 * label in the foot leaves a padding's at the top; a label outside the group takes a head's height outside its side and
 * leaves a padding's inside (DECISIONS.md, "A region's label sits at a fraction of a side").
 */
function headsOf(groups: readonly PGroup[], g: PGroup): number {
  const inner = groups.filter((c) => c.parent === g.id && c.top === g.top);
  return (
    outsideRoom(g, "top") +
    (inHead(g) ? GROUP.head : GROUP.pad) +
    Math.max(0, ...inner.map((c) => headsOf(groups, c)))
  );
}

/** The room below a group's last layer, as headsOf gives above it: a foot takes a head's height there. */
function padsOf(groups: readonly PGroup[], g: PGroup): number {
  const inner = groups.filter((c) => c.parent === g.id && c.bottom === g.bottom);
  return (
    outsideRoom(g, "bottom") +
    (inFoot(g) ? GROUP.head : GROUP.pad) +
    Math.max(0, ...inner.map((c) => padsOf(groups, c)))
  );
}

/** Whether a span across comes near a group's frame, within the room a node keeps from it. */
const near = (g: PGroup, lo: number, hi: number) =>
  lo < g.x1 + GROUP.clear && hi > g.x0 - GROUP.clear;

/** The room groups, bands and walls take down the page, layer by layer. */
function roomsOf(c: Framed) {
  const { groups, bandLayers } = c;
  const heads = (g: PGroup): number => headsOf(groups, g);
  const pads = (g: PGroup): number => padsOf(groups, g);
  return {
    outside: outsideRoom,
    inFoot,
    heads,
    pads,
    /** The height of the heads stacked above layer r. */
    headsAt: (r: number) => Math.max(0, ...groups.filter((g) => g.top === r).map(heads)),
    /** The height of the paddings and feet below layer r. */
    padsAt: (r: number) => Math.max(0, ...groups.filter((g) => g.bottom === r).map(pads)),
    /** A band that holds nodes has a head above its layer and a padding below; a bar has neither. */
    bandHead: (r: number) => bandLayers.get(r)?.bar === false,
    /** A band's head holds its label; with none, it is a padding. */
    bandHeadH: (r: number) => (bandLayers.get(r)?.label === undefined ? BAND.pad : BAND.head),
    wallsAt: (i: number) => c.acrossWalls.filter((x) => x.gutter === i).length,
  };
}

type Rooms = ReturnType<typeof roomsOf>;

/** Whether a group that starts below gutter i comes near one of its runs or labels, or a group that ends above it. */
function nearGutter(c: Framed, g: PGroup, i: number): boolean {
  for (const v of c.routing.gutters[i] ?? []) {
    if (v.row < 0) continue;
    if (v.hi - v.lo > POINT_RUN && near(g, v.lo, v.hi)) return true;
    if (v.label !== undefined && near(g, v.label.x0, v.label.x0 + v.label.w)) return true;
  }
  return c.groups.some((o) => o.bottom === i && near(g, o.x0, o.x1));
}

/**
 * Room the heads of the groups that start below gutter i still need, besides its tracks. A head may rise beside the
 * tracks, as in the target, where no run, label or node of the gutter comes near the group; it then adds only what
 * the tracks do not already give it.
 */
function headRoom(c: Framed, rooms: Rooms, i: number, tracks: number): number {
  // A band's head sits above its groups' heads, below the tracks, in full.
  if (rooms.bandHead(i + 1)) return rooms.headsAt(i + 1) + rooms.bandHeadH(i + 1);
  const starting = c.groups.filter((g) => g.top === i + 1);
  if (starting.length === 0) return 0;
  const full = rooms.headsAt(i + 1);
  if (starting.some((g) => nearGutter(c, g, i))) return full;
  // A bar spans the content: the heads below it keep a group's gap from it.
  if (c.bandLayers.get(i)?.bar === true) return Math.max(0, full + GROUP.gap - tracks);
  const crowded = (c.layers[i]?.nodes ?? []).some((n) =>
    starting.some((g) => near(g, n.x, n.x + n.w)),
  );
  return Math.max(0, full + (crowded ? GROUP.clear : 0) - tracks);
}

/** The room the gutters beside a layer keep from its nodes' shapes, such as a store's cylinders: a text has none. */
const shapeRoom = (c: Framed, i: number) =>
  Math.max(
    0,
    ...(c.layers[i]?.nodes ?? []).flatMap((n) =>
      n.is.kind === "node" ? [shapeOf(c.theme.paint, c.d.types, n.is.node.type).roomBeside] : [],
    ),
  );

/** The height of gutter i's tracks. A gutter with no runs keeps its least height only when no wall gives it room. */
function tracksOf(c: Framed, i: number, rows: number, walls: number): number {
  if (rows > 0) return ceil4(gutterHeight(rows, c.sp) + shapeRoom(c, i + 1));
  if (i === c.layers.length - 1 || walls > 0) return ceil4(0);
  // The spacing always holds every step of a gutter, the least one first.
  return ceil4(c.sp.gutterSteps[0] as number);
}

/**
 * The gutter below layer i: its rows of tracks, the padding above them, the margin of the layer below, its walls and
 * the height of its tracks. A margin adds to the row gap: the larger one above a gutter, and the larger one below it.
 */
function gutterOf(c: Framed, rooms: Rooms, i: number) {
  const rows = c.routing.rows[i] ?? 0;
  const last = i === c.layers.length - 1;
  const below = last ? 0 : c.marginAt(c.layers[i + 1]?.id ?? "").top;
  const pad =
    rooms.padsAt(i) +
    (rooms.bandHead(i) ? BAND.pad : 0) +
    (rows > 0 ? shapeRoom(c, i) : 0) +
    c.marginAt(c.layers[i]?.id ?? "").bottom;
  const walls = rooms.wallsAt(i);
  return { rows, last, below, pad, walls, tracks: tracksOf(c, i, rows, walls) };
}

/** Where every layer, gutter, wall and lane border lies down the page. */
interface Tops {
  layerTops: number[];
  gutterTops: number[];
  endPads: number[];
  /** Where the walls of gutter i start, top to bottom. */
  wallTops: Map<number, number>;
  /** Where a layer lane's border crosses gutter i, between two layers in different lanes. */
  borders: Map<number, number>;
  /** Where the lane below gutter i starts, past the margins of the lanes on either side of its border. */
  laneTops: Map<number, number>;
}

/** What walking down the layers reads and writes. */
interface Walk {
  c: Framed;
  rooms: Rooms;
  tops: Tops;
}

/** The bottom of gutter i where a layer lane's border crosses it: the border runs below its tracks and walls. */
function laneBorder(w: Walk, i: number, g: ReturnType<typeof gutterOf>, from: number): number {
  const { c, rooms, tops } = w;
  let y = from + (g.pad + (g.rows === 0 && g.walls === 0 ? LANE.pad : g.tracks));
  tops.wallTops.set(i, y);
  y += g.walls * WALL.space;
  tops.borders.set(i, y);
  y += c.region(c.laneAt(i)).bottom + c.region(c.laneAt(i + 1)).top;
  tops.laneTops.set(i, y);
  // The heads below the border take their full room.
  const bandHead = rooms.bandHead(i + 1) ? rooms.bandHeadH(i + 1) : 0;
  return y + (g.below + LANE.pad + rooms.headsAt(i + 1) + bandHead);
}

/** Layer i and the gutter below it, from the top of the layer; gives the top of the next layer. */
function layerDown(w: Walk, i: number, from: number): number {
  const { c, rooms, tops } = w;
  const l = c.layers[i];
  let y = i === 0 ? from + c.marginAt(l?.id ?? "").top : from;
  tops.layerTops.push(y);
  y += l?.layerH ?? 0;
  const g = gutterOf(c, rooms, i);
  tops.gutterTops.push(y);
  tops.endPads.push(g.pad);
  if (!g.last && c.laneAt(i) !== c.laneAt(i + 1)) return laneBorder(w, i, g, y);
  if (g.walls > 0) {
    // Nothing is placed in a wall: the heads below it take their full room (DECISIONS.md, "Walls as space").
    y += g.pad + g.tracks;
    tops.wallTops.set(i, y);
    return y + (g.walls * WALL.space + g.below + headRoom(c, rooms, i, 0));
  }
  const head = g.last ? 0 : headRoom(c, rooms, i, g.tracks);
  return y + (g.pad + g.tracks + g.below + head);
}

/** Texts at the top sit below the header and above the drawing, one row each, in the order they were made. */
function topTexts(c: Framed, sceneTexts: SceneText[], from: number): number {
  const { sp } = c;
  let y = from;
  for (const t of c.textsAt("top")) {
    const box = c.textBoxes.get(t.id) as TextBox;
    const x = sp.margin.left + (t.at ?? 0) * (c.width - c.sides - box.w);
    sceneTexts.push(seatText(t, box, { place: "side", x, y }, c));
    y = ceil4(y + box.h + TEXT.footGap);
  }
  return c.textsAt("top").length > 0 ? ceil4(y - TEXT.footGap + TEXT.gap) : y;
}

/**
 * Column headings (DECISIONS.md, "Columns beside layers"): one row above the first layer, below the title block and
 * above any head that starts there. Each is centred across its column's span and wraps at its width.
 */
function headings(c: Framed) {
  const spans = new Map<string, { x0: number; x1: number }>();
  for (const n of c.layers.flatMap((l) => l.nodes)) {
    const col = columnOf(n.is);
    if (col === undefined) continue;
    const s = spans.get(col);
    if (s === undefined) spans.set(col, { x0: n.x, x1: n.x + n.w });
    else spans.set(col, { x0: Math.min(s.x0, n.x), x1: Math.max(s.x1, n.x + n.w) });
  }
  const headed = (c.d.columns ?? []).flatMap((col) => {
    const s = spans.get(col.id);
    const label = c.labels.get(col.id);
    return label?.text === undefined || s === undefined
      ? []
      : [{ id: col.id, text: label.text, at: label.at, ...s }];
  });
  const headLines = headed.map((h) =>
    c.withText ? c.m.wrap(h.text, c.laneStyle, h.x1 - h.x0 - 2 * LANE.labelInset) : [],
  );
  return { headed, headLines };
}

/** The widest margins among the column lanes, which share their top and bottom. */
const colLaneRoom = (c: Framed) =>
  c.colLanes.reduce((m, x) => widestMargin(m, c.region(x.id)), NO_MARGIN);

/** From the top of the drawing, past the headings, to the top of the lanes and then of the first layer. */
function lanesDown(c: Framed, rooms: Rooms, from: number, headingRows: number) {
  let y = from;
  if (headingRows > 0) y += headingRows * c.laneLh + HEADING.gap;
  y += c.colLanes.length > 0 ? colLaneRoom(c).top : c.region(c.laneAt(0)).top;
  const lanesTop = y;
  if (c.colLanes.length > 0) y += c.headH + LANE.pad;
  if (c.laneAt(0) !== undefined) y += LANE.pad;
  y += rooms.headsAt(0);
  if (rooms.bandHead(0)) y += rooms.bandHeadH(0);
  return { lanesTop, y };
}

/** The drawing's top and bottom, between which the texts at the left and the right side sit. */
interface Span {
  top: number;
  bottom: number;
}

/**
 * The texts at one side, beside the drawing, each at its fraction of the drawing's height and clear of the one before;
 * gives the lowest bottom among them and `from`.
 */
function sideColumn(
  c: Framed & { sceneTexts: SceneText[] },
  side: "left" | "right",
  span: Span,
  from: number,
): number {
  let y = from;
  let floor = span.top;
  for (const t of [...c.textsAt(side)].sort((a, b) => (a.at ?? 0) - (b.at ?? 0))) {
    const box = c.textBoxes.get(t.id) as TextBox;
    const along = Math.max(0, span.bottom - span.top - box.h);
    const top = ceil4(Math.max(floor, span.top + (t.at ?? 0) * along));
    const x =
      side === "left" ? c.centre + c.drawLo - TEXT.gap - box.w : c.centre + c.drawHi + TEXT.gap;
    c.sceneTexts.push(seatText(t, box, { place: "side", x, y: top }, c));
    floor = top + box.h + TEXT.footGap;
    y = Math.max(y, top + box.h);
  }
  return y;
}

/**
 * Down: layers and gutters. A gutter holds, top to bottom, the padding of the groups whose last layer is above it, its
 * tracks, and the head of the groups whose first layer is below it.
 */
export function down(c: Framed) {
  const rooms = roomsOf(c);
  const sceneTexts: SceneText[] = [];
  const drawTop = topTexts(c, sceneTexts, ceil4(c.headBottom + FRAME.titleGap));
  const { headed, headLines } = headings(c);
  const headingRows = headed.length > 0 ? Math.max(1, ...headLines.map((ls) => ls.length)) : 0;
  const lanes = lanesDown(c, rooms, drawTop, headingRows);
  const tops: Tops = {
    layerTops: [],
    gutterTops: [],
    endPads: [],
    wallTops: new Map(),
    borders: new Map(),
    laneTops: new Map(),
  };
  let y = lanes.y;
  for (let i = 0; i < c.layers.length; i++) y = layerDown({ c, rooms, tops }, i, y);
  const lastLane = c.laneAt(c.layers.length - 1);
  if (c.colLanes.length > 0 || lastLane !== undefined) y += LANE.pad;
  const lanesBottom = y;
  y += c.colLanes.length > 0 ? colLaneRoom(c).bottom : c.region(lastLane).bottom;
  // Texts at the left and the right side sit beside the drawing; one taller than the drawing lets the picture grow below it.
  const drawn = { ...c, ...rooms, ...tops, sceneTexts, headed, headLines, headingTop: drawTop };
  const span = { top: drawTop, bottom: lanesBottom };
  y = sideColumn(drawn, "right", span, sideColumn(drawn, "left", span, y));
  return { ...drawn, lanesTop: lanes.lanesTop, lanesBottom, y };
}
