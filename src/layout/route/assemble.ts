import type { Point, Rect } from "../../scene.ts";
import { ROUTE } from "../../theme/geometry.ts";
import type { PNode } from "../place.ts";
import { sidePitch } from "../side.ts";
import type { Plan, Routing } from "./types.ts";

// Pass 3: assembly ----------------------------------------------------------

/** Everything vertical, decided after the layers are known. Absolute px. */
export interface Vertical {
  /** Absolute x of the centre line. */
  centre: number;
  top(n: PNode): number;
  /** The middle of a layer's layer, for edges between neighbours. */
  layerMid(layer: number): number;
  trackY(gutter: number, row: number): number;
}

export interface AssembledLabel extends Rect {
  /** Edges the label takes; more than one wraps it at maxWidth. */
  lines: number;
  maxWidth: number;
}

export interface AssembledEdge {
  points: Point[];
  label: AssembledLabel | undefined;
}

export function assemble(r: Routing, geo: Vertical): Map<string, AssembledEdge> {
  const out = new Map<string, AssembledEdge>();
  const X = (x: number) => geo.centre + x;
  // Side entries into one side (chooseSideEntries): the edges from above enter its upper
  // part, the nearer the higher, and the edges from below its lower part, the nearer the
  // lower, so that none crosses another's way in.
  const entryAt = new Map<Plan, number>();
  const bySide = new Map<string, Plan[]>();
  for (const pl of r.plans) {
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
      entryAt.set(pl, Math.round(((i - (order.length - 1) / 2) * pitch) / 4) * 4);
    });
  }
  for (const pl of r.plans) {
    const { u, v } = pl;
    if (pl.kind === "neighbour") {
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
      const sl = pl.sideLabel;
      const mode = pl.side?.label;
      const label =
        sl === undefined || mode === undefined
          ? undefined
          : {
              x: X(sl.x0),
              y:
                mode === "above"
                  ? ys - ROUTE.labelGap - sl.h
                  : mode === "below"
                    ? ys + ROUTE.labelGap
                    : ys - sl.h / 2,
              w: sl.w,
              h: sl.h,
              lines: 1,
              maxWidth: Number.POSITIVE_INFINITY,
            };
      out.set(pl.edge.id, { points: simplify(pts), label });
      continue;
    }
    const pts: Point[] = [];
    let cur = pl.srcPort;
    if (pl.turn !== undefined) {
      // A side exit: out of the side at the layer's middle, then along the layer to the turn.
      const my = geo.layerMid(u.layer) + pl.srcPort;
      pts.push({ x: X(pl.srcSide === "left" ? u.x : u.x + u.w), y: my }, { x: X(pl.turn), y: my });
      cur = pl.turn;
    } else {
      const sy = pl.srcSide === "bottom" ? geo.top(u) + u.h : geo.top(u);
      pts.push({ x: X(pl.srcPort), y: sy });
    }
    let label: AssembledLabel | undefined;
    const last = pl.gutters.length - 1;
    pl.gutters.forEach((g, j) => {
      const visit = pl.visits[j];
      const next = j === last ? (pl.turnIn ?? pl.dstPort) : (pl.gapX[j] ?? cur);
      if (visit === undefined || visit.row < 0) {
        cur = next;
        return;
      }
      const y = geo.trackY(g, visit.row);
      pts.push({ x: X(cur), y }, { x: X(next), y });
      cur = next;
      const lab = visit.label;
      if (lab !== undefined && pl.labelAt === j) {
        const gap = lab.through === undefined ? ROUTE.labelGap : ROUTE.throughGap;
        const ly =
          lab.mode === "above" ? y - gap - lab.h : lab.mode === "below" ? y + gap : y - lab.h / 2;
        label = {
          x: X(lab.x0),
          y: ly,
          w: lab.w,
          h: lab.h,
          lines: lab.lines,
          maxWidth: lab.maxWidth,
        };
      }
    });
    if (pl.turnIn !== undefined) {
      // A side entry: on beside the target to the layer's middle, then into its side.
      const my = geo.layerMid(v.layer) + pl.dstPort + (entryAt.get(pl) ?? 0);
      pts.push(
        { x: X(pl.turnIn), y: my },
        { x: X(pl.dstSide === "left" ? v.x : v.x + v.w), y: my },
      );
    } else {
      const ty = pl.dstSide === "bottom" ? geo.top(v) + v.h : geo.top(v);
      pts.push({ x: X(pl.dstPort), y: ty });
    }
    out.set(pl.edge.id, { points: simplify(pts), label });
  }
  return out;
}

export function round2(n: number): number {
  const r = Math.round(n * 100) / 100;
  return r === 0 ? 0 : r;
}

/** Rounds to 2 decimals, drops repeated points and the middle points of straight runs. */
export function simplify(points: Point[]): Point[] {
  const pts: Point[] = [];
  for (const p of points) {
    const q = { x: round2(p.x), y: round2(p.y) };
    const last = pts[pts.length - 1];
    if (last !== undefined && last.x === q.x && last.y === q.y) continue;
    pts.push(q);
  }
  const out: Point[] = [];
  for (const p of pts) {
    const a = out[out.length - 2];
    const b = out[out.length - 1];
    if (a !== undefined && b !== undefined) {
      const straight = (a.x === b.x && b.x === p.x) || (a.y === b.y && b.y === p.y);
      if (straight) {
        out[out.length - 1] = p;
        continue;
      }
    }
    out.push(p);
  }
  return out;
}
