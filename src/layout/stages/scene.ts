import type { Rect } from "../../core/geometry.ts";
import type { Diagram } from "../../objects/diagram.ts";
import type { LabelAlign } from "../../objects/file/fields.ts";
import { laneNodes } from "../../objects/members.ts";
import type { Layer } from "../../objects/regions/layer.ts";
import type { Label } from "../../objects/texts/label.ts";
import type { Line } from "../../text/types.ts";
import { lookOf, lookPart } from "../../theme/look.ts";
import { alignedIn, empty, lineHeight, placeLine, placeLines } from "../base/lines.ts";
import { BAND, GROUP, LANE } from "../base/sizes.ts";
import { ceil4 } from "../base/snap.ts";
import { atSide, outsideOf } from "../place/across.ts";
import { trackLead } from "../route/gutter-height.ts";
import { assemble } from "../route/index.ts";
import type {
  PlacedText,
  SceneBand,
  SceneGroup,
  SceneHeading,
  SceneLane,
  SceneLayer,
} from "../scene.ts";
import { thingsOf } from "../things.ts";
import { clearOf, drawnOf } from "./drawn.ts";
import type { frame } from "./frame.ts";

type Framed = ReturnType<typeof frame>;
type FGroup = Framed["groups"][number];
type FBand = Framed["bandLayers"] extends Map<number, infer B> ? B : never;
type Assembled = ReturnType<typeof assemble>;

/** The step a group's label tries its seats at across its head: the 4 px grid every x of the layout keeps. */
const SEAT_STEP = 4;
/** What a seat may fall short of the last one and still be it: float error, never a real pixel. */
const SEAT_SLACK = 1e-6;
/** Where along its run a label sits when the agent gave it no place: the middle. */
const MIDDLE = 0.5;

/**
 * How a drawn layer is painted. Its look is the agent's: without one, it is drawn as plain says, a bar as a box and a
 * band as a band. Over that paint lies what the layer's styles set and what it holds itself, as on a node
 * (specs/decisions, "A layer with no node as one bar", "An attribute means the same on every object it fits").
 */
function drawnAs(
  d: Diagram,
  layer: Layer | undefined,
  plain: "box" | "band",
): Pick<SceneBand, "box" | "look"> {
  const box = (layer?.look ?? plain) === "box" ? { box: true as const } : {};
  const look = lookOf(d, layer);
  return look === undefined ? box : { ...box, look };
}

/** The height of a layer's row, 0 for a layer the layout does not hold. */
const layerH = (c: Framed, i: number) => c.layers[i]?.layerH ?? 0;

/** The scene's layers, groups, bands, lanes and headings. */
export function regions(c: Framed) {
  const height = ceil4(c.bottom + c.sp.margin.bottom);
  const nodeTop = (layer: number, h: number) =>
    (c.layerTops[layer] ?? 0) + (layerH(c, layer) - h) / 2;
  const assembled = assemble(c.routing, {
    centre: c.centre,
    top: (n) => nodeTop(n.layer, n.h),
    layerMid: (layer) => (c.layerTops[layer] ?? 0) + layerH(c, layer) / 2,
    // Layers sit on fixed slots from the top of the gutter's tracks, so that a layer
    // keeps its place when layers are added below it.
    trackY: (g, row) =>
      (c.gutterTops[g] ?? 0) + (c.endPads[g] ?? 0) + trackLead(c.sp) + row * c.sp.trackPitch,
  });
  return {
    ...c,
    height,
    nodeTop,
    assembled,
    sceneLayers: layerScenes(c),
    sceneGroups: groupScenes(c, assembled),
    sceneBands: [...c.bandLayers].map(([i, b]) => (b.bar ? barScene(c, i, b) : bandScene(c, i, b))),
    sceneLanes: [...layerLaneScenes(c), ...columnLaneScenes(c)],
    sceneHeadings: headingScenes(c),
  };
}

