import type { Point, Rect } from "../../core/geometry.ts";
import { inset, rectInside } from "../../core/geometry.ts";
import { hasHead, strokeLook } from "../../theme/paint.ts";
import { DEFAULT_THEME } from "../../theme/themes.ts";
import { alignedIn, lineBox, lineHeight, placeLine, placeLines } from "../base/lines.ts";
import { overlaps, segmentHits } from "../base/rects.ts";
import { FRAME, ROUTE, STEP, WALL } from "../base/sizes.ts";
import { badgeRect, settleBadges } from "../labels/badge.ts";
import { placeNotes } from "../labels/note.ts";
import { steerEdges } from "../route/steer.ts";
import type { Scene, SceneWall } from "../scene.ts";
import type { edges } from "./edges.ts";
import { roundScene } from "./round.ts";

type Edged = ReturnType<typeof edges>;
type AcrossWall = Edged["acrossWalls"][number];
type BesideWall = Edged["besideWalls"][number];

/** The step a wall's label up and down tries its places at: the 4 px grid every height of the layout keeps. */
const WALL_LABEL_STEP = 4;

/** The walls and the notes. */
export function walls(c: Edged) {
  // Walls (specs/decisions, "Walls as space"): each as long as the nodes of its sides. A labelled one draws a dashed
  // line through its middle, and its label above the line at the first place along
  // it that no crossing edge comes near.
  steer(c);
  const boxRects = new Map<string, Rect>([
    ...c.sceneNodes.map((n) => [n.id, n.rect] as const),
    ...c.sceneGroups.map((g) => [g.id, g.rect] as const),
  ]);
  const sceneWalls: SceneWall[] = wallsAcross(c, boxRects);
  const labelRects = textRects(c);
  // Walls up and down: from the top of the highest node of either side to the bottom of
  // the lowest. A label sits at the top, centred, at the first height no crossing edge
  // comes near, and the dashed line runs on below it.
  for (const b of c.besideWalls) {
    const out = wallBeside(c, b, boxRects, labelRects);
    if (out !== undefined) sceneWalls.push(out);
  }
  breakLines(sceneWalls, labelRects);

  // A badge its label's slot left touching something slides along its edge (specs/decisions, "Step badges ride the edge").
  if (c.withText) settle(c, sceneWalls);

  // Notes (specs/decisions, "Notes as callouts or footnotes"): a card beside its target, or a footnote where the agent says so.
  const placedNotes = c.withText ? notes(c, sceneWalls, labelRects) : [];

  return { ...c, sceneWalls, placedNotes };
}

/** Steers the edges off the nodes and groups they would pass through. */
function steer(c: Edged): void {
  const nodeRects = new Map(c.sceneNodes.map((n) => [n.id, n.rect]));
  steerEdges({
    edges: c.sceneEdges,
    facts: c.factsById,
    nodes: nodeRects,
    objects: new Map([...nodeRects, ...c.sceneGroups.map((g) => [g.id, g.rect] as const)]),
  });
}

/** The walls across the picture, stacked in their gutters in the order they come. */
function wallsAcross(c: Edged, boxRects: Map<string, Rect>): SceneWall[] {
  const out: SceneWall[] = [];
  const stacked = new Map<number, number>();
  for (const w of c.acrossWalls) {
    const k = stacked.get(w.gutter) ?? 0;
    stacked.set(w.gutter, k + 1);
    const wall = wallAcross(c, w, k, boxRects);
    if (wall !== undefined) out.push(wall);
  }
  return out;
}

/** One wall across, the k-th in its gutter, or undefined when none of its sides is drawn. */
function wallAcross(
  c: Edged,
  { wall, gutter }: AcrossWall,
  k: number,
  boxRects: Map<string, Rect>,
): SceneWall | undefined {
  const rects = [...wall.between, ...wall.and].flatMap((id) => boxRects.get(id) ?? []);
  if (rects.length === 0) return undefined;
  const x0 = Math.min(...rects.map((r) => r.x)) - WALL.reach;
  const x1 = Math.max(...rects.map((r) => r.x + r.w)) + WALL.reach;
  const y0 = (c.wallTops.get(gutter) ?? 0) + k * WALL.space;
  const out: SceneWall = {
    id: wall.id,
    run: "across",
    rect: { x: x0, y: y0, w: x1 - x0, h: WALL.space },
  };
  const text = c.labels.get(wall.id)?.text;
  if (text !== undefined) {
    const mid = y0 + WALL.space / 2;
    out.line = { a: { x: x0, y: mid }, b: { x: x1, y: mid } };
    if (c.withText) labelAcross(c, out, text, [x0, x1]);
  }
  return out;
}

