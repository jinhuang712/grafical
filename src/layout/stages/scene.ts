// The scene's layers, bands, lanes and headings, and the routes assembled over them, with the groups' boxes from
// group-scenes.ts. Pure.

import type { Rect } from "../../core/geometry.ts";
import type { Diagram } from "../../objects/diagram.ts";
import type { LabelAlign } from "../../objects/file/fields.ts";
import { laneNodes } from "../../objects/members.ts";
import type { Layer } from "../../objects/regions/layer.ts";
import type { Label } from "../../objects/texts/label.ts";
import type { Line } from "../../text/types.ts";
import { lookOf, lookPart } from "../../theme/look.ts";
import { alignedIn, empty, lineHeight, placeLine, placeLines } from "../base/lines.ts";
import { BAND, LANE } from "../base/sizes.ts";
import { ceil4 } from "../base/snap.ts";
import { trackLead } from "../route/gutter-height.ts";
import { assemble } from "../route/index.ts";
import type { PlacedText, SceneBand, SceneHeading, SceneLane, SceneLayer } from "../scene/scene.ts";
import { groupScenes } from "./group-scenes.ts";
import { type Framed, layerH, MIDDLE } from "./scene-base.ts";

type FBand = Framed["bandLayers"] extends Map<number, infer B> ? B : never;

/**
 * How a drawn layer is painted. Its look is the agent's: without one, it is drawn as plain says, a bar as a box and a
 * band as a band. Over that paint lies what the layer's styles set and what it holds itself, as on a node
 * (DECISIONS.md, "A layer with no node as one bar", "An attribute means the same on every object it fits").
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
  const stated = b.stated === true ? { stated: true as const } : {};
  return { id: b.id, rect, label, bar: true, ...box, ...blocked, ...stated };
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