/** Each layer's row across the picture, with its label at the left. */
function layerScenes(c: Framed): SceneLayer[] {
  const { sp, m, T } = c;
  const layerLabelStyle = T["layer-label"];
  return c.layers.map((l, i) => {
    const top = c.layerTops[i] ?? 0;
    const lines =
      c.withText && l.label !== undefined ? m.wrap(l.label, layerLabelStyle, 2 * c.half) : [];
    const label = placeLines(
      "layer-label",
      lines,
      { x: sp.margin.left, top, align: "start" },
      m,
      T,
    );
    return {
      id: l.id,
      band: { x: sp.margin.left, y: top, w: c.width - c.sides, h: layerH(c, i) },
      label,
    };
  });
}

/** How deep a group sits: 1 for a group in no other, and one more for each group around it. */
function depthOf(groups: readonly FGroup[], g: FGroup): number {
  const parent = groups.find((p) => p.id === g.parent);
  return parent === undefined ? 1 : 1 + depthOf(groups, parent);
}

/** The groups' boxes, outer boxes first, so that each is drawn under the boxes inside it. */
function groupScenes(c: Framed, assembled: Assembled): SceneGroup[] {
  const { groups } = c;
  return groups
    .map((g, k) => ({ g, k }))
    .sort((a, b) => depthOf(groups, a.g) - depthOf(groups, b.g) || a.k - b.k)
    .map(({ g }) => groupScene(c, assembled, g));
}

/** How far below where a label is placed its ink's middle lies. */
function middleOf(c: Framed, text: string): number {
  const b = placeLine("group-label", text, { x: 0, top: 0 }, c.m, c.T).bbox;
  return b.y + b.h / 2;
}

/**
 * Where a label the agent did not place starts: the leftmost seat in its group's head, every
 * 4 px and the rightmost exactly, that no edge and no edge's label comes nearer than the
 * engine keeps its edges. No edge or node moves for it: where no seat is clear, it sits at
 * the left, and the write is refused as title-blocked (specs/decisions, "A label moves no node and no edge").
 */
function groupSeat(c: Framed, assembled: Assembled, g: FGroup, ly: number): number {
  const { centre, m, T } = c;
  const first = centre + g.x0 + GROUP.labelInset;
  if (!c.withText) return first;
  const last = centre + g.x1 - GROUP.labelInset - g.labelW;
  const xs: number[] = [];
  for (let x = first; x <= last + SEAT_SLACK; x += SEAT_STEP) xs.push(x);
  if (xs.length > 0 && (xs[xs.length - 1] as number) < last - SEAT_SLACK) xs.push(last);
  // The label and its sublabel take one span, as high as the label.
  const ink = placeLine("group-label", g.label, { x: first, top: ly }, m, T).bbox;
  const clr = GROUP.labelClear;
  // What is drawn so far: the picture's own words and the texts at its sides, and the edges as routed with their
  // labels' slots. The frames are drawn with the titles.
  const edges = [...assembled].map(([id, a]) => ({
    id,
    points: a.points,
    ...(a.label === undefined ? {} : { label: { bbox: a.label } }),
  }));
  const room = thingsOf({ ...drawnOf(c), edges }).filter((t) => t.what !== "frame");
  const clear = (x: number) =>
    clearOf({ x: x - clr, y: ink.y - clr, w: g.labelW + 2 * clr, h: ink.h + 2 * clr }, room);
  return xs.find(clear) ?? first;
}

/** The top of the head a group's label sits in: its head, its foot, or a head's height outside its top or bottom side. */
function headTop(c: Framed, g: FGroup, y0: number, y1: number): number {
  if (outsideOf(g, "top")) return y0 - GROUP.head;
  if (outsideOf(g, "bottom")) return y1;
  if (c.inFoot(g)) return y1 - GROUP.head;
  return y0;
}

/** Where a group's label is placed down the page: in its head or foot, or along its side beside its layers. */
function groupLabelY(c: Framed, g: FGroup, y0: number, y1: number): number {
  if (!atSide(g)) return headTop(c, g, y0, y1) + GROUP.labelTop;
  const mid = c.withText ? middleOf(c, g.label) : 0;
  const along = g.titleAt?.at ?? MIDDLE;
  return y0 + GROUP.labelTop + along * (y1 - y0 - 2 * GROUP.labelTop - 2 * mid);
}

