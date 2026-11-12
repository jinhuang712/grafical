import { segmentCrossesRect, segmentsOf } from "../../geometry.ts";
import type { Diagram } from "../../model/objects/diagram.ts";
import type { LabelAlign } from "../../model/objects/label.ts";
import type { Layer } from "../../model/objects/layer.ts";
import type { DiagramText } from "../../model/objects/text.ts";
import type {
  PlacedText,
  Rect,
  SceneBand,
  SceneGroup,
  SceneHeading,
  SceneLane,
  SceneLayer,
  SceneNode,
} from "../../scene.ts";
import type { Line } from "../../text/types.ts";
import { BAND, GROUP, LANE } from "../../theme/geometry.ts";
import { isDot, textTop } from "../../theme/shapes/index.ts";
import { ceil4, empty, lookPart, overlaps, trackLead } from "../compose.ts";
import { atSide, outsideOf } from "../place.ts";
import { assemble } from "../route/index.ts";
import { seatText, type TextBox } from "../seat/text.ts";
import { leftInset, markRects, nodeLines } from "../size.ts";
import { lookOf } from "../space.ts";
import { alignedIn, lineHeight, placeLine, placeLines } from "../text.ts";
import type { frame } from "./frame.ts";

/**
 * How a drawn layer is painted. Its look is the agent's: without one, a bar is a box and a band a band. Over that
 * paint lies what the layer's styles set and what it holds itself, as on a node (specs/decisions, "A layer with no
 * node as one bar", "An attribute means the same on every object it fits").
 */
function drawnAs(
  d: Diagram,
  layer: Layer | undefined,
  bar: boolean,
): Pick<SceneBand, "box" | "look"> {
  const box = (layer?.look ?? (bar ? "box" : "band")) === "box" ? { box: true as const } : {};
  const look = lookOf(d, layer);
  return look === undefined ? box : { ...box, look };
}

