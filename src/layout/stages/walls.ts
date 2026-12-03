// Walls (specs/decisions, "Walls as space"): each the space it keeps between its sides, as long as the nodes of its
// sides, drawn before the edges' labels so that no text enters it; then, once the edges are drawn, a labelled one's
// label at the first place along it that is clear, and its dashed line, which breaks around text.

import type { Point, Rect } from "../../core/geometry.ts";
import { alignedIn, lineBox, lineHeight, placeLine, placeLines } from "../base/lines.ts";
import { WALL } from "../base/sizes.ts";
import type { SceneNode, SceneWall } from "../scene.ts";
import { boxesOf, type Thing, thingsOf } from "../things.ts";
import { clearOf, drawnOf } from "./drawn.ts";
import type { edges } from "./edges.ts";
import type { regions } from "./scene.ts";

type Noded = ReturnType<typeof regions> & { sceneNodes: SceneNode[] };
type Edged = ReturnType<typeof edges>;
type AcrossWall = Noded["acrossWalls"][number];
type BesideWall = Noded["besideWalls"][number];

/** The step a wall's label up and down tries its places at: the 4 px grid every height of the layout keeps. */
const WALL_LABEL_STEP = 4;

/** The space of every wall whose sides are drawn: the walls across, stacked in their gutters in the order they come, then those up and down. */
export function wallSpaces(c: Noded): SceneWall[] {
  const boxes = boxesOf(drawnOf(c));
  const out: SceneWall[] = [];
  const stacked = new Map<number, number>();
  for (const w of c.acrossWalls) {
    const k = stacked.get(w.gutter) ?? 0;
    stacked.set(w.gutter, k + 1);
    const wall = wallAcross(c, w, k, boxes);
    if (wall !== undefined) out.push(wall);
  }
  for (const b of c.besideWalls) {
    const wall = wallBeside(c, b, boxes);
    if (wall !== undefined) out.push(wall);
  }
  return out;
}

/** One wall across, the k-th in its gutter, or undefined when none of its sides is drawn. */
function wallAcross(
  c: Noded,
  { wall, gutter }: AcrossWall,
  k: number,
  boxes: Map<string, Rect>,
): SceneWall | undefined {
  const rects = [...wall.between, ...wall.and].flatMap((id) => boxes.get(id) ?? []);
  if (rects.length === 0) return undefined;
  const x0 = Math.min(...rects.map((r) => r.x)) - WALL.reach;
  const x1 = Math.max(...rects.map((r) => r.x + r.w)) + WALL.reach;
  const y0 = (c.wallTops.get(gutter) ?? 0) + k * WALL.space;
  return { id: wall.id, run: "across", rect: { x: x0, y: y0, w: x1 - x0, h: WALL.space } };
}

/** One wall up and down, from the top of the highest node of either side to the bottom of the lowest, or undefined when none of its sides is drawn. */
function wallBeside(c: Noded, b: BesideWall, boxes: Map<string, Rect>): SceneWall | undefined {
  const rects = [...b.wall.between, ...b.wall.and].flatMap((id) => boxes.get(id) ?? []);
  if (rects.length === 0) return undefined;
  const y0 = Math.min(...rects.map((r) => r.y)) - WALL.reach;
  const y1 = Math.max(...rects.map((r) => r.y + r.h)) + WALL.reach;
  return {
    id: b.wall.id,
    run: "beside",
    rect: { x: c.centre + b.x0, y: y0, w: b.x1 - b.x0, h: y1 - y0 },
  };
}

/** What a wall's label keeps clear of: everything drawn so far but its own wall. */
const roomFor = (c: Edged, own: string): Thing[] =>
  thingsOf(drawnOf(c)).filter((t) => t.id !== own);

/**
 * Seats the label of each labelled wall and draws its line: a wall across, above its line at the first place along
 * it that is clear; a wall up and down, at the first height down it that is clear, its line below. Where no place is
 * clear, the label sits at the first, and the write is refused (specs/decisions, "A label moves no node and no edge").
 * Each line then breaks where it would cross text.
 */