/** A group's label where its seat is, and the sublabel after it when the group has one. */
function groupLabels(
  c: Framed,
  assembled: Assembled,
  g: FGroup,
  [y0, y1]: [number, number],
): { label: PlacedText; sublabel?: PlacedText } {
  const { m, T } = c;
  const ly = groupLabelY(c, g, y0, y1);
  const lx = g.titleAt === undefined ? groupSeat(c, assembled, g, ly) : c.centre + g.labelX;
  if (!c.withText) return { label: empty("group-label", lx, ly) };
  const label = placeLine("group-label", g.label, { x: lx, top: ly }, m, T);
  const sub = c.labels.get(g.id)?.sublabel;
  if (sub === undefined) return { label };
  const x = lx + c.labelW(g) + GROUP.sublabelGap;
  return { label, sublabel: placeLine("group-sublabel", sub, { x, top: ly }, m, T) };
}

/** One group's box, its label and sublabel, its look and its depth. */
function groupScene(c: Framed, assembled: Assembled, g: FGroup): SceneGroup {
  const { d, layerTops } = c;
  const y0 = (layerTops[g.top] ?? 0) - c.heads(g) + c.outside(g, "top");
  const y1 = (layerTops[g.bottom] ?? 0) + layerH(c, g.bottom) + c.pads(g) - c.outside(g, "bottom");
  const rect: Rect = { x: c.centre + g.x0, y: y0, w: g.x1 - g.x0, h: y1 - y0 };
  const own = d.groups?.find((x) => x.id === g.id);
  const groupLook = lookOf(d, own, d.groups);
  const { label, sublabel } = groupLabels(c, assembled, g, [y0, y1]);
  const out: SceneGroup = { id: g.id, rect, label, members: g.members };
  if (groupLook !== undefined) out.look = groupLook;
  if (own?.type !== undefined) out.type = own.type;
  const depth = depthOf(c.groups, g);
  if (depth > 1) out.depth = depth;
  if (sublabel !== undefined) out.sublabel = sublabel;
  return out;
}

/** A layer drawn as one bar across the picture, its label centred down its row. */
function barScene(c: Framed, i: number, b: FBand): SceneBand {
  const { centre, m, T } = c;
  const box = drawnAs(c.d, c.d.layers[i], "box");
  const y0 = c.layerTops[i] ?? 0;
  const rect: Rect = {
    x: centre + c.bandLeft,
    y: y0,
    w: c.contentRight + BAND.padX - c.bandLeft,
    h: layerH(c, i),
  };
  const top = y0 + (layerH(c, i) - lineHeight("layer-label", m, T)) / 2;
  if (b.label === undefined) return { id: b.id, rect, bar: true, ...box };
  const label = c.withText
    ? placeLine("layer-label", b.label, { x: centre + b.labelX, top }, m, T)
    : empty("layer-label", centre + b.labelX, top);
  const blocked = b.blocked === true ? { blocked: true as const } : {};
  return { id: b.id, rect, label, bar: true, ...box, ...blocked };
}

/** A layer drawn as a band around its row, its heads and its paddings, its label in its head. */
function bandScene(c: Framed, i: number, b: FBand): SceneBand {
  const { centre, m, T } = c;
  const box = drawnAs(c.d, c.d.layers[i], "band");
  const y0 = (c.layerTops[i] ?? 0) - c.headsAt(i) - c.bandHeadH(i);
  const y1 = (c.layerTops[i] ?? 0) + layerH(c, i) + c.padsAt(i) + BAND.pad;
  const x0 = centre + c.bandLeft;
  const rect: Rect = { x: x0, y: y0, w: c.contentRight + BAND.padX - c.bandLeft, h: y1 - y0 };
  if (b.label === undefined) return { id: b.id, rect, ...box };
  const label = c.withText
    ? placeLine("layer-label", b.label, { x: centre + b.labelX, top: y0 + BAND.labelTop }, m, T)
    : empty("layer-label", centre + b.labelX, y0 + BAND.labelTop);
  return { id: b.id, rect, label, ...box };
}

/** Where a lane's label goes: the lane, its wrapped lines, the room it is placed in, and how it aligns plainly. */
interface LaneLabelRoom {
  id: string;
  lines: Line[];
  x: number;
  w: number;
  y: number;
  plain: LabelAlign;
  /** The room a layer lane's head leaves below its label. */
  spare?: number;
}

