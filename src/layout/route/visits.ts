import { trunkKey } from "./tracks.ts";
import { EPS, type Plan, type Stub, type Visit, type VisitLabel } from "./types.ts";

// Pass 2c: gutters ----------------------------------------------------------

/** Where a path enters gutter j of its path: from its source's port or side turn, or from the gap before. */
function entryOf(pl: Plan, j: number): Stub {
  if (j > 0) return { x: pl.gapX[j - 1] ?? 0, top: pl.kind === "down" };
  if (pl.turn !== undefined) return { x: pl.turn, top: pl.kind === "down" };
  return { x: pl.srcPort, top: pl.srcSide === "bottom" };
}

/** Where a path leaves gutter j of its path: into the gap after, or into its target's port or side turn. */
function exitOf(pl: Plan, j: number): Stub {
  if (j < pl.gutters.length - 1) return { x: pl.gapX[j] ?? 0, top: pl.kind === "up" };
  if (pl.turnIn !== undefined) return { x: pl.turnIn, top: pl.kind === "up" };
  return { x: pl.dstPort, top: pl.dstSide === "bottom" };
}

/** Where a path enters gutter j of its path, and where it leaves it. */
export function stubsOf(pl: Plan, j: number): [Stub, Stub] {
  return [entryOf(pl, j), exitOf(pl, j)];
}

/** The arrowheads an edge has in its j-th gutter, at the gutter's top and bottom: where it leaves or meets a node there. */
function headsAt(
  pl: Plan,
  j: number,
  heads: { start: number; end: number },
): { top: number; bottom: number } {
  const [entry, exit] = stubsOf(pl, j);
  const last = pl.gutters.length - 1;
  const atEntry = j === 0 && pl.turn === undefined ? heads.start : 0;
  const atExit = j === last && pl.turnIn === undefined ? heads.end : 0;
  return {
    top: (entry.top ? atEntry : 0) + (exit.top ? atExit : 0),
    bottom: (entry.top ? 0 : atEntry) + (exit.top ? 0 : atExit),
  };
}

/** The gutter of pl's longest run, outside the gutters in `skip`: -1 when every one is skipped. */
function longestRun(pl: Plan, skip: Set<number> | undefined): number {
  let best = -1;
  let bestLen = -1;
  pl.gutters.forEach((_, j) => {
    if (skip?.has(j)) return;
    const [a, b] = stubsOf(pl, j);
    const len = Math.abs(a.x - b.x);
    if (len >= bestLen - EPS) {
      best = j;
      bestLen = len;
    }
  });
  return best;
}

/** The longest run carries the label, unless its gutter could not hold it. */
function placeLabel(pl: Plan, moved: Map<string, Set<number>>): void {
  if (pl.label === undefined) return;
  const best = longestRun(pl, moved.get(pl.edge.id));
  pl.labelAt = best >= 0 ? best : longestRun(pl, undefined);
}

/** The label pl carries in its gutter j, as the gutter seats it; undefined in every other gutter. */
function labelIn(pl: Plan, j: number): VisitLabel | undefined {
  const label = pl.label;
  if (label === undefined || pl.labelAt !== j) return undefined;
  return {
    edgeId: pl.edge.id,
    mode: "above",
    x0: 0,
    w: label.w,
    h: label.h,
    lines: 1,
    maxWidth: Number.POSITIVE_INFINITY,
    narrower: label.narrower,
    ...(label.beside === true ? { beside: true } : {}),
    ...(label.badge === undefined ? {} : { badge: headsAt(pl, j, label.badge) }),
  };
}

/** One run of a path in one of its gutters: its j-th, the gutter g, and where it enters and leaves. */
interface Run {
  pl: Plan;
  j: number;
  g: number;
  stubs: [Stub, Stub];
}

/** The run's own visit of its gutter. The edges of a fan-in meet at its port, each on its own row. */
function ownVisit(run: Run): Visit {
  const { pl, j, g } = run;
  const [entry, exit] = run.stubs;
  const visit: Visit = {
    id: pl.edge.id,
    gutter: g,
    members: [{ plan: pl, j }],
    stubs: [entry, exit],
    lo: Math.min(entry.x, exit.x),
    hi: Math.max(entry.x, exit.x),
    label: labelIn(pl, j),
    row: -1,
  };
  if (pl.fanIn !== undefined && j === pl.gutters.length - 1) visit.bundle = pl.fanIn.id;
  return visit;
}

/** The visit the run shares with the other members of its bundle that came the same way, made by the first of them. */
function trunkVisit(
  shared: Map<string, Visit>,
  trunk: string,
  run: Run,
): { visit: Visit; isNew: boolean } {
  const [entry, exit] = run.stubs;
  let visit = shared.get(trunk);
  const isNew = visit === undefined;
  if (visit === undefined) {
    visit = {
      id: `bundle ${trunk}`,
      gutter: run.g,
      members: [],
      stubs: [entry],
      lo: entry.x,
      hi: entry.x,
      label: undefined,
      row: -1,
      bundle: run.pl.bundle?.id,
    };
    shared.set(trunk, visit);
  }
  visit.members.push({ plan: run.pl, j: run.j });
  if (!visit.stubs.some((s) => s.x === exit.x && s.top === exit.top)) visit.stubs.push(exit);
  visit.lo = Math.min(visit.lo, exit.x);
  visit.hi = Math.max(visit.hi, exit.x);
  return { visit, isNew };
}

/**
 * The visits of every gutter, in `gutters`, and of every path, in its plan: one per run,
 * or one that the members of a bundle share while they come the same way. `moved` holds
 * the gutters each label has already been turned away from.
 */
export function buildVisits(
  plans: Plan[],
  gutters: Visit[][],
  moved: Map<string, Set<number>>,
): void {
  const shared = new Map<string, Visit>();
  for (const pl of plans) {
    if (pl.kind === "neighbour") continue;
    placeLabel(pl, moved);
    pl.visits = [];
    pl.gutters.forEach((g, j) => {
      const run: Run = { pl, j, g, stubs: stubsOf(pl, j) };
      const list = gutters[g];
      if (list === undefined) return;
      const trunk = trunkKey(pl, j);
      if (trunk === undefined) {
        const visit = ownVisit(run);
        list.push(visit);
        pl.visits[j] = visit;
        return;
      }
      const { visit, isNew } = trunkVisit(shared, trunk, run);
      if (isNew) list.push(visit);
      pl.visits[j] = visit;
    });
  }
}