/** The scene's layers, groups, bands, lanes and headings. */
export function regions(c: ReturnType<typeof frame>) {
  const {
    T,
    d,
    sp,
    labelW,
    layers,
    groups,
    contentRight,
    bandLayers,
    colLanes,
    routing,
    bandLeft,
    half,
    laneStyle,
    laneLh,
    layerLanes,
    laneLeft,
    laneRight,
    headW,
    colLines,
    headH,
    sides,
    width,
    centre,
    outside,
    inFoot,
    heads,
    pads,
    headsAt,
    padsAt,
    bandHeadH,
    layerTops,
    gutterTops,
    endPads,
    headed,
    headLines,
    headingTop,
    lanesTop,
    borders,
    laneTops,
    lanesBottom,
    bottom,
    m,
    withText,
  } = c;
  const height = ceil4(bottom + sp.margin.bottom);

  const layerH = (i: number) => layers[i]?.layerH ?? 0;
  const nodeTop = (layer: number, h: number) => (layerTops[layer] ?? 0) + (layerH(layer) - h) / 2;
  const assembled = assemble(routing, {
    centre,
    top: (n) => nodeTop(n.layer, n.h),
    layerMid: (layer) => (layerTops[layer] ?? 0) + layerH(layer) / 2,
    // Layers sit on fixed slots from the top of the gutter's tracks, so that a layer
    // keeps its place when layers are added below it.
    trackY: (g, row) =>
      (gutterTops[g] ?? 0) + (endPads[g] ?? 0) + trackLead(sp) + row * sp.trackPitch,
  });

  const layerLabelStyle = T["layer-label"];
  const sceneLayers: SceneLayer[] = layers.map((l, i) => {
    const top = layerTops[i] ?? 0;
    const h = layerH(i);
    const lines =
      withText && l.label !== undefined ? m.wrap(l.label, layerLabelStyle, 2 * half) : [];
    const label = placeLines("layer-label", lines, sp.margin.left, top, "start", m, T);
    return { id: l.id, band: { x: sp.margin.left, y: top, w: width - sides, h }, label };
  });

  const depthOf = (g: (typeof groups)[number]): number => {
    const parent = groups.find((p) => p.id === g.parent);
    return parent === undefined ? 1 : 1 + depthOf(parent);
  };
  // Outer boxes first, so that each is drawn under the boxes inside it.
  const outerFirst = groups
    .map((g, k) => ({ g, k }))
    .sort((a, b) => depthOf(a.g) - depthOf(b.g) || a.k - b.k)
    .map((x) => x.g);
  /** How far below where a label is placed its ink's middle lies. */
  const middleOf = (text: string) => {
    const b = placeLine("group-label", text, 0, 0, m, T).bbox;
    return b.y + b.h / 2;
  };
  /**
   * Where a label the agent did not place starts: the leftmost seat in its group's head, every
   * 4 px and the rightmost exactly, that no edge and no edge's label comes nearer than the
   * engine keeps its edges. No edge or node moves for it: where no seat is clear, it sits at
   * the left, and the write is refused as title-blocked (specs/decisions, "A label moves no node and no edge").
   */
  const seat = (g: (typeof groups)[number], ly: number): number => {
    const first = centre + g.x0 + GROUP.labelInset;
    if (!withText) return first;
    const last = centre + g.x1 - GROUP.labelInset - g.labelW;
    const xs: number[] = [];
    for (let x = first; x <= last + 1e-6; x += 4) xs.push(x);
    if (xs.length > 0 && (xs[xs.length - 1] as number) < last - 1e-6) xs.push(last);
    // The label and its sublabel take one span, as high as the label.
    const ink = placeLine("group-label", g.label, first, ly, m, T).bbox;
    const clr = GROUP.labelClear;
    const clear = (x: number) => {
      const r = { x: x - clr, y: ink.y - clr, w: g.labelW + 2 * clr, h: ink.h + 2 * clr };
      for (const a of assembled.values()) {
        if (segmentsOf(a.points).some((s) => segmentCrossesRect(s, r))) return false;
        if (a.label !== undefined && overlaps(a.label, r)) return false;
      }
      return true;
    };
    return xs.find(clear) ?? first;
  };
  const sceneGroups: SceneGroup[] = outerFirst.map((g) => {
    const y0 = (layerTops[g.top] ?? 0) - heads(g) + outside(g, "top");
    const y1 = (layerTops[g.bottom] ?? 0) + layerH(g.bottom) + pads(g) - outside(g, "bottom");
    const rect: Rect = { x: centre + g.x0, y: y0, w: g.x1 - g.x0, h: y1 - y0 };
    const groupLook = lookOf(
      d,
      d.groups?.find((x) => x.id === g.id),
      d.groups,
    );
    // In its head, in its foot, a head's height outside its top or bottom side, or beside its layers.
    const mid = withText ? middleOf(g.label) : 0;
    const along = g.titleAt?.at ?? 0.5;
    const ly = atSide(g)
      ? y0 + GROUP.labelTop + along * (y1 - y0 - 2 * GROUP.labelTop - 2 * mid)
      : (outsideOf(g, "top")
          ? y0 - GROUP.head
          : outsideOf(g, "bottom")
            ? y1
            : inFoot(g)
              ? y1 - GROUP.head
              : y0) + GROUP.labelTop;
    const lx = g.titleAt === undefined ? seat(g, ly) : centre + g.labelX;
    const label = withText
      ? placeLine("group-label", g.label, lx, ly, m, T)
      : empty("group-label", lx, ly);
    const out: SceneGroup = { id: g.id, rect, label, members: g.members };
    if (groupLook !== undefined) out.look = groupLook;
    const kind = d.groups?.find((x) => x.id === g.id)?.kind;
    if (kind !== undefined) out.kind = kind;
    if (depthOf(g) > 1) out.depth = depthOf(g);
    const sub = d.groups?.find((x) => x.id === g.id)?.sublabel;
    if (sub !== undefined && withText) {
      const x = lx + labelW(g) + GROUP.sublabelGap;
      out.sublabel = placeLine("group-sublabel", sub, x, ly, m, T);
    }
    return out;
  });

  const sceneBands: SceneBand[] = [...bandLayers].map(([i, b]): SceneBand => {
    const box = drawnAs(d, d.layers[i], b.bar);
    if (b.bar) {
      const y0 = layerTops[i] ?? 0;
      const rect: Rect = {
        x: centre + bandLeft,
        y: y0,
        w: contentRight + BAND.padX - bandLeft,
        h: layerH(i),
      };
      const top = y0 + (layerH(i) - lineHeight("layer-label", m, T)) / 2;
      if (b.label === undefined) return { id: b.id, rect, bar: true, ...box };
      const label = withText
        ? placeLine("layer-label", b.label, centre + b.labelX, top, m, T)
        : empty("layer-label", centre + b.labelX, top);
      const blocked = b.blocked === true ? { blocked: true as const } : {};
      return { id: b.id, rect, label, bar: true, ...box, ...blocked };
    }
    const y0 = (layerTops[i] ?? 0) - headsAt(i) - bandHeadH(i);
    const y1 = (layerTops[i] ?? 0) + layerH(i) + padsAt(i) + BAND.pad;
    const x0 = centre + bandLeft;
    const rect: Rect = { x: x0, y: y0, w: contentRight + BAND.padX - bandLeft, h: y1 - y0 };
    if (b.label === undefined) return { id: b.id, rect, ...box };
    const label = withText
      ? placeLine("layer-label", b.label, centre + b.labelX, y0 + BAND.labelTop, m, T)
      : empty("layer-label", centre + b.labelX, y0 + BAND.labelTop);
    return { id: b.id, rect, label, ...box };
  });
  const sceneLanes: SceneLane[] = [];
  const laneLabel = (
    id: string,
    lines: Line[],
    x: number,
    w: number,
    y: number,
    plain: LabelAlign,
    /** The room a layer lane's head leaves below its label. */
    spare = 0,
  ) => {
    const lane = d.lanes?.find((l) => l.id === id);
    const at = alignedIn(lane?.labelAlign ?? plain, x, w);
    const along = lane?.labelAt;
    if (along !== undefined && spare === 0 && plain === "center") {
      return placeLines("lane-label", lines, x + along * w, y + LANE.labelTop, along, m, T);
    }
    const down = along === undefined ? 0 : along * spare;
    return placeLines("lane-label", lines, at.x, y + LANE.labelTop + down, at.align, m, T);
  };
  for (const x of layerLanes) {
    const y0 = x.first === 0 ? lanesTop : (laneTops.get(x.first - 1) ?? 0);
    const y1 = x.last === layers.length - 1 ? lanesBottom : (borders.get(x.last) ?? 0);
    const rect: Rect = { x: centre + laneLeft, y: y0, w: laneRight - laneLeft, h: y1 - y0 };
    const lx = rect.x + LANE.labelInset;
    const lines = withText ? m.wrap(x.label, laneStyle, headW - 2 * LANE.labelInset) : [];
    sceneLanes.push({
      id: x.id,
      ...lookPart(
        d,
        d.lanes?.find((y) => y.id === x.id),
        d.lanes,
      ),
      run: "layers",
      rect,
      head: { x: rect.x, y: y0, w: headW, h: y1 - y0 },
      label: laneLabel(
        x.id,
        lines,
        lx,
        headW - 2 * LANE.labelInset,
        y0,
        "left",
        Math.max(0, y1 - y0 - 2 * LANE.labelTop - lines.length * laneLh),
      ),
    });
  }
  colLanes.forEach((l, k) => {
    const rect: Rect = { x: centre + l.x0, y: lanesTop, w: l.x1 - l.x0, h: lanesBottom - lanesTop };
    const cx = centre + (l.x0 + l.x1) / 2;
    const laneRoom = l.x1 - l.x0 - 2 * LANE.labelInset;
    sceneLanes.push({
      id: l.id,
      ...lookPart(
        d,
        d.lanes?.find((y) => y.id === l.id),
        d.lanes,
      ),
      run: "columns",
      rect,
      head: { x: rect.x, y: lanesTop, w: rect.w, h: headH },
      label: laneLabel(l.id, colLines[k] ?? [], cx - laneRoom / 2, laneRoom, lanesTop, "center"),
    });
  });
  const sceneHeadings: SceneHeading[] = headed.map((h, k) => {
    const w = h.x1 - h.x0;
    const along = h.at ?? 0.5;
    const x = centre + h.x0 + along * w;
    return {
      id: h.id,
      label: withText
        ? placeLines("lane-label", headLines[k] ?? [], x, headingTop, along, m, T)
        : empty("lane-label", x, headingTop),
    };
  });
  return {
    ...c,
    height,
    nodeTop,
    assembled,
    sceneLayers,
    seat,
    sceneGroups,
    sceneBands,
    sceneLanes,
    sceneHeadings,
  };
}

