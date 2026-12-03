import { ROUTE } from "../base/sizes.ts";
import { centreX, type PNode } from "../place/across.ts";
import { assignPorts } from "./assign.ts";
import { margins } from "./choose.ts";
import { inSpans, wallSpans } from "./spans.ts";
import { direct } from "./traits.ts";
import {
  type Box,
  CLEAR,
  EPS,
  type Plan,
  type RouteExtra,
  type Side,
  TRACK_MIN,
  type WallRoom,
} from "./types.ts";
import { PORT_EDGE } from "./util.ts";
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

/** The upper end of an edge between neighbouring layers that bends, and the x its lower port would have it run at. */
interface Straightening {
  g: number;
  upper: PNode;
  x: number;
  was: number;
}

/** An edge between neighbouring layers, through ports of its own and no side turn, that bends. */
function bendsAlone(pl: Plan): boolean {
  if (pl.kind !== "down" && pl.kind !== "up") return false;
  if (pl.between.length > 0 || pl.turn !== undefined || pl.turnIn !== undefined) return false;
  if (pl.bundle !== undefined || pl.fanIn !== undefined) return false;
  return Math.abs(pl.srcPort - pl.dstPort) >= EPS;
}

/** What straightening pl would move: undefined unless it bends between two ports of its own and the upper side has room at the lower port. */
function straighteningOf(pl: Plan): Straightening | undefined {
  if (!bendsAlone(pl)) return undefined;
  const g = pl.gutters[0];
  if (g === undefined) return undefined;
  const down = pl.kind === "down";
  const upper = down ? pl.u : pl.v;
  const x = down ? pl.dstPort : pl.srcPort;
  if (x < upper.x + PORT_EDGE - EPS || x > upper.x + upper.w - PORT_EDGE + EPS) return undefined;
  return { g, upper, x, was: down ? pl.srcPort : pl.dstPort };
}

/** Do a and b lie on either side of 0? */
const apart = (a: number, b: number) => (a < -EPS && b > EPS) || (a > EPS && b < -EPS);

/**
 * A run must cross an edge through its gutter when its two ends lie on either side of
 * the edge: of x on both boundaries once the edge runs straight, of the upper port on
 * the top boundary while it bends. Does other cross it only once it runs straight?
 */
function crossesOnlyStraight(other: Plan, s: Straightening): boolean {
  const { g, x, was } = s;
  return other.gutters.some((h, j) => {
    if (h !== g) return false;
    const [a, b] = stubsOf(other, j);
    const bent = apart(a.x - (a.top ? was : x), b.x - (b.top ? was : x));
    return apart(a.x - x, b.x - x) && !bent;
  });
}