/**
 * Seats the label of a wall across above its line, at the first place along it that no edge running down or up
 * comes near. Along the wall, and nowhere else: where no place is clear, the label sits at the start, and the write
 * is refused (specs/decisions, "A label moves no node and no edge").
 */
function labelAcross(c: Edged, out: SceneWall, label: string, [x0, x1]: [number, number]): void {
  const { m, T } = c;
  const mid = out.rect.y + WALL.space / 2;
  const lh = lineBox("layer-label", m, T);
  const w = m.measure(label, T["layer-label"]).width;
  const top = mid - WALL.labelGap - lh;
  const crossing = crossingXs(c.sceneEdges, top, mid);
  const placed = firstFree(crossing, w, x0 + WALL.reach, x1 - WALL.reach);
  if (placed === undefined) out.blocked = true;
  out.label = placeLine("layer-label", label, { x: placed ?? x0 + WALL.reach, top }, m, T);
}

/** The x of every edge that runs down or up through the height from top to bottom, from left to right. */
function crossingXs(edges: Edged["sceneEdges"], top: number, bottom: number): number[] {
  return edges
    .flatMap((e) =>
      e.points.slice(1).flatMap((b, j) => {
        const a = e.points[j] as Point;
        const lo = Math.min(a.y, b.y);
        const hi = Math.max(a.y, b.y);
        return a.x === b.x && lo < bottom && hi > top ? [a.x] : [];
      }),
    )
    .sort((p, q) => p - q);
}

/** The first place from x on where a label w wide stays clear of every crossing, or undefined past the end. */
function firstFree(crossing: number[], w: number, from: number, end: number): number | undefined {
  let x = from;
  for (const c of crossing) {
    if (c < x - WALL.labelClear) continue;
    if (c > x + w + WALL.labelClear) break;
    x = c + WALL.labelClear;
  }
  return x + w <= end ? x : undefined;
}

/** The text a wall's label and edge keep clear of: edge, group, band and lane labels. */
function textRects(c: Edged): Rect[] {
  const { sceneEdges, sceneGroups, sceneBands, sceneLanes, sceneTexts } = c;
  return [
    ...sceneEdges.flatMap((e) => (e.label === undefined ? [] : [e.label.bbox])),
    ...sceneEdges.flatMap((e) => (e.step === undefined ? [] : [badgeRect(e.step)])),
    ...sceneGroups.flatMap((g) => [g.label.bbox, ...(g.sublabel ? [g.sublabel.bbox] : [])]),
    ...sceneBands.flatMap((x) => (x.label === undefined ? [] : [x.label.bbox])),
    ...sceneLanes.map((x) => x.label.bbox),
    ...sceneTexts.map((x) => x.rect),
  ];
}

/** One wall up and down, or undefined when none of its sides is drawn. */
function wallBeside(
  c: Edged,
  b: BesideWall,
  boxRects: Map<string, Rect>,
  labelRects: Rect[],
): SceneWall | undefined {
  const rects = [...b.wall.between, ...b.wall.and].flatMap((id) => boxRects.get(id) ?? []);
  if (rects.length === 0) return undefined;
  const y0 = Math.min(...rects.map((r) => r.y)) - WALL.reach;
  const y1 = Math.max(...rects.map((r) => r.y + r.h)) + WALL.reach;
  const rect = { x: c.centre + b.x0, y: y0, w: b.x1 - b.x0, h: y1 - y0 };
  const out: SceneWall = { id: b.wall.id, run: "beside", rect };
  if (c.labels.get(b.wall.id)?.text !== undefined) labelBeside(c, { out, b, y1 }, labelRects);
  return out;
}

/**
 * Seats the label of a wall up and down and draws its line below the label. Down the wall from its top, and nowhere
 * else: where no place is clear, the label sits at the top, and the write is refused (specs/decisions, "A label moves
 * no node and no edge").
 */
