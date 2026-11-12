import { inset, rectInside } from "../../geometry.ts";
import type { Point, Rect, Scene, SceneWall } from "../../scene.ts";
import { FRAME, ROUTE, STEP, WALL } from "../../theme/geometry.ts";
import { hasHead, strokeLook } from "../../theme/paint.ts";
import { DEFAULT_THEME } from "../../theme/themes.ts";
import { overlaps, roundScene, segmentHits } from "../compose.ts";
import { badgeRect, settleBadges } from "../seat/badge.ts";
import { placeNotes } from "../seat/note.ts";
import { steerEdges } from "../steer.ts";
import { alignedIn, lineBox, lineHeight, placeLine, placeLines } from "../text.ts";
import type { edges } from "./edges.ts";

/** The walls and the notes. */
export function walls(c: ReturnType<typeof edges>) {
  const {
    T,
    d,
    sp,
    wallLines,
    besideWalls,
    acrossWalls,
    title,
    textW,
    sides,
    width,
    centre,
    legend,
    legendFrame,
    subtitle,
    headBottom,
    wallTops,
    sceneTexts,
    lanesBottom,
    listTop,
    footnotes,
    sceneGroups,
    sceneBands,
    sceneLanes,
    sceneHeadings,
    factsById,
    sceneNodes,
    sceneEdges,
    m,
    withText,
  } = c;
  // Walls (specs/decisions, "Walls as space"): each as long as the nodes of its sides. A labelled one draws a dashed
  // line through its middle, and its label above the line at the first place along
  // it that no crossing edge comes near.
  const nodeRects = new Map(sceneNodes.map((n) => [n.id, n.rect]));
  steerEdges({
    edges: sceneEdges,
    facts: factsById,
    nodes: nodeRects,
    objects: new Map([...nodeRects, ...sceneGroups.map((g) => [g.id, g.rect] as const)]),
  });
  const sceneWalls: SceneWall[] = [];
  const boxRects = new Map<string, Rect>([
    ...sceneNodes.map((n) => [n.id, n.rect] as const),
    ...sceneGroups.map((g) => [g.id, g.rect] as const),
  ]);
  const stacked = new Map<number, number>();
  for (const { wall, gutter } of acrossWalls) {
    const k = stacked.get(gutter) ?? 0;
    stacked.set(gutter, k + 1);
    const rects = [...wall.between, ...wall.and].flatMap((id) => boxRects.get(id) ?? []);
    if (rects.length === 0) continue;
    const x0 = Math.min(...rects.map((r) => r.x)) - WALL.reach;
    const x1 = Math.max(...rects.map((r) => r.x + r.w)) + WALL.reach;
    const y0 = (wallTops.get(gutter) ?? 0) + k * WALL.space;
    const out: SceneWall = {
      id: wall.id,
      run: "across",
      rect: { x: x0, y: y0, w: x1 - x0, h: WALL.space },
    };
    if (wall.label !== undefined) {
      const mid = y0 + WALL.space / 2;
      out.line = { a: { x: x0, y: mid }, b: { x: x1, y: mid } };
      if (withText) {
        const lh = lineBox("layer-label", m, T);
        const w = m.measure(wall.label, T["layer-label"]).width;
        const top = mid - WALL.labelGap - lh;
        // The x of every edge that runs down or up through the label's height.
        const crossing = sceneEdges
          .flatMap((e) =>
            e.points.slice(1).flatMap((b, j) => {
              const a = e.points[j] as Point;
              const lo = Math.min(a.y, b.y);
              const hi = Math.max(a.y, b.y);
              return a.x === b.x && lo < mid && hi > top ? [a.x] : [];
            }),
          )
          .sort((p, q) => p - q);
        // The first place from x on that no crossing edge comes near, or undefined past the end.
        const free = (from: number, end: number): number | undefined => {
          let x = from;
          for (const c of crossing) {
            if (c < x - WALL.labelClear) continue;
            if (c > x + w + WALL.labelClear) break;
            x = c + WALL.labelClear;
          }
          return x + w <= end ? x : undefined;
        };
        // Along the wall, and nowhere else: where no place is clear, the label sits at the
        // start, and the write is refused (specs/decisions, "A label moves no node and no edge").
        const placed = free(x0 + WALL.reach, x1 - WALL.reach);
        if (placed === undefined) out.blocked = true;
        out.label = placeLine("layer-label", wall.label, placed ?? x0 + WALL.reach, top, m, T);
      }
    }
    sceneWalls.push(out);
  }
  // The text a wall's label and edge keep clear of: edge, group, band and lane labels.
  const labelRects: Rect[] = [
    ...sceneEdges.flatMap((e) => (e.label === undefined ? [] : [e.label.bbox])),
    ...sceneEdges.flatMap((e) => (e.step === undefined ? [] : [badgeRect(e.step)])),
    ...sceneGroups.flatMap((g) => [g.label.bbox, ...(g.sublabel ? [g.sublabel.bbox] : [])]),
    ...sceneBands.flatMap((x) => (x.label === undefined ? [] : [x.label.bbox])),
    ...sceneLanes.map((x) => x.label.bbox),
    ...sceneTexts.map((x) => x.rect),
  ];
  // Walls up and down: from the top of the highest node of either side to the bottom of
  // the lowest. A label sits at the top, centred, at the first height no crossing edge
  // comes near, and the dashed line runs on below it.
  for (const b of besideWalls) {
    const rects = [...b.wall.between, ...b.wall.and].flatMap((id) => boxRects.get(id) ?? []);
    if (rects.length === 0) continue;
    const y0 = Math.min(...rects.map((r) => r.y)) - WALL.reach;
    const y1 = Math.max(...rects.map((r) => r.y + r.h)) + WALL.reach;
    const rect = { x: centre + b.x0, y: y0, w: b.x1 - b.x0, h: y1 - y0 };
    const out: SceneWall = { id: b.wall.id, run: "beside", rect };
    const mid = rect.x + rect.w / 2;
    if (b.wall.label !== undefined) {
      const lines = wallLines.get(b.wall.id) ?? [];
      const lh = lineHeight("layer-label", m, T);
      const h = lines.length * lh;
      const w = Math.max(0, ...lines.map((l) => l.width));
      // A place is clear when no edge, node or text comes within the label's clearance.
      const clear = (top: number) => {
        const c = WALL.labelClear;
        const r = { x: mid - w / 2 - c, y: top - c, w: w + 2 * c, h: h + 2 * c };
        if (sceneNodes.some((n) => overlaps(n.rect, r))) return false;
        if (labelRects.some((t) => overlaps(t, r))) return false;
        return sceneEdges.every((e) =>
          e.points.slice(1).every((p, j) => !segmentHits(e.points[j] as Point, p, r)),
        );
      };
      // Down the wall from its top, and nowhere else: where no place is clear, the label sits
      // at the top, and the write is refused (specs/decisions, "A label moves no node and no edge").
      const tops: number[] = [];
      for (let t = y0; t + h <= y1; t += 4) tops.push(t);
      const placed = tops.find(clear);
      if (placed === undefined && withText) out.blocked = true;
      const y = placed ?? y0;
      if (withText) {
        const place = alignedIn(b.wall.labelAlign, mid - w / 2, w);
        out.label = placeLines("layer-label", lines, place.x, y, place.align, m, T);
      }
      out.line = { a: { x: mid, y: y + h + WALL.labelGap }, b: { x: mid, y: y1 } };
    }
    sceneWalls.push(out);
  }
  // A dashed line breaks where it would cross text: a label of an edge the wall allows.
  for (const wl of sceneWalls) {
    if (wl.line === undefined) continue;
    const { a, b } = wl.line;
    const across = a.y === b.y;
    const others = sceneWalls.flatMap((x) =>
      x === wl || x.label === undefined ? [] : [x.label.bbox],
    );
    const gaps = [...labelRects, ...others]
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
    if (gaps.length > 0) wl.line.gaps = gaps;
  }

  // A badge its label's slot left touching something slides along its edge (specs/decisions, "Step badges ride the edge").
  if (withText) settle(c, sceneWalls);

  // Notes (specs/decisions, "Notes as callouts or footnotes"): a card beside its target, or a footnote where the agent says so.
  const placedNotes = withText
    ? placeNotes(
        d,
        footnotes,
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
            ...sceneHeadings.map((h) => h.label.bbox),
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
            h: lanesBottom - headBottom - FRAME.titleGap / 2,
          },
          list: { x: sp.margin.left, y: listTop, w: textW },
        },
        m,
        T,
      )
    : [];

  return { ...c, sceneWalls, placedNotes };
}