/** The ports of other on the bottom side of n. */
function bottomPorts(other: Plan, n: PNode): number[] {
  return [
    ...(other.u === n && other.srcSide === "bottom" ? [other.srcPort] : []),
    ...(other.v === n && other.dstSide === "bottom" ? [other.dstPort] : []),
  ];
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
    const s = straighteningOf(pl);
    if (s === undefined) continue;
    const blocked = plans.some((other) => {
      if (other === pl || !other.gutters.includes(s.g)) return false;
      if (crossesOnlyStraight(other, s)) return true;
      // The upper node's other bottom ports keep their pitch.
      return bottomPorts(other, s.upper).some((p) => Math.abs(p - s.x) < ROUTE.portMin - EPS);
    });
    if (blocked) continue;
    if (pl.kind === "down") pl.srcPort = s.x;
    else pl.dstPort = s.x;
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

/** Straight from its source through every gap: the x it runs at, or undefined. */
function column(pl: Plan): number | undefined {
  if (pl.kind !== "down" && pl.kind !== "up") return undefined;
  if (pl.turn !== undefined || pl.turnIn !== undefined) return undefined;
  if (pl.bundle !== undefined || pl.fanIn !== undefined) return undefined;
  const x = pl.srcPort;
  return pl.gapX.every((t) => Math.abs(t - x) < EPS) ? x : undefined;
}

/** Does the span from lo to hi cross the x `at`? */
const across = (lo: number, hi: number, at: number) => lo < at - EPS && hi > at + EPS;

/** An edge that would move back to its centre, the edges that move with it, and by how much. */
interface Move {
  pl: Plan;
  movers: Plan[];
  moving: Set<Plan>;
  d: number;
  plans: Plan[];
  forbidTop: Map<number, [number, number][]>;
  boxes: Box[];
  walls: WallRoom[];
}

/**
 * The edges that share pl's corridor from the same side of its source and stand in its
 * way, nearest first, each within the port pitch of the one before: each part from the
 * corridor before their end. pl comes first.
 */
function moversOf(plans: Plan[], pl: Plan, x: number, d: number): Plan[] {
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
  return movers;
}

/** The sides m leaves, and enters if it runs straight to its end. */
function endsOf(mv: Move, m: Plan): [PNode, Side][] {
  const ends: [PNode, Side][] = [[m.u, m.srcSide]];
  if (m === mv.pl) ends.push([m.v, m.dstSide]);
  return ends;
}

/** Can m's ports move to `to`: inside the sides it meets, and off band labels on a top? */
function sidesHold(mv: Move, m: Plan, to: number): boolean {
  return endsOf(mv, m).every(([n, side]) => {
    if (to < n.x + PORT_EDGE - EPS || to > n.x + n.w - PORT_EDGE + EPS) return false;
    return side !== "top" || !inSpans(to, mv.forbidTop.get(n.layer) ?? []);
  });
}

/** Can m's gap tracks move to `to`: with as much room in each gap, up to ROUTE.passClear, and off its labels, foreign margins and the walls it may not cross? */
function gapsHold(mv: Move, m: Plan, to: number): boolean {
  const extra = ROUTE.passClear - ROUTE.gapPad;
  return [...m.gaps.entries()].every(([j, gap]) => {
    const from = m.gapX[j] ?? m.srcPort;
    const room = (t: number) => Math.min(t - gap.lo, gap.hi - t);
    if (room(to) < Math.min(extra, room(from)) - EPS) return false;
    return !inSpans(to, [
      ...gap.forbid,
      ...margins(mv.boxes, m, gap.layer),
      ...wallSpans(mv.walls, m, [gap.layer - 1, gap.layer]),
    ]);
  });
}

/** Does o join the same two nodes as pl, in either direction? */
const sameEnds = (pl: Plan, o: Plan) =>
  (o.u === pl.u && o.v === pl.v) || (o.u === pl.v && o.v === pl.u);

/** Is o a self-loop on a node m meets, in a gutter m runs through? */
function loopBeside(ends: [PNode, Side][], m: Plan, o: Plan): boolean {
  if (o.u !== o.v || !ends.some(([n]) => n === o.u)) return false;
  return o.gutters.some((g) => m.gutters.includes(g));
}

/** Does o have a port within the port pitch of `to` on a side m meets? */
function portNear(ends: [PNode, Side][], o: Plan, to: number): boolean {
  return ends.some(([n, side]) => {
    const ports = [
      ...(o.u === n && o.srcSide === side ? [o.srcPort] : []),
      ...(o.v === n && o.dstSide === side ? [o.dstPort] : []),
    ];
    return ports.some((p) => Math.abs(p - to) < ROUTE.portPitch - EPS);
  });
}

/** Does o have a track in a gap m passes nearer `to` than it was to m, up to the port pitch? */
function trackNear(m: Plan, o: Plan, to: number): boolean {
  return o.gaps.some((gap, j) => {
    if (!m.gaps.includes(gap)) return false;
    const t = o.gapX[j] ?? 0;
    const was = Math.abs(t - m.srcPort);
    return Math.abs(t - to) < Math.max(TRACK_MIN, Math.min(ROUTE.portPitch, was)) - EPS;
  });
}

/**
 * Does o keep m from moving to `to`: o joins the same two nodes, is a self-loop on a side
 * m meets, or has a port or a gap track too close to `to`?
 */
function holdsBack(mv: Move, m: Plan, o: Plan, to: number): boolean {
  const ends = endsOf(mv, m);
  return (
    sameEnds(mv.pl, o) || loopBeside(ends, m, o) || portNear(ends, o, to) || trackNear(m, o, to)
  );
}

/**
 * Do o's runs in m's gutters let m move to `to`: every run that crosses `to` crossed m
 * where it was, no stub of o comes within CLEAR of `to`, and an edge that turns off in
 * its last gutter keeps its run past the same edges?
 */
function runsLet(mv: Move, m: Plan, o: Plan, to: number): boolean {
  return m.gutters.every((g) => {
    const runs = runsIn(o, g);
    if (runs.some(([lo, hi]) => across(lo, hi, to) && !across(lo, hi, m.srcPort))) return false;
    const stubs = o.gutters.flatMap((h, j) => (h === g ? stubsOf(o, j) : []));
    if (stubs.some((s) => Math.abs(s.x - to) < CLEAR - EPS)) return false;
    const turns = m !== mv.pl && g === m.gutters[m.gutters.length - 1];
    return (
      !turns || !stubs.some((s) => across(Math.min(to, m.srcPort), Math.max(to, m.srcPort), s.x))
    );
  });
}

/** Can m move by d with nothing getting worse? */
function canMove(mv: Move, m: Plan): boolean {
  const to = m.srcPort + mv.d;
  if (!sidesHold(mv, m, to) || !gapsHold(mv, m, to)) return false;
  return mv.plans.every(
    (o) => mv.moving.has(o) || (!holdsBack(mv, m, o, to) && runsLet(mv, m, o, to)),
  );
}

/** The move that would take pl back to its nodes' shared centre: undefined when it needs none or may take none. */
function moveOf(
  pl: Plan,
  plans: Plan[],
  keep: Pick<RouteExtra, "forbidTop" | "boxes" | "walls">,
): Move | undefined {
  const x = column(pl);
  const c = centreX(pl.u);
  if (x === undefined || Math.abs(pl.dstPort - x) > EPS) return undefined;
  if (Math.abs(c - centreX(pl.v)) > EPS || Math.abs(c - x) < EPS) return undefined;
  const d = c - x;
  const movers = moversOf(plans, pl, x, d);
  if (movers.slice(1).some((o) => Math.abs(o.dstPort - o.srcPort) < EPS)) return undefined;
  return { pl, movers, moving: new Set(movers), d, plans, ...keep };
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
export function centreEdges(plans: Plan[], extra: RouteExtra): void {
  const { forbidTop, boxes, walls } = extra;
  for (const pl of plans) {
    const mv = moveOf(pl, plans, { forbidTop, boxes, walls });
    if (mv === undefined || !mv.movers.every((m) => canMove(mv, m))) continue;
    for (const m of mv.movers) {
      m.srcPort += mv.d;
      m.gapX = m.gapX.map((t) => t + mv.d);
    }
    pl.dstPort = centreX(pl.u);
  }
}
