import { ROUTE } from "../../theme/geometry.ts";
import { centreX, type PNode } from "../place.ts";
import { assignPorts } from "./assign.ts";
import { margins } from "./choose.ts";
import { inSpans } from "./gaps.ts";
import { direct } from "./traits.ts";
import { type Box, CLEAR, EPS, type Plan, type Side, TRACK_MIN } from "./types.ts";
import { stubsOf } from "./visits.ts";

/**
 * Ports for every side. A side exit whose target port could not sit at its turn
 * leaves from its bottom or top again, and the ports are placed anew, until every
 * side exit meets its port straight.
 */
export function placePorts(plans: Plan[], forbidTop: Map<number, [number, number][]>): void {
  for (;;) {
    assignPorts(plans, forbidTop);
    // Between neighbouring layers, the far end's port must sit at the turn; an edge that
    // skips layers turns at its corridor, which no port moves.
    const off = plans.filter(
      (pl) => pl.turn !== undefined && direct(pl) && Math.abs(pl.dstPort - pl.turn) > EPS,
    );
    const offIn = plans.filter(
      (pl) => pl.turnIn !== undefined && direct(pl) && Math.abs(pl.srcPort - pl.turnIn) > EPS,
    );
    if (off.length === 0 && offIn.length === 0) return;
    for (const pl of off) {
      pl.turn = undefined;
      pl.srcSide = pl.kind === "down" ? "bottom" : "top";
    }
    for (const pl of offIn) {
      pl.turnIn = undefined;
      pl.dstSide = pl.kind === "down" ? "top" : "bottom";
    }
  }
}

/**
 * An edge between neighbouring layers whose lower port was pushed off its upper port, by
 * the ports that must sit before it on the lower node's top side or by a band label
 * there, takes its upper port along when the upper node's side has room: one x then
 * serves both ends, and the edge runs straight (specs/decisions, "Who chose is punished"). Only where every other run of
 * the gutter that goes across that x had to cross the edge where it bent, so that no crossing comes of it.
 */
export function straightenPorts(plans: Plan[]): void {
  for (const pl of plans) {
    if (pl.kind !== "down" && pl.kind !== "up") continue;
    if (pl.between.length > 0 || pl.turn !== undefined || pl.turnIn !== undefined) continue;
    if (pl.bundle !== undefined || pl.fanIn !== undefined) continue;
    if (Math.abs(pl.srcPort - pl.dstPort) < EPS) continue;
    const g = pl.gutters[0];
    if (g === undefined) continue;
    const upper = pl.kind === "down" ? pl.u : pl.v;
    const x = pl.kind === "down" ? pl.dstPort : pl.srcPort;
    const was = pl.kind === "down" ? pl.srcPort : pl.dstPort;
    const inset = ROUTE.portMin / 2 + 2;
    if (x < upper.x + inset - EPS || x > upper.x + upper.w - inset + EPS) continue;
    // A run must cross an edge through its gutter when its two ends lie on either side of
    // the edge: of x on both boundaries once the edge runs straight, of the upper port on
    // the top boundary while it bends.
    const apart = (a: number, b: number) => (a < -EPS && b > EPS) || (a > EPS && b < -EPS);
    const crossesOnlyStraight = (other: Plan) =>
      other.gutters.some((h, j) => {
        if (h !== g) return false;
        const [a, b] = stubsOf(other, j);
        const bent = apart(a.x - (a.top ? was : x), b.x - (b.top ? was : x));
        return apart(a.x - x, b.x - x) && !bent;
      });
    const blocked = plans.some((other) => {
      if (other === pl || !other.gutters.includes(g)) return false;
      if (crossesOnlyStraight(other)) return true;
      // The upper node's other bottom ports keep their pitch.
      const ports = [
        ...(other.u === upper && other.srcSide === "bottom" ? [other.srcPort] : []),
        ...(other.v === upper && other.dstSide === "bottom" ? [other.dstPort] : []),
      ];
      return ports.some((p) => Math.abs(p - x) < ROUTE.portMin - EPS);
    });
    if (blocked) continue;
    if (pl.kind === "down") pl.srcPort = x;
    else pl.dstPort = x;
  }
}

/** The span across of each run of pl in gutter g. */
function runsIn(pl: Plan, g: number): [number, number][] {
  return pl.gutters.flatMap((x, j) => {
    if (x !== g) return [];
    const [a, b] = stubsOf(pl, j);
    return [[Math.min(a.x, b.x), Math.max(a.x, b.x)] as [number, number]];
  });
}

/**
 * An edge that runs straight between two nodes that share a centre, pushed aside by the
 * ports beside it or by the edges it shares a corridor with, moves back to meet them at
 * their centres where nothing bends for it. The edges from the same side of its source
 * that share its corridor and stand in its way move with it, port and tracks alike, each
 * still leaving its source straight and turning off where it did. Every other port on
 * the sides they leave and enter stays the port pitch away and off band labels, every
 * other track of a gap they pass stays as far as it was, up to the port pitch, and as
 * far from the nodes they pass, no edge comes within 8 px of where they run, and every
 * run that crosses where they run crossed them where they were, so that no crossing
 * comes of it. An edge that another joins to the same two nodes stays, as does one with
 * a self-loop on a side it meets: its run and label sit under that side.
 */
