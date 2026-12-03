// Walls (specs/decisions, "Walls as space"): each the space it keeps between its sides, as long as the nodes of its
// sides, drawn before the edges' labels so that no text enters it; then, once the edges are drawn, a labelled one's
// label at the first place along it that is clear, and its dashed line, which breaks around text.

import type { Point, Rect } from "../../core/geometry.ts";
import { firstClear } from "../base/along.ts";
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
 * clear, the label sits at the first, and the write is refused (specs/decisions, "A text the engine seats moves no node and no edge").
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

/**
 * Seats the label of a wall across above its line, at the first place along it that keeps its clearance from what is
 * drawn there. Along the wall, and nowhere else: where no place is clear, the label sits at the start, and the write is
 * refused (specs/decisions, "A text the engine seats moves no node and no edge").
 */
function labelAcross(c: Edged, out: SceneWall, label: string): void {
  const { m, T } = c;
  const [x0, x1] = [out.rect.x, out.rect.x + out.rect.w];
  const mid = out.rect.y + WALL.space / 2;
  const lh = lineBox("layer-label", m, T);
  const w = m.measure(label, T["layer-label"]).width;
  const top = mid - WALL.labelGap - lh;
  const room = roomFor(c, out.id);
  // A place is clear when nothing drawn between the label's top and the line comes within its clearance across.
  const k = WALL.labelClear;
  const clear = (x: number) => clearOf({ x: x - k, y: top, w: w + 2 * k, h: mid - top }, room);
  const placed = firstClear({ lo: x0 + WALL.reach, hi: x1 - WALL.reach - w }, "up", clear);
  if (placed === undefined) out.blocked = true;
  out.label = placeLine("layer-label", label, { x: placed ?? x0 + WALL.reach, top }, m, T);
}

/**
 * Seats the label of a wall up and down and draws its line below the label. Down the wall from its top, and nowhere
 * else: where no place is clear, the label sits at the top, and the write is refused (specs/decisions, "A text the
 * engine seats moves no node and no edge").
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
  const placed = firstClear({ lo: y0, hi: y1 - h }, "up", clear);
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
