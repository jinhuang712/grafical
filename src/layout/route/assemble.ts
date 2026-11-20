import type { Point, Rect } from "../../core/geometry.ts";
import { ROUTE } from "../../style/geometry.ts";
import type { PNode } from "../place/across.ts";
import { sidePitch } from "../place/sideways.ts";
import type { Plan, Routing } from "./types.ts";
import { snap } from "./util.ts";

// Pass 3: assembly ----------------------------------------------------------

/** Everything vertical, decided after the layers are known. Absolute px. */
export interface Vertical {
  /** Absolute x of the centre line. */
  centre: number;
  top(n: PNode): number;
  /** The middle of a layer, for edges between neighbours. */
  layerMid(layer: number): number;
  trackY(gutter: number, row: number): number;
}

export interface AssembledLabel extends Rect {
  /** Lines the label takes; more than one wraps it at maxWidth. */
  lines: number;
  maxWidth: number;
}

export interface AssembledEdge {
  points: Point[];
  label: AssembledLabel | undefined;
}
/** Points are rounded to this many parts of a px, hundredths, so that a route prints the same numbers every time. */
const PARTS_PER_PX = 100;

/**
 * The height of each side entry into a side that takes several, from its layer's middle:
 * the edges from above enter its upper part, the nearer the higher, and the edges from
 * below its lower part, the nearer the lower, so that none crosses another's way in.
 */
function entryHeights(plans: Plan[]): Map<Plan, number> {
  const entryAt = new Map<Plan, number>();
  const bySide = new Map<string, Plan[]>();
  for (const pl of plans) {
    if (pl.turnIn === undefined) continue;
    const k = `${pl.v.id}:${pl.dstSide}`;
    bySide.set(k, [...(bySide.get(k) ?? []), pl]);
  }
  for (const list of bySide.values()) {
    const v = (list[0] as Plan).v;
    if (list.length < 2) continue;
    const edge = list[0]?.dstSide === "left" ? v.x : v.x + v.w;
    const dist = (pl: Plan) => Math.abs((pl.turnIn ?? 0) - edge);
    const order = [
      ...list.filter((pl) => pl.kind === "down").sort((a, b) => dist(a) - dist(b)),
      ...list.filter((pl) => pl.kind !== "down").sort((a, b) => dist(b) - dist(a)),
    ];
    const pitch = sidePitch(order.length, v.h) ?? ROUTE.portPitch / 2;
    order.forEach((pl, i) => {
      entryAt.set(pl, snap((i - (order.length - 1) / 2) * pitch));
    });
  }
  return entryAt;
}

/** The top of a label of height h set above, below or on a run at y, `gap` from it. */
function labelTop(mode: string, at: { y: number; gap: number; h: number }): number {
  if (mode === "above") return at.y - at.gap - at.h;
  if (mode === "below") return at.y + at.gap;
  return at.y - at.h / 2;
}

/** The route of an edge straight across to a neighbour, with a step in its middle when its ends sit at two heights. */
function neighbourEdge(pl: Plan, geo: Vertical): AssembledEdge {
  const { u, v } = pl;
  const X = (x: number) => geo.centre + x;
  const right = pl.srcSide === "right";
  const ys = geo.layerMid(u.layer) + pl.srcPort;
  const yt = geo.layerMid(v.layer) + pl.dstPort;
  const pts = [
    { x: X(right ? u.x + u.w : u.x), y: ys },
    { x: X(right ? v.x : v.x + v.w), y: yt },
  ];
  if (ys !== yt) {
    const mx = (pts[0]?.x ?? 0) / 2 + (pts[1]?.x ?? 0) / 2;
    pts.splice(1, 0, { x: mx, y: ys }, { x: mx, y: yt });
  }
  return { points: simplify(pts), label: sideLabelAt(pl, ys, geo) };
}

/** The label of an edge to a neighbour, beside its run at y in its layer. */
function sideLabelAt(pl: Plan, y: number, geo: Vertical): AssembledLabel | undefined {
  const sl = pl.sideLabel;
  const mode = pl.side?.label;
  if (sl === undefined || mode === undefined) return undefined;
  return {
    x: geo.centre + sl.x0,
    y: labelTop(mode, { y, gap: ROUTE.labelGap, h: sl.h }),
    w: sl.w,
    h: sl.h,
    lines: 1,
    maxWidth: Number.POSITIVE_INFINITY,
  };
}