export function centreEdges(
  plans: Plan[],
  forbidTop: Map<number, [number, number][]>,
  boxes: Box[],
): void {
  /** Straight from its source through every gap: the x it runs at, or undefined. */
  const column = (pl: Plan): number | undefined => {
    if (pl.kind !== "down" && pl.kind !== "up") return undefined;
    if (pl.turn !== undefined || pl.turnIn !== undefined) return undefined;
    if (pl.bundle !== undefined || pl.fanIn !== undefined) return undefined;
    const x = pl.srcPort;
    return pl.gapX.every((t) => Math.abs(t - x) < EPS) ? x : undefined;
  };
  const inset = ROUTE.portMin / 2 + 2;
  const extra = ROUTE.passClear - ROUTE.gapPad;
  const across = (lo: number, hi: number, at: number) => lo < at - EPS && hi > at + EPS;
  for (const pl of plans) {
    const x = column(pl);
    const c = centreX(pl.u);
    if (x === undefined || Math.abs(pl.dstPort - x) > EPS) continue;
    if (Math.abs(c - centreX(pl.v)) > EPS || Math.abs(c - x) < EPS) continue;
    const d = c - x;
    // The edges that share its corridor from the same side of its source and stand in
    // its way, nearest first: each part from the corridor before their end.
    const movers = [pl];
    const mates = (pl.gaps.length === 0 ? [] : plans)
      .filter(
        (o) =>
          o !== pl &&
          o.u === pl.u &&
          o.srcSide === pl.srcSide &&
          o.gaps.length === pl.gaps.length &&
          o.gaps.every((gap, j) => gap === pl.gaps[j]) &&
          column(o) !== undefined &&
          Math.sign(o.srcPort - x) === Math.sign(d),
      )
      .sort((a, b) => Math.abs(a.srcPort - x) - Math.abs(b.srcPort - x));
    for (const o of mates) {
      const last = movers[movers.length - 1] as Plan;
      if (Math.abs(o.srcPort - last.srcPort) > ROUTE.portPitch + EPS) break;
      movers.push(o);
    }
    if (movers.slice(1).some((o) => Math.abs(o.dstPort - o.srcPort) < EPS)) continue;
    const moving = new Set(movers);
    const ok = movers.every((m) => {
      const to = m.srcPort + d;
      // The sides it leaves, and enters if it runs straight to its end.
      const ends: [PNode, Side][] = [[m.u, m.srcSide]];
      if (m === pl) ends.push([m.v, m.dstSide]);
      for (const [n, side] of ends) {
        if (to < n.x + inset - EPS || to > n.x + n.w - inset + EPS) return false;
        if (side === "top" && inSpans(to, forbidTop.get(n.layer) ?? [])) return false;
      }
      for (const [j, gap] of m.gaps.entries()) {
        const from = m.gapX[j] ?? m.srcPort;
        const room = (t: number) => Math.min(t - gap.lo, gap.hi - t);
        if (room(to) < Math.min(extra, room(from)) - EPS) return false;
        if (inSpans(to, [...gap.forbid, ...margins(boxes, m, gap.layer)])) return false;
      }
      return plans.every((o) => {
        if (moving.has(o)) return true;
        if ((o.u === pl.u && o.v === pl.v) || (o.u === pl.v && o.v === pl.u)) return false;
        if (
          o.u === o.v &&
          ends.some(([n]) => n === o.u) &&
          o.gutters.some((g) => m.gutters.includes(g))
        )
          return false;
        for (const [n, side] of ends) {
          const ports = [
            ...(o.u === n && o.srcSide === side ? [o.srcPort] : []),
            ...(o.v === n && o.dstSide === side ? [o.dstPort] : []),
          ];
          if (ports.some((p) => Math.abs(p - to) < ROUTE.portPitch - EPS)) return false;
        }
        for (const [j, gap] of o.gaps.entries()) {
          if (!m.gaps.includes(gap)) continue;
          const t = o.gapX[j] ?? 0;
          const was = Math.abs(t - m.srcPort);
          if (Math.abs(t - to) < Math.max(TRACK_MIN, Math.min(ROUTE.portPitch, was)) - EPS)
            return false;
        }
        return m.gutters.every((g) => {
          const runs = runsIn(o, g);
          if (runs.some(([lo, hi]) => across(lo, hi, to) && !across(lo, hi, m.srcPort)))
            return false;
          const stubs = o.gutters.flatMap((h, j) => (h === g ? stubsOf(o, j) : []));
          if (stubs.some((s) => Math.abs(s.x - to) < CLEAR - EPS)) return false;
          // An edge that turns off in this gutter keeps its run past the same edges.
          const turns = m !== pl && g === m.gutters[m.gutters.length - 1];
          return (
            !turns ||
            !stubs.some((s) => across(Math.min(to, m.srcPort), Math.max(to, m.srcPort), s.x))
          );
        });
      });
    });
    if (!ok) continue;
    for (const m of movers) {
      m.srcPort += d;
      m.gapX = m.gapX.map((t) => t + d);
    }
    pl.dstPort = c;
  }
}