/** The label on the lane `id`, or nothing when there is no such lane. */
function laneLabelOf(c: Framed, id: string): Label | undefined {
  return c.d.lanes?.some((l) => l.id === id) === true ? c.labels.get(id) : undefined;
}

/** A lane's label, placed where the agent said along its head, or aligned in it. */
function laneLabel(c: Framed, { id, lines, x, w, y, plain, spare = 0 }: LaneLabelRoom): PlacedText {
  const { m, T } = c;
  const label = laneLabelOf(c, id);
  const at = alignedIn(label?.align ?? plain, x, w);
  const along = label?.at;
  if (along !== undefined && spare === 0 && plain === "center") {
    return placeLines(
      "lane-label",
      lines,
      { x: x + along * w, top: y + LANE.labelTop, align: along },
      m,
      T,
    );
  }
  const down = along === undefined ? 0 : along * spare;
  return placeLines("lane-label", lines, { ...at, top: y + LANE.labelTop + down }, m, T);
}

/** The lanes that run down the layers, each with its head at the left. */
function layerLaneScenes(c: Framed): SceneLane[] {
  const { d, centre, lanesTop, lanesBottom, headW } = c;
  return c.layerLanes.map((x) => {
    const y0 = x.first === 0 ? lanesTop : (c.laneTops.get(x.first - 1) ?? 0);
    const y1 = x.last === c.layers.length - 1 ? lanesBottom : (c.borders.get(x.last) ?? 0);
    const rect: Rect = { x: centre + c.laneLeft, y: y0, w: c.laneRight - c.laneLeft, h: y1 - y0 };
    const room = headW - 2 * LANE.labelInset;
    const lines = c.withText ? c.m.wrap(x.label, c.laneStyle, room) : [];
    const spare = Math.max(0, y1 - y0 - 2 * LANE.labelTop - lines.length * c.laneLh);
    return {
      id: x.id,
      ...lookPart(
        d,
        d.lanes?.find((y) => y.id === x.id),
        d.lanes,
      ),
      run: "layers",
      members: laneNodes(c.placed, x.id),
      rect,
      head: { x: rect.x, y: y0, w: headW, h: y1 - y0 },
      label: laneLabel(c, {
        id: x.id,
        lines,
        x: rect.x + LANE.labelInset,
        w: room,
        y: y0,
        plain: "left",
        spare,
      }),
    };
  });
}

/** The lanes that run across as columns, each with its head at the top. */
function columnLaneScenes(c: Framed): SceneLane[] {
  const { d, centre, lanesTop, lanesBottom } = c;
  return c.colLanes.map((l, k) => {
    const rect: Rect = { x: centre + l.x0, y: lanesTop, w: l.x1 - l.x0, h: lanesBottom - lanesTop };
    const cx = centre + (l.x0 + l.x1) / 2;
    const laneRoom = l.x1 - l.x0 - 2 * LANE.labelInset;
    return {
      id: l.id,
      ...lookPart(
        d,
        d.lanes?.find((y) => y.id === l.id),
        d.lanes,
      ),
      run: "columns",
      members: laneNodes(c.placed, l.id),
      rect,
      head: { x: rect.x, y: lanesTop, w: rect.w, h: c.headH },
      label: laneLabel(c, {
        id: l.id,
        lines: c.colLines[k] ?? [],
        x: cx - laneRoom / 2,
        w: laneRoom,
        y: lanesTop,
        plain: "center",
      }),
    };
  });
}

/** The headings over the column lanes, each where the agent said along its span, or in its middle. */
function headingScenes(c: Framed): SceneHeading[] {
  const { centre, headingTop, m, T } = c;
  return c.headed.map((h, k) => {
    const w = h.x1 - h.x0;
    const along = h.at ?? MIDDLE;
    const x = centre + h.x0 + along * w;
    return {
      id: h.id,
      label: c.withText
        ? placeLines("lane-label", c.headLines[k] ?? [], { x, top: headingTop, align: along }, m, T)
        : empty("lane-label", x, headingTop),
    };
  });
}