/** Where an edge starts: out of its source's side at the layer's middle and along to its turn, or out of a top or bottom port. */
function startOf(pl: Plan, geo: Vertical): Point[] {
  const { u } = pl;
  const X = (x: number) => geo.centre + x;
  if (pl.turn !== undefined) {
    const my = geo.layerMid(u.layer) + pl.srcPort;
    return [
      { x: X(pl.srcSide === "left" ? u.x : u.x + u.w), y: my },
      { x: X(pl.turn), y: my },
    ];
  }
  const sy = pl.srcSide === "bottom" ? geo.top(u) + u.h : geo.top(u);
  return [{ x: X(pl.srcPort), y: sy }];
}

/** Where an edge ends: on beside its target to the layer's middle and into its side, or into a top or bottom port. */
function endOf(pl: Plan, geo: Vertical, entryAt: Map<Plan, number>): Point[] {
  const { v } = pl;
  const X = (x: number) => geo.centre + x;
  if (pl.turnIn !== undefined) {
    const my = geo.layerMid(v.layer) + pl.dstPort + (entryAt.get(pl) ?? 0);
    return [
      { x: X(pl.turnIn), y: my },
      { x: X(pl.dstSide === "left" ? v.x : v.x + v.w), y: my },
    ];
  }
  const ty = pl.dstSide === "bottom" ? geo.top(v) + v.h : geo.top(v);
  return [{ x: X(pl.dstPort), y: ty }];
}

/** The label pl carries on its run at y in its gutter j, if that is the gutter it carries it in. */
function runLabel(pl: Plan, j: number, y: number, geo: Vertical): AssembledLabel | undefined {
  const lab = pl.visits[j]?.label;
  if (lab === undefined || pl.labelAt !== j) return undefined;
  const gap = lab.through === undefined ? ROUTE.labelGap : ROUTE.throughGap;
  return {
    x: geo.centre + lab.x0,
    y: labelTop(lab.mode, { y, gap, h: lab.h }),
    w: lab.w,
    h: lab.h,
    lines: lab.lines,
    maxWidth: lab.maxWidth,
  };
}

/** The runs of an edge through its gutters, each at its row, and the label one of them carries. */
function gutterRuns(pl: Plan, geo: Vertical): { pts: Point[]; label: AssembledLabel | undefined } {
  const X = (x: number) => geo.centre + x;
  const pts: Point[] = [];
  let label: AssembledLabel | undefined;
  let cur = pl.turn ?? pl.srcPort;
  const last = pl.gutters.length - 1;
  pl.gutters.forEach((g, j) => {
    const visit = pl.visits[j];
    const next = j === last ? (pl.turnIn ?? pl.dstPort) : (pl.gapX[j] ?? cur);
    if (visit !== undefined && visit.row >= 0) {
      const y = geo.trackY(g, visit.row);
      pts.push({ x: X(cur), y }, { x: X(next), y });
      label = runLabel(pl, j, y, geo) ?? label;
    }
    cur = next;
  });
  return { pts, label };
}

/** The points of every route and the place of every label, in absolute px, once the layers have their heights. */
export function assemble(r: Routing, geo: Vertical): Map<string, AssembledEdge> {
  const out = new Map<string, AssembledEdge>();
  const entryAt = entryHeights(r.plans);
  for (const pl of r.plans) {
    if (pl.kind === "neighbour") {
      out.set(pl.edge.id, neighbourEdge(pl, geo));
      continue;
    }
    const runs = gutterRuns(pl, geo);
    const pts = [...startOf(pl, geo), ...runs.pts, ...endOf(pl, geo, entryAt)];
    out.set(pl.edge.id, { points: simplify(pts), label: runs.label });
  }
  return out;
}

/** n rounded to hundredths, with no negative zero. */
export function round2(n: number): number {
  const r = Math.round(n * PARTS_PER_PX) / PARTS_PER_PX;
  return r === 0 ? 0 : r;
}

/** The points rounded to hundredths, without a point that repeats the one before it. */
function rounded(points: Point[]): Point[] {
  const pts: Point[] = [];
  for (const p of points) {
    const q = { x: round2(p.x), y: round2(p.y) };
    const last = pts[pts.length - 1];
    if (last !== undefined && last.x === q.x && last.y === q.y) continue;
    pts.push(q);
  }
  return pts;
}

/** Do a, b and p lie on one horizontal or vertical line? */
function inLine(a: Point, b: Point, p: Point): boolean {
  return (a.x === b.x && b.x === p.x) || (a.y === b.y && b.y === p.y);
}

/** Rounds to 2 decimals, drops repeated points and the middle points of straight runs. */
export function simplify(points: Point[]): Point[] {
  const out: Point[] = [];
  for (const p of rounded(points)) {
    const a = out[out.length - 2];
    const b = out[out.length - 1];
    if (a !== undefined && b !== undefined && inLine(a, b, p)) out[out.length - 1] = p;
    else out.push(p);
  }
  return out;
}
