import { trunkKey } from "./tracks.ts";
import { EPS, type Plan, type Stub, type Visit, type VisitLabel } from "./types.ts";

// Pass 2c: gutters ----------------------------------------------------------

/** Where a path enters gutter j of its path, and where it leaves it. */
export function stubsOf(pl: Plan, j: number): [Stub, Stub] {
  const last = pl.gutters.length - 1;
  const entry: Stub =
    j === 0
      ? pl.turn !== undefined
        ? { x: pl.turn, top: pl.kind === "down" }
        : { x: pl.srcPort, top: pl.srcSide === "bottom" }
      : { x: pl.gapX[j - 1] ?? 0, top: pl.kind === "down" };
  const exit: Stub =
    j === last
      ? pl.turnIn !== undefined
        ? { x: pl.turnIn, top: pl.kind === "up" }
        : { x: pl.dstPort, top: pl.dstSide === "bottom" }
      : { x: pl.gapX[j] ?? 0, top: pl.kind === "up" };
  return [entry, exit];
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

export function buildVisits(
  plans: Plan[],
  gutters: Visit[][],
  moved: Map<string, Set<number>>,
): void {
  const shared = new Map<string, Visit>();
  for (const pl of plans) {
    if (pl.kind === "neighbour") continue;
    const last = pl.gutters.length - 1;
    if (pl.label !== undefined) {
      // The longest run carries the label, unless its gutter could not hold it.
      const longest = (skip: Set<number> | undefined) => {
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
      };
      const best = longest(moved.get(pl.edge.id));
      pl.labelAt = best >= 0 ? best : longest(undefined);
    }
    pl.visits = [];
    pl.gutters.forEach((g, j) => {
      const [entry, exit] = stubsOf(pl, j);
      const list = gutters[g];
      if (list === undefined) return;
      const trunk = trunkKey(pl, j);
      if (trunk !== undefined) {
        let visit = shared.get(trunk);
        if (visit === undefined) {
          visit = {
            id: `bundle ${trunk}`,
            gutter: g,
            members: [],
            stubs: [entry],
            lo: entry.x,
            hi: entry.x,
            label: undefined,
            row: -1,
            bundle: pl.bundle?.id,
          };
          shared.set(trunk, visit);
          list.push(visit);
        }
        visit.members.push({ plan: pl, j });
        if (!visit.stubs.some((s) => s.x === exit.x && s.top === exit.top)) visit.stubs.push(exit);
        visit.lo = Math.min(visit.lo, exit.x);
        visit.hi = Math.max(visit.hi, exit.x);
        pl.visits[j] = visit;
        return;
      }
      const label: VisitLabel | undefined =
        pl.label !== undefined && pl.labelAt === j
          ? {
              edgeId: pl.edge.id,
              mode: "above",
              x0: 0,
              w: pl.label.w,
              h: pl.label.h,
              lines: 1,
              maxWidth: Number.POSITIVE_INFINITY,
              narrower: pl.label.narrower,
              ...(pl.label.beside === true ? { beside: true } : {}),
              ...(pl.label.badge === undefined ? {} : { badge: headsAt(pl, j, pl.label.badge) }),
            }
          : undefined;
      const visit: Visit = {
        id: pl.edge.id,
        gutter: g,
        members: [{ plan: pl, j }],
        stubs: [entry, exit],
        lo: Math.min(entry.x, exit.x),
        hi: Math.max(entry.x, exit.x),
        label,
        row: -1,
      };
      // The edges of a fan-in meet at its port, each on its own layer.
      if (pl.fanIn !== undefined && j === last) visit.bundle = pl.fanIn.id;
      list.push(visit);
      pl.visits[j] = visit;
    });
  }
}