/** Settles the badges among what is drawn, walls and all. */
function settle(c: ReturnType<typeof edges>, sceneWalls: SceneWall[]): void {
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
      return { start: e.both === true ? head : 0, end: hasHead(e.kind) ? head : 0 };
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

/** The scene, made whole. */
export function finish(c: ReturnType<typeof walls>) {
  const {
    theme,
    d,
    diagramTexts,
    title,
    width,
    centre,
    legend,
    legendFrame,
    subtitle,
    sceneTexts,
    note,
    height,
    sceneLayers,
    sceneGroups,
    sceneBands,
    sceneLanes,
    sceneHeadings,
    sceneNodes,
    sceneEdges,
    sceneWalls,
    placedNotes,
  } = c;
  const scene: Scene = {
    width,
    height,
    title,
    layers: sceneLayers,
    nodes: sceneNodes,
    edges: sceneEdges,
  };
  if (subtitle !== undefined) scene.subtitle = subtitle;
  if (note !== undefined) scene.note = note;
  scene.legend = legend;
  if (legendFrame !== undefined) scene.legendFrame = legendFrame;
  scene.groups = sceneGroups;
  if (d.lines !== undefined) scene.lines = d.lines;
  if (theme !== DEFAULT_THEME) scene.paint = theme.paint;
  if (sceneBands.length > 0) scene.bands = sceneBands;
  if (sceneLanes.length > 0) scene.lanes = sceneLanes;
  if (sceneHeadings.length > 0) scene.headings = sceneHeadings;
  if (sceneWalls.length > 0) scene.walls = sceneWalls;
  if (placedNotes.length > 0) scene.notes = placedNotes;
  // The texts in the order they were made.
  const made = new Map(diagramTexts.map((t, k) => [t.id, k]));
  if (sceneTexts.length > 0) {
    scene.texts = sceneTexts.sort((a, b) => (made.get(a.id) ?? 0) - (made.get(b.id) ?? 0));
  }
  return { scene: roundScene(scene), centre };
}