function labelBeside(
  c: Edged,
  { out, b, y1 }: { out: SceneWall; b: BesideWall; y1: number },
  labelRects: Rect[],
): void {
  const { m, T, sceneNodes, sceneEdges, withText } = c;
  const y0 = out.rect.y;
  const mid = out.rect.x + out.rect.w / 2;
  const lines = c.wallLines.get(b.wall.id) ?? [];
  const h = lines.length * lineHeight("layer-label", m, T);
  const w = Math.max(0, ...lines.map((l) => l.width));
  // A place is clear when no edge, node or text comes within the label's clearance.
  const clear = (top: number) => {
    const k = WALL.labelClear;
    const r = { x: mid - w / 2 - k, y: top - k, w: w + 2 * k, h: h + 2 * k };
    if (sceneNodes.some((n) => overlaps(n.rect, r))) return false;
    if (labelRects.some((t) => overlaps(t, r))) return false;
    return sceneEdges.every((e) =>
      e.points.slice(1).every((p, j) => !segmentHits(e.points[j] as Point, p, r)),
    );
  };
  const tops: number[] = [];
  for (let t = y0; t + h <= y1; t += WALL_LABEL_STEP) tops.push(t);
  const placed = tops.find(clear);
  if (placed === undefined && withText) out.blocked = true;
  const y = placed ?? y0;
  if (withText) {
    const place = alignedIn(c.labels.get(b.wall.id)?.align, mid - w / 2, w);
    out.label = placeLines("layer-label", lines, { ...place, top: y }, m, T);
  }
  out.line = { a: { x: mid, y: y + h + WALL.labelGap }, b: { x: mid, y: y1 } };
}

/** A dashed line breaks where it would cross text: a label of an edge the wall allows, or another wall's label. */
function breakLines(sceneWalls: SceneWall[], labelRects: Rect[]): void {
  for (const wl of sceneWalls) {
    if (wl.line === undefined) continue;
    const others = sceneWalls.flatMap((x) =>
      x === wl || x.label === undefined ? [] : [x.label.bbox],
    );
    const gaps = lineGaps(wl.line, [...labelRects, ...others]);
    if (gaps.length > 0) wl.line.gaps = gaps;
  }
}

/** Where a wall's line from a to b passes through the texts, each widened by the label gap, in order along it. */
function lineGaps({ a, b }: { a: Point; b: Point }, texts: Rect[]): [number, number][] {
  const across = a.y === b.y;
  return texts
    .filter((t) =>
      across
        ? t.y < a.y && t.y + t.h > a.y && t.x < b.x && t.x + t.w > a.x
        : t.x < a.x && t.x + t.w > a.x && t.y < b.y && t.y + t.h > a.y,
    )
    .map((t): [number, number] =>
      across
        ? [t.x - WALL.labelGap, t.x + t.w + WALL.labelGap]
        : [t.y - WALL.labelGap, t.y + t.h + WALL.labelGap],
    )
    .sort((p, q) => p[0] - q[0]);
}

/** The notes seated among everything drawn: what they keep off, the areas they may sit in, and the bounds. */
function notes(c: Edged, sceneWalls: SceneWall[], labelRects: Rect[]) {
  const { d, sp, m, T, sceneNodes, sceneGroups, sceneEdges, sceneLanes, sceneBands } = c;
  const { legend, legendFrame, title, subtitle, headBottom, width, sides } = c;
  return placeNotes(
    d,
    c.footnotes,
    {
      nodes: sceneNodes,
      groups: sceneGroups,
      edges: sceneEdges,
      solid: [
        ...labelRects,
        // A label a badge moved stands where it now is.
        ...sceneEdges.flatMap((e) => (e.label === undefined ? [] : [e.label.bbox])),
        // A note's dotted line meets its edge, but keeps off the edge's badge.
        ...sceneEdges.flatMap((e) =>
          e.step === undefined ? [] : [badgeRect({ ...e.step, r: e.step.r + STEP.clear })],
        ),
        ...sceneWalls.flatMap((x) => [x.rect, ...(x.label ? [x.label.bbox] : [])]),
        ...sceneLanes.map((x) => x.head),
        ...c.sceneHeadings.map((h) => h.label.bbox),
        ...(legendFrame === undefined ? [] : [legendFrame]),
        ...legend.flatMap((it) => [it.label.bbox, it.rect]),
        title.bbox,
        ...(subtitle ? [subtitle.bbox] : []),
      ],
      areas: [
        ...sceneGroups.map((g) => g.rect),
        ...sceneLanes.map((x) => x.rect),
        ...sceneBands.map((x) => x.rect),
      ],
      bounds: {
        x: sp.margin.left,
        y: headBottom + FRAME.titleGap / 2,
        w: width - sides,
        h: c.lanesBottom - headBottom - FRAME.titleGap / 2,
      },
      list: { x: sp.margin.left, y: c.listTop, w: c.textW },
    },
    m,
    T,
  );
}