/** The scene's nodes. */
export function nodes(c: ReturnType<typeof regions>) {
  const {
    T,
    d,
    followable,
    layers,
    diagramTexts,
    textBoxes,
    centre,
    sceneTexts,
    nodeTop,
    sceneGroups,
    sceneBands,
    sceneLanes,
    facts,
    m,
    withText,
  } = c;
  const boxOf = new Map<string, Rect>();
  for (const g of sceneGroups) boxOf.set(g.id, g.rect);
  for (const b of sceneBands) boxOf.set(b.id, b.rect);
  for (const x of sceneLanes) boxOf.set(x.id, x.rect);
  const factsById = new Map(facts.edges.map((e) => [e.id, e]));

  const nodeLh = lineHeight("node-label", m, T);
  const subLh = lineHeight("node-sublabel", m, T);
  const sceneNodes: SceneNode[] = [];
  for (const l of layers) {
    for (const n of l.nodes) {
      const rect: Rect = { x: centre + n.x, y: nodeTop(l.index, n.h), w: n.w, h: n.h };
      // A text in a cell is no node of the scene: no edge ends at it.
      if (n.node.box !== undefined) {
        const t = diagramTexts.find((x) => x.id === n.id) as DiagramText;
        const box = textBoxes.get(n.id) as TextBox;
        sceneTexts.push(seatText(t, box, "cell", rect.x, rect.y, m, T, withText));
        continue;
      }
      const marks = markRects(n.node, rect, m);
      const texts: PlacedText[] = [];
      const inset = leftInset(n.node, m);
      // A dot's label stays in the file and in show, but is not drawn (specs/decisions, "Every layered diagram type").
      if (withText && !isDot(n.node.kind)) {
        const {
          label: lines,
          sub,
          room,
        } = nodeLines(n.node.kind, n.w, n.h, n.node.label, n.node.sublabel, m, T, inset);
        const block = lines.length * nodeLh + sub.length * subLh;
        const top = textTop(n.node.kind, rect, block);
        // A left mark takes a column, so the text centres in what is left.
        const cx = rect.x + rect.w / 2 + inset / 2;
        const at = alignedIn(n.node.labelAlign, cx - room / 2, room);
        texts.push(placeLines("node-label", lines, at.x, top, at.align, m, T));
        if (sub.length > 0) {
          texts.push(
            placeLines("node-sublabel", sub, at.x, top + lines.length * nodeLh, at.align, m, T),
          );
        }
      }
      sceneNodes.push({
        id: n.id,
        layer: l.id,
        kind: n.node.kind,
        ...lookPart(d, n.node, followable),
        rect,
        ...(marks.length > 0 ? { marks } : {}),
        texts,
      });
    }
  }

  return { ...c, boxOf, factsById, sceneNodes };
}
