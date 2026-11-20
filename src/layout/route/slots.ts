import type { PNode } from "../place/across.ts";
import { inSpans } from "./spans.ts";
import { type Bundle, type Plan, type Side, STRAIGHT } from "./types.ts";
import { cmp } from "./util.ts";

/** One end of an edge on a node's top or bottom side, and where it would like its port. */
export interface End {
  plan: Plan;
  src: boolean;
  node: PNode;
  side: Side;
  /** Where the port would like to be: toward the edge's next waypoint. */
  desired: number;
  /** Where the edge's run in this gutter ends: at the other port, a gap track or a turn. */
  far: number;
  /** The run ends on the boundary this port is on: a u-turn or a self-loop. */
  back: boolean;
  /** How much moving this port would cost: a port that keeps an edge straight weighs more. */
  weight: number;
  key: string;
}

/** An edge on a gutter boundary that a port on the far boundary keeps clear of. */
export interface Mark {
  x: number;
  plan: Plan;
}

/** The ends of one fan-out or fan-in on a side, which share one port. */
interface Shared {
  bundle: Bundle;
  ends: End[];
  src: boolean;
}

/** The slots of one node side, in order, and the fan-outs and fan-ins among them by bundle ID. */
export interface Slots {
  slots: End[];
  shared: Map<string, Shared>;
}

/** The key of a shared port's slot: it sorts after every edge ID. */
const SHARED = "\u0001";

/**
 * Where an end's run ends, as a place on a walk round the edge of its gutter that
 * starts at the node's left corner: out along the node's own boundary to the left,
 * across the far boundary from left to right, and back along the node's boundary
 * from the right. Ports in this order, left to right, give runs that need not
 * cross (specs/decisions, "Edges meet any side"). `centre` is the node's centre.
 */
function around(e: End, centre: number): [number, number] {
  const n = e.node;
  if (!e.back) return [1, e.far];
  if (e.far < n.x) return [0, -e.far];
  if (e.far > n.x + n.w) return [2, -e.far];
  // A self-loop's two ends sit side by side.
  return [1, centre];
}

/** In the order of where each run ends, so that runs from one side need not cross. */
function byWalk(centre: number) {
  return (a: End, b: End): number => {
    const [ga, ka] = around(a, centre);
    const [gb, kb] = around(b, centre);
    return ga - gb || ka - kb || cmp(a.key, b.key) || Number(b.src) - Number(a.src);
  };
}

/** The middle value of sorted numbers: the mean of the two middle ones when there is an even count. */
function median(xs: number[]): number {
  const n = xs.length;
  if (n === 0) return 0;
  const a = xs[Math.floor((n - 1) / 2)] ?? 0;
  const b = xs[Math.floor(n / 2)] ?? 0;
  return (a + b) / 2;
}

/**
 * The slot of a fan-out or a fan-in, placed like a single end. A member that can run
 * straight keeps its edge straight: the trunk is that edge, and the others branch off
 * it. Otherwise the port sits at the members' median.
 */
function sharedSlot(id: string, entry: Shared, centre: number): End {
  const straight = entry.ends
    .filter((e) => e.weight > 1)
    .sort((a, b) => Math.abs(a.desired - centre) - Math.abs(b.desired - centre))[0];
  return {
    ...(straight ?? (entry.ends[0] as End)),
    desired: straight?.desired ?? median(entry.ends.map((e) => e.desired).sort((a, b) => a - b)),
    far: median(entry.ends.map((e) => e.far).sort((a, b) => a - b)),
    back: entry.ends.every((e) => e.back),
    weight: straight === undefined ? 1 : STRAIGHT,
    key: `${SHARED}${id}`,
  };
}

/**
 * The slots of one node side whose centre is `centre`, in the order of their runs: one per
 * end, and one per fan-out or fan-in, which leaves or arrives through one port.
 */
export function slotsOf(ends: End[], centre: number): Slots {
  const slots: End[] = [];
  const shared = new Map<string, Shared>();
  for (const end of ends) {
    const bundle = end.src ? end.plan.bundle : end.plan.fanIn;
    if (bundle === undefined) {
      slots.push({ ...end, key: end.plan.edge.id });
      continue;
    }
    const entry = shared.get(bundle.id);
    if (entry === undefined) shared.set(bundle.id, { bundle, ends: [end], src: end.src });
    else entry.ends.push(end);
  }
  for (const id of [...shared.keys()].sort(cmp)) {
    const entry = shared.get(id);
    if (entry?.ends[0] !== undefined) slots.push(sharedSlot(id, entry, centre));
  }
  slots.sort(byWalk(centre));
  return { slots, shared };
}

/** Both edges leave by one fan-out or arrive by one fan-in. */
function sameBundle(a: Plan, b: Plan): boolean {
  return (
    (a.bundle !== undefined && b.bundle?.id === a.bundle.id) ||
    (a.fanIn !== undefined && b.fanIn?.id === a.fanIn.id)
  );
}

/** Where slot i may sit: off the spans, and `radius` from every other edge on the far boundary. */
export function allowedBy(slots: End[], facing: Mark[], spans: [number, number][]) {
  return (i: number, x: number, radius: number) => {
    const s = slots[i];
    if (s === undefined) return true;
    if (inSpans(x, spans)) return false;
    return facing.every(
      (f) => Math.abs(f.x - x) >= radius || f.plan === s.plan || sameBundle(s.plan, f.plan),
    );
  };
}

/** Writes x to the port of plan at the end its slot stands for. */
export type Seat = (plan: Plan, end: { src: boolean }, x: number) => void;

/** Seats each slot at its x, or at `fallback`: a shared slot's x goes to every member of its bundle. */
export function seatSlots(side: Slots, xs: number[], fallback: number, seat: Seat): void {
  side.slots.forEach((s, i) => {
    const x = xs[i] ?? fallback;
    if (!s.key.startsWith(SHARED)) {
      seat(s.plan, s, x);
      return;
    }
    const entry = side.shared.get(s.key.slice(SHARED.length));
    if (entry === undefined) return;
    entry.bundle.port = x;
    for (const pl of entry.bundle.members) seat(pl, entry, x);
  });
}
