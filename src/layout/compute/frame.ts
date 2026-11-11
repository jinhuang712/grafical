import type { DiagramText } from "../../model/objects/text.ts";
import type { PlacedText, Rect, SceneLegendItem, SceneText } from "../../scene.ts";
import { BAND, FRAME, GROUP, HEADING, LANE, TEXT, WALL } from "../../theme/geometry.ts";
import { shapeOf } from "../../theme/shapes/index.ts";
import { ceil4, ceil8, empty, gutterHeight } from "../compose.ts";
import { outsideOf } from "../place.ts";
import { legendEntries, legendGrid, type Named, placeLegend, widestEntry } from "../seat/legend.ts";
import { footnotesHeight } from "../seat/note.ts";
import { measureText, seatText, type TextBox } from "../seat/text.ts";
import { NO_MARGIN, widest as widestMargin } from "../space.ts";
import { placeLine, placeLines } from "../text.ts";
import type { across } from "./across.ts";

/** The texts at the sides, the title, the subtitle and the legend, then the layers and gutters from top to bottom with the texts and notes around them. */
export function frame(c: ReturnType<typeof across>) {
  const {
    theme,
    T,
    stepped,
    d,
    sp,
    marginAt,
    layers,
    groups,
    bandLayers,
    colLanes,
    acrossWalls,
    routing,
    region,
    indented,
    laneStyle,
    laneLh,
    layerLanes,
    laneAt,
    headH,
    colLaneSides,
    drawLo,
    drawHi,
    facts,
    m,
    withText,
  } = c;
  let { half } = c;
  // Texts at the left and the right side of the picture sit between the drawing and the margin (specs/decisions, "A text sits in
  // a cell, at a side of the picture or at its foot"): the picture grows by the widest of each side and a gap.
  const diagramTexts = facts.texts ?? [];
  const textBoxes = new Map(diagramTexts.map((t) => [t.id, measureText(stepped, t, m, T)]));
  const textsBySide = new Map<string, DiagramText[]>();
  for (const t of diagramTexts) {
    if (t.side !== undefined) textsBySide.set(t.side, [...(textsBySide.get(t.side) ?? []), t]);
  }
  const textsAt = (side: string): readonly DiagramText[] => textsBySide.get(side) ?? [];
  const footTexts = diagramTexts.filter((t) => t.foot === true);
  const textEdge = (side: string) => {
    const ws = textsAt(side).map((t) => textBoxes.get(t.id)?.w ?? 0);
    return ws.length === 0 ? 0 : Math.max(...ws) + TEXT.gap;
  };
  const textLeft = textEdge("left");
  const textRight = textEdge("right");
  const [lo, hi] = [drawLo - textLeft, drawHi + textRight];
  const offCentre =
    layerLanes.length > 0 ||
    indented ||
    colLaneSides ||
    textLeft > 0 ||
    textRight > 0 ||
    groups.some((g) => outsideOf(g, "left") || outsideOf(g, "right"));
  const shift = offCentre ? Math.round((lo + hi) / 8) * 4 : 0;
  if (offCentre) half = Math.max(shift - lo, hi - shift);
  half = ceil4(Math.max(half, 80));

  // The frame: title, subtitle and legend at the top, the footnote at the bottom.
  let title = withText
    ? placeLine("title", d.title, sp.margin.left, sp.margin.top, m, T)
    : empty("title", sp.margin.left, sp.margin.top);
  // The legend draws only what the agent named (specs/decisions, "The legend says only what the agent named").
  const entries = withText
    ? legendEntries(d, theme.paint).filter((it): it is Named => it.text !== undefined)
    : [];
  const hasLegend = entries.length > 0;
  // Where the legend sits, how it runs and whether it has a frame (specs/decisions, "A legend sits beside the title
  // unless the agent puts it under the title or the picture", "A legend runs as a grid by kind unless the agent chooses
  // across or down"). A legend that names nothing draws nothing, whatever its settings.
  const place = d.legendPlace ?? "beside-title";
  const beside = hasLegend && place === "beside-title";
  const legendPad = hasLegend && d.legendFrame === true ? FRAME.legendPad : 0;
  const textW = Math.max(2 * half, FRAME.minTextWidth);
  const subLines =
    withText && d.subtitle !== undefined && d.subtitle !== ""
      ? m.wrap(d.subtitle, T.subtitle, textW)
      : [];
  const noteLines =
    withText && d.caption !== undefined && d.caption !== "" ? m.wrap(d.caption, T.note, textW) : [];
  const widest = (lines: { width: number }[]) => Math.max(0, ...lines.map((l) => l.width));
  const sides = sp.margin.left + sp.margin.right;
  // An across legend wraps at the room its place gives: beside the title, what the content leaves beside the title and
  // the subtitle; under it, the content's width. The frame's room inside it comes off. It is never less than its widest entry.
  const roomFor = beside
    ? Math.max(2 * half, FRAME.minTextWidth) -
      Math.max(title.bbox.w, widest(subLines)) -
      FRAME.legendGap
    : 2 * half;
  const grid = legendGrid(
    entries,
    m,
    T,
    d.legendRun ?? "grid",
    Math.max(widestEntry(entries, m, T), roomFor - 2 * legendPad),
  );
  /** The legend with its frame's room: what its size counts as. */
  const legendW = hasLegend ? grid.width + 2 * legendPad : 0;
  const legendH = hasLegend ? grid.height + 2 * legendPad : 0;
  const besideW = beside ? FRAME.legendGap + legendW : 0;
  // The title and the subtitle stand in one column, the legend beside them in another.
  const width = ceil8(
    Math.max(
      sides + 2 * half,
      sides + Math.max(title.bbox.w, widest(subLines)) + besideW,
      sides + widest(noteLines),
      sides + (hasLegend ? legendW : 0),
      // A text at the top or the bottom is as wide as its words need, within the picture.
      sides +
        Math.max(
          0,
          ...[...textsAt("top"), ...textsAt("bottom")].map((t) => textBoxes.get(t.id)?.w ?? 0),
        ),
    ),
  );
  const centre = (width + sp.margin.left - sp.margin.right) / 2 - shift;

  let legend: SceneLegendItem[] = [];
  let legendFrame: Rect | undefined;
  /** Seats the legend, frame included, with its top left corner at (x, y), and gives its bottom. */
  const seatLegend = (x: number, y: number): number => {
    legend = placeLegend(grid, { x: x + legendPad, y: y + legendPad }, m, T);
    if (legendPad > 0) legendFrame = { x, y, w: legendW, h: legendH };
    return y + legendH;
  };
  /** Beside the title: the first row level with the title's middle, the right side at the right margin. */
  const seatBeside = (at: PlacedText): number =>
    seatLegend(
      width - sp.margin.right - legendW,
      at.bbox.y + at.bbox.h / 2 - grid.firstRow / 2 - legendPad,
    );
  const legendBeside = beside && d.titleAt?.side !== "bottom" ? seatBeside(title) : 0;
  const titleBottom = title.bbox.y + ceil4(title.bbox.h);
  // A stated title sits at a fraction of the picture's width, short of the legend, and a
  // subtitle follows it (specs/decisions, "A region's label sits at a fraction of a side").
  const stated = d.titleAt;
  const along = stated?.at ?? 0;
  const textRoom = width - sides;
  const titleRoom = textRoom - besideW;
  const titleLine = (y: number) =>
    withText
      ? placeLine("title", d.title, sp.margin.left + along * (titleRoom - title.bbox.w), y, m, T)
      : empty("title", sp.margin.left, y);
  // The subtitle stays under the title, short of the legend beside it.
  const subtitleAt = (y: number) =>
    subLines.length > 0
      ? placeLines("subtitle", subLines, sp.margin.left + along * titleRoom, y, along, m, T)
      : undefined;
  const below = stated?.side === "bottom";
  if (stated !== undefined && !below) title = titleLine(sp.margin.top);
  let subtitle = below ? undefined : subtitleAt(titleBottom + FRAME.subtitleGap);
  // The drawing starts below the lower of the title, the subtitle and the legend. A title at the bottom takes its
  // legend with it, so the top holds neither.
  let headBottom = below
    ? sp.margin.top - FRAME.titleGap
    : Math.max(
        subtitle !== undefined ? subtitle.bbox.y + subtitle.bbox.h : titleBottom,
        legendBeside > 0 ? ceil4(legendBeside) : 0,
      );
  if (hasLegend && place === "under-title" && !below) {
    headBottom = ceil4(seatLegend(sp.margin.left, ceil4(headBottom + FRAME.legendUnder)));
  }

  // Down: layers and gutters. A gutter holds, top to bottom, the padding of the
  // groups whose last layer is above it, its tracks, and the head of the groups
  // whose first layer is below it. A head may rise beside the tracks, as in the
  // target, where no run, label or node of the gutter comes near the group; it
  // then adds only what the tracks do not already give it.
  // A node inside a node that starts in the same layer has its head below the outer
  // one's, and one that ends in the same layer its padding above it (specs/decisions, "Every layered diagram type").
  // A label in the foot takes the head's height there, and leaves a padding's at the top; a
  // label outside the node takes a head's height outside its side, and leaves a padding's
  // inside (specs/decisions, "The agent states where a group's label sits").
  const outside = (g: (typeof groups)[number], side: "top" | "bottom") =>
    outsideOf(g, side) ? GROUP.head : 0;
  const inHead = (g: (typeof groups)[number]) =>
    g.titleAt === undefined || (g.titleAt.side === "top" && g.titleAt.place === "inside");
  const inFoot = (g: (typeof groups)[number]) =>
    g.titleAt?.side === "bottom" && g.titleAt.place === "inside";
  const heads = (g: (typeof groups)[number]): number =>
    outside(g, "top") +
    (inHead(g) ? GROUP.head : GROUP.pad) +
    Math.max(0, ...groups.filter((c) => c.parent === g.id && c.top === g.top).map(heads));
  const pads = (g: (typeof groups)[number]): number =>
    outside(g, "bottom") +
    (inFoot(g) ? GROUP.head : GROUP.pad) +
    Math.max(0, ...groups.filter((c) => c.parent === g.id && c.bottom === g.bottom).map(pads));
  /** The height of the heads stacked above layer r, and of the paddings and feet below it. */
  const headsAt = (r: number) => Math.max(0, ...groups.filter((g) => g.top === r).map(heads));
  const padsAt = (r: number) => Math.max(0, ...groups.filter((g) => g.bottom === r).map(pads));
  /** A band that holds nodes has a head above its layer and a padding below; a bar has neither. */
  const bandHead = (r: number) => bandLayers.get(r)?.bar === false;
  /** A band's head holds its label; with none, it is a padding. */
  const bandHeadH = (r: number) => (bandLayers.get(r)?.label === undefined ? BAND.pad : BAND.head);
  const near = (g: (typeof groups)[number], lo: number, hi: number) =>
    lo < g.x1 + GROUP.clear && hi > g.x0 - GROUP.clear;
  /** Room the heads of the groups that start below gutter i still need, besides its tracks. */
  const headRoom = (i: number, tracks: number): number => {
    // A band's head sits above its groups' heads, below the tracks, in full.
    if (bandHead(i + 1)) return headsAt(i + 1) + bandHeadH(i + 1);
    const starting = groups.filter((g) => g.top === i + 1);
    if (starting.length === 0) return 0;
    const full = headsAt(i + 1);
    for (const g of starting) {
      for (const v of routing.gutters[i] ?? []) {
        if (v.row < 0) continue;
        if (v.hi - v.lo > 1e-6 && near(g, v.lo, v.hi)) return full;
        if (v.label !== undefined && near(g, v.label.x0, v.label.x0 + v.label.w)) return full;
      }
      for (const o of groups) if (o.bottom === i && near(g, o.x0, o.x1)) return full;
    }
    // A bar spans the content: the heads below it keep a group's gap from it.
    if (bandLayers.get(i)?.bar === true) return Math.max(0, full + GROUP.gap - tracks);
    const crowded = (layers[i]?.nodes ?? []).some((n) =>
      starting.some((g) => near(g, n.x, n.x + n.w)),
    );
    return Math.max(0, full + (crowded ? GROUP.clear : 0) - tracks);
  };
  const wallsAt = (i: number) => acrossWalls.filter((x) => x.gutter === i).length;
  /** Where the walls of gutter i start, top to bottom. */
  const wallTops = new Map<number, number>();
  const layerTops: number[] = [];
  const gutterTops: number[] = [];
  const endPads: number[] = [];
  let y = ceil4(headBottom + FRAME.titleGap);
  // Texts at the top sit below the header and above the drawing, one row each, in the order they were made.
  const sceneTexts: SceneText[] = [];
  for (const t of textsAt("top")) {
    const box = textBoxes.get(t.id) as TextBox;
    const x = sp.margin.left + (t.at ?? 0) * (width - sides - box.w);
    sceneTexts.push(seatText(t, box, "side", x, y, m, T, withText));
    y = ceil4(y + box.h + TEXT.footGap);
  }
  if (textsAt("top").length > 0) y = ceil4(y - TEXT.footGap + TEXT.gap);
  const drawTop = y;
  // Column headings (specs/decisions, "A column may carry a heading"): one row above the first layer, below the title
  // block and above any head that starts there. Each is centred across its column's span and wraps at its width.
  const spans = new Map<string, { x0: number; x1: number }>();
  for (const l of layers) {
    for (const n of l.nodes) {
      const c = n.node.column;
      if (c === undefined) continue;
      const s = spans.get(c);
      if (s === undefined) spans.set(c, { x0: n.x, x1: n.x + n.w });
      else spans.set(c, { x0: Math.min(s.x0, n.x), x1: Math.max(s.x1, n.x + n.w) });
    }
  }
  const headed = (d.columns ?? []).flatMap((c) => {
    const s = spans.get(c.id);
    return c.label === undefined || s === undefined
      ? []
      : [{ id: c.id, text: c.label, at: c.labelAt, ...s }];
  });
  const headLines = headed.map((h) =>
    withText ? m.wrap(h.text, laneStyle, h.x1 - h.x0 - 2 * LANE.labelInset) : [],
  );
  const headingTop = y;
  if (headed.length > 0) {
    y += Math.max(1, ...headLines.map((ls) => ls.length)) * laneLh + HEADING.gap;
  }
  const colLaneRoom = colLanes.reduce((m, x) => widestMargin(m, region(x.id)), NO_MARGIN);
  y += colLanes.length > 0 ? colLaneRoom.top : region(laneAt(0)).top;
  const lanesTop = y;
  if (colLanes.length > 0) y += headH + LANE.pad;
  if (laneAt(0) !== undefined) y += LANE.pad;
  y += headsAt(0);
  if (bandHead(0)) y += bandHeadH(0);
  /** Where a layer lane's border crosses gutter i, between two layers in different lanes. */
  const borders = new Map<number, number>();
  /** Where the lane below gutter i starts, past the margins of the lanes on either side of its border. */
  const laneTops = new Map<number, number>();
  /** The room the gutters beside a layer keep from its shapes, such as a store's cylinders. */
  const shapeRoom = (i: number) =>
    Math.max(0, ...(layers[i]?.nodes ?? []).map((n) => shapeOf(n.node.kind).roomBeside));
  layers.forEach((l, i) => {
    // A margin adds to the row gap: the larger one above a gutter, and the larger one below it.
    if (i === 0) y += marginAt(l.id).top;
    layerTops.push(y);
    y += l.layerH;
    const rows = routing.rows[i] ?? 0;
    const last = i === layers.length - 1;
    const below = last ? 0 : marginAt(layers[i + 1]?.id ?? "").top;
    const pad =
      padsAt(i) +
      (bandHead(i) ? BAND.pad : 0) +
      (rows > 0 ? shapeRoom(i) : 0) +
      marginAt(l.id).bottom;
    const walls = wallsAt(i);
    // A gutter with no runs keeps its least height only when no wall gives it room.
    const tracks = ceil4(
      rows === 0
        ? last || walls > 0
          ? 0
          : (sp.gutterSteps[0] ?? 48)
        : gutterHeight(rows, sp) + shapeRoom(i + 1),
    );
    gutterTops.push(y);
    endPads.push(pad);
    if (!last && laneAt(i) !== laneAt(i + 1)) {
      // The border runs below the gutter's tracks and walls; heads below it take their full room.
      y += pad + (rows === 0 && walls === 0 ? LANE.pad : tracks);
      wallTops.set(i, y);
      y += walls * WALL.space;
      borders.set(i, y);
      y += region(laneAt(i)).bottom + region(laneAt(i + 1)).top;
      laneTops.set(i, y);
      y += below + LANE.pad + headsAt(i + 1) + (bandHead(i + 1) ? bandHeadH(i + 1) : 0);
      return;
    }
    if (walls > 0) {
      // Nothing is placed in a wall: the heads below it take their full room (specs/decisions, "Walls as space").
      y += pad + tracks;
      wallTops.set(i, y);
      y += walls * WALL.space + below + headRoom(i, 0);
      return;
    }
    const head = last ? 0 : headRoom(i, tracks);
    y += pad + tracks + below + head;
  });
  if (colLanes.length > 0 || laneAt(layers.length - 1) !== undefined) y += LANE.pad;
  const lanesBottom = y;
  y += colLanes.length > 0 ? colLaneRoom.bottom : region(laneAt(layers.length - 1)).bottom;
  // Texts at the left and the right side sit beside the drawing, each at its fraction of its height and clear of the one before;
  // one taller than the drawing lets the picture grow below it. Texts at the bottom sit right under it, one row each.
  for (const side of ["left", "right"] as const) {
    let floor = drawTop;
    for (const t of [...textsAt(side)].sort((a, b) => (a.at ?? 0) - (b.at ?? 0))) {
      const box = textBoxes.get(t.id) as TextBox;
      const along = Math.max(0, lanesBottom - drawTop - box.h);
      const top = ceil4(Math.max(floor, drawTop + (t.at ?? 0) * along));
      const x = side === "left" ? centre + drawLo - TEXT.gap - box.w : centre + drawHi + TEXT.gap;
      sceneTexts.push(seatText(t, box, "side", x, top, m, T, withText));
      floor = top + box.h + TEXT.footGap;
      y = Math.max(y, top + box.h);
    }
  }
  for (const [k, t] of textsAt("bottom").entries()) {
    const box = textBoxes.get(t.id) as TextBox;
    const x = sp.margin.left + (t.at ?? 0) * (width - sides - box.w);
    const top = ceil4(y + (k === 0 ? TEXT.gap : TEXT.footGap));
    sceneTexts.push(seatText(t, box, "side", x, top, m, T, withText));
    y = top + box.h;
  }
  let bottom = y;
  // A legend under the picture follows it by a title's gap, and comes before the footnotes and the caption.
  if (hasLegend && place === "under-picture") {
    bottom = seatLegend(sp.margin.left, ceil4(y + FRAME.titleGap));
    y = bottom;
  }
  // Footnotes (specs/decisions, "Notes as callouts or footnotes") are listed below the content, above the footnote of specs/decisions, "Curation stays with the agent".
  const listTop = ceil4(y + FRAME.noteGap);
  // A note is a footnote where the agent says so (specs/decisions, "A note is what the agent states").
  const footnotes = new Set((d.notes ?? []).filter((x) => x.footnote === true).map((x) => x.on));
  const listH = withText ? footnotesHeight(d, footnotes, textW, m, T) : 0;
  if (listH > 0) {
    y = listTop + listH;
    bottom = y;
  }
  // Texts at the foot follow the footnotes, in the order they were made, and come before the caption.
  for (const [k, t] of footTexts.entries()) {
    const box = measureText(stepped, t, m, T, textW);
    const top = ceil4(y + (k === 0 ? FRAME.noteGap : TEXT.footGap));
    sceneTexts.push(seatText(t, box, "foot", sp.margin.left, top, m, T, withText));
    y = top + box.h;
    bottom = y;
  }
  const note =
    noteLines.length > 0
      ? placeLines("note", noteLines, sp.margin.left, ceil4(y + FRAME.noteGap), "start", m, T)
      : undefined;
  if (note !== undefined) bottom = note.bbox.y + note.bbox.h;
  if (below) {
    title = titleLine(ceil4(bottom + FRAME.noteGap));
    bottom = title.bbox.y + title.bbox.h;
    subtitle = subtitleAt(ceil4(bottom) + FRAME.subtitleGap);
    if (subtitle !== undefined) bottom = subtitle.bbox.y + subtitle.bbox.h;
    // The legend goes with the title: beside it, or under it and its subtitle.
    if (beside) bottom = Math.max(bottom, seatBeside(title));
    else if (hasLegend && place === "under-title") {
      bottom = seatLegend(sp.margin.left, ceil4(bottom + FRAME.legendUnder));
    }
  }
  return {
    ...c,
    diagramTexts,
    textBoxes,
    textsBySide,
    textsAt,
    footTexts,
    textEdge,
    textLeft,
    textRight,
    lo,
    hi,
    offCentre,
    shift,
    title,
    entries,
    hasLegend,
    place,
    beside,
    legendPad,
    textW,
    subLines,
    noteLines,
    widest,
    sides,
    roomFor,
    grid,
    legendW,
    legendH,
    besideW,
    width,
    centre,
    legend,
    legendFrame,
    seatLegend,
    seatBeside,
    legendBeside,
    titleBottom,
    stated,
    along,
    textRoom,
    titleRoom,
    titleLine,
    subtitleAt,
    below,
    subtitle,
    headBottom,
    outside,
    inHead,
    inFoot,
    heads,
    pads,
    headsAt,
    padsAt,
    bandHead,
    bandHeadH,
    near,
    headRoom,
    wallsAt,
    wallTops,
    layerTops,
    gutterTops,
    endPads,
    y,
    sceneTexts,
    drawTop,
    spans,
    headed,
    headLines,
    headingTop,
    colLaneRoom,
    lanesTop,
    borders,
    laneTops,
    shapeRoom,
    lanesBottom,
    bottom,
    listTop,
    footnotes,
    listH,
    note,
    half,
  };
}