export function labelWalls(c: Edged): void {
  for (const out of c.sceneWalls) {
    const text = c.labels.get(out.id)?.text;
    if (text === undefined) continue;
    if (out.run === "across") {
      const mid = out.rect.y + WALL.space / 2;
      out.line = { a: { x: out.rect.x, y: mid }, b: { x: out.rect.x + out.rect.w, y: mid } };
      if (c.withText) labelAcross(c, out, text);
      continue;
    }
    const b = c.besideWalls.find((x) => x.wall.id === out.id);
    if (b !== undefined) labelBeside(c, out, b);
  }
  breakLines(c);
}

/** A thing's stretch across, by what it is, at the height from top to bottom: where a label there may not lie. */
function takenAt(t: Thing, top: number, bottom: number): [number, number][] {
  const { x, y, w, h } = t.rect;
  if (y >= bottom || y + h <= top) return [];
  if (t.what === "line") {
    return (t.runs ?? []).flatMap((s) => {
      const lo = Math.min(s.a.y, s.b.y);
      const hi = Math.max(s.a.y, s.b.y);
      if (lo >= bottom || hi <= top) return [];
      return [[Math.min(s.a.x, s.b.x), Math.max(s.a.x, s.b.x)] as [number, number]];
    });
  }
  // A frame's sides cut the height where they run through it; its top or bottom side, the whole of it.
  if (t.what === "frame" && y <= top && y + h >= bottom)
    return [
      [x, x],
      [x + w, x + w],
    ];
  return [[x, x + w]];
}

/**
 * Seats the label of a wall across above its line, at the first place along it that keeps its clearance from what is
 * drawn there. Along the wall, and nowhere else: where no place is clear, the label sits at the start, and the write is
 * refused (specs/decisions, "A label moves no node and no edge").
 */
function labelAcross(c: Edged, out: SceneWall, label: string): void {
  const { m, T } = c;
  const [x0, x1] = [out.rect.x, out.rect.x + out.rect.w];
  const mid = out.rect.y + WALL.space / 2;
  const lh = lineBox("layer-label", m, T);
  const w = m.measure(label, T["layer-label"]).width;
  const top = mid - WALL.labelGap - lh;
  const taken = roomFor(c, out.id)
    .flatMap((t) => takenAt(t, top, mid))
    .sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const placed = firstFree(taken, w, x0 + WALL.reach, x1 - WALL.reach);
  if (placed === undefined) out.blocked = true;
  out.label = placeLine("layer-label", label, { x: placed ?? x0 + WALL.reach, top }, m, T);
}

/** The first place from x on where a label w wide stays clear of every taken stretch, or undefined past the end. */
function firstFree(
  taken: [number, number][],
  w: number,
  from: number,
  end: number,
): number | undefined {
  let x = from;
  for (const [lo, hi] of taken) {
    if (hi < x - WALL.labelClear) continue;
    if (lo > x + w + WALL.labelClear) break;
    x = Math.max(x, hi + WALL.labelClear);
  }
  return x + w <= end ? x : undefined;
}

/**
 * Seats the label of a wall up and down and draws its line below the label. Down the wall from its top, and nowhere
 * else: where no place is clear, the label sits at the top, and the write is refused (specs/decisions, "A label moves
 * no node and no edge").
 */
function labelBeside(c: Edged, out: SceneWall, b: BesideWall): void {
  const { m, T, withText } = c;
  const y0 = out.rect.y;
  const y1 = out.rect.y + out.rect.h;
  const mid = out.rect.x + out.rect.w / 2;
  const lines = c.wallLines.get(b.wall.id) ?? [];
  const h = lines.length * lineHeight("layer-label", m, T);
  const w = Math.max(0, ...lines.map((l) => l.width));
  const room = roomFor(c, out.id);
  // A place is clear when nothing drawn comes within the label's clearance.
  const k = WALL.labelClear;
  const clear = (top: number) =>
    clearOf({ x: mid - w / 2 - k, y: top - k, w: w + 2 * k, h: h + 2 * k }, room);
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

/** A dashed line breaks where it would cross text: every text drawn, another wall's label among them. */
function breakLines(c: Edged): void {
  for (const wl of c.sceneWalls) {
    if (wl.line === undefined) continue;
    const texts = roomFor(c, wl.id)
      .filter((t) => t.what === "text")
      .map((t) => t.rect);
    const gaps = lineGaps(wl.line, texts);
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