/** Settles the badges among what is drawn, walls and all. */
function settle(c: Edged, sceneWalls: SceneWall[]): void {
  const { theme, sceneNodes, captions, sceneGroups, sceneBands, sceneLanes, solid } = c;
  settleBadges(c.sceneEdges, {
    solid: [
      ...sceneNodes.flatMap((n) => [n.rect, ...(n.marks ?? []).map((x) => x.rect)]),
      ...captions,
      ...sceneWalls.flatMap((x) => (x.label ? [x.label.bbox] : [])),
    ],
    lines: sceneWalls.flatMap((x) => (x.line ? [{ a: x.line.a, b: x.line.b }] : [])),
    borders: [
      ...sceneGroups.map((g) => ({ id: g.id, rect: g.rect })),
      ...sceneBands.map((b) => ({ id: b.id, rect: b.rect })),
    ],
    heads: (e) => {
      const head = strokeLook(e.width, theme.paint).arrow.length;
      return {
        start: e.both === true ? head : 0,
        end: hasHead(theme.paint, c.d.types, e.kind) ? head : 0,
      };
    },
    inside: (e) => c.insideOf(e.id),
    // As an edge's label keeps clear when it moves along its edge: off what is solid, and
    // wholly inside or outside each group, band and lane.
    label: (r) => {
      const wide = inset(r, -ROUTE.labelClear);
      const off = [
        ...solid,
        ...sceneNodes.flatMap((n) => (n.marks ?? []).map((x) => x.rect)),
        ...sceneWalls.flatMap((x) => [x.rect, ...(x.label ? [x.label.bbox] : [])]),
      ];
      if (off.some((s) => overlaps(wide, s))) return false;
      const areas = [...sceneGroups, ...sceneBands, ...sceneLanes].map((x) => x.rect);
      return areas.every((b) => !overlaps(wide, b) || rectInside(wide, b));
    },
  });
}

/** The words around the drawing the scene holds when the diagram has them, the legend and the groups. */
function frameParts(c: ReturnType<typeof walls>): Partial<Scene> {
  const { theme, d, subtitle, note, legendFrame } = c;
  const out: Partial<Scene> = {};
  if (subtitle !== undefined) out.subtitle = subtitle;
  if (note !== undefined) out.note = note;
  out.legend = c.legend;
  if (legendFrame !== undefined) out.legendFrame = legendFrame;
  out.groups = c.sceneGroups;
  if (d.lines !== undefined) out.lines = d.lines;
  if (theme !== DEFAULT_THEME) out.paint = theme.paint;
  if (d.types !== undefined) out.types = d.types;
  return out;
}

/** The regions, walls and notes the scene holds when the diagram has any. */
function regionParts(c: ReturnType<typeof walls>): Partial<Scene> {
  const { sceneBands, sceneLanes, sceneHeadings, sceneWalls, placedNotes } = c;
  const out: Partial<Scene> = {};
  if (sceneBands.length > 0) out.bands = sceneBands;
  if (sceneLanes.length > 0) out.lanes = sceneLanes;
  if (sceneHeadings.length > 0) out.headings = sceneHeadings;
  if (sceneWalls.length > 0) out.walls = sceneWalls;
  if (placedNotes.length > 0) out.notes = placedNotes;
  return out;
}

/** The scene, made whole. */
export function finish(c: ReturnType<typeof walls>) {
  const scene: Scene = {
    width: c.width,
    height: c.height,
    title: c.title,
    layers: c.sceneLayers,
    nodes: c.sceneNodes,
    edges: c.sceneEdges,
    ...frameParts(c),
    ...regionParts(c),
  };
  // The texts in the order they were made.
  const made = new Map(c.diagramTexts.map((t, k) => [t.id, k]));
  if (c.sceneTexts.length > 0) {
    scene.texts = c.sceneTexts.sort((a, b) => (made.get(a.id) ?? 0) - (made.get(b.id) ?? 0));
  }
  return { scene: roundScene(scene), centre: c.centre };
}
