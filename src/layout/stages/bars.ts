// The bars (DECISIONS.md, "A layer with no node as one bar"): a layer with no node that an edge ends at is one bar, and
// the router, which knows only nodes, meets it through narrow stand-ins shared by the edges whose other ends lie close.

import { cmpIds } from "../base/ids.ts";
import { BAR } from "../base/sizes.ts";
import { centreX, type PLayer, type PNode } from "../place/across.ts";
import type { sides } from "./measure.ts";

type Sided = ReturnType<typeof sides>;
/** Where an edge meets a bar: the edge, which of its ends, and the x of its other end. */
type Meet = { edge: string; side: "from" | "to"; x: number };

/** The bars: layers with no node that an edge ends at. */
export function bars(c: Sided) {
  const { ends, layers, nodes, refined } = c;
  // Bars (DECISIONS.md, "A layer with no node as one bar"): a layer with no node that an edge ends at, or that has a look,
  // is one bar high, and each edge meets it straight past its other end. The router knows only nodes, so a
  // narrow stand-in sits in the bar there, shared by edges whose other ends lie close.
  const barStands = new Map<number, PNode[]>();
  const standOf = new Map<string, { from?: string; to?: string }>();
  for (const l of layers) {
    if (!ends.bars.has(l.id)) continue;
    l.layerH = BAR.h;
    barStands.set(l.index, standsOf(l, nearRuns(meetsOf(c, l)), standOf));
  }
  const routeEdges = refined.map((e) => {
    const s = standOf.get(e.id);
    return s === undefined ? e : { ...e, from: s.from ?? e.from, to: s.to ?? e.to };
  });
  const routeLayers = layers.map((l) => {
    const stands = barStands.get(l.index);
    return stands === undefined ? l : { ...l, nodes: stands };
  });
  const routeNodes = new Map(nodes);
  for (const stands of barStands.values()) for (const n of stands) routeNodes.set(n.id, n);

  return { ...c, standOf, routeEdges, routeLayers, routeNodes };
}

/** Where the edges meet bar l, from left to right: at the x of each edge's other end. */
function meetsOf(c: Sided, l: PLayer): Meet[] {
  const meets: Meet[] = [];
  for (const e of c.refined) {
    for (const side of ["from", "to"] as const) {
      const other = c.nodes.get(side === "from" ? e.to : e.from);
      if (e[side] === l.id && other !== undefined)
        meets.push({ edge: e.id, side, x: centreX(other) });
    }
  }
  return meets.sort((a, b) => a.x - b.x || cmpIds(a.edge, b.edge));
}

/** The meets in runs that lie too close for a stand-in each, so that they share one. */
function nearRuns(meets: Meet[]): Meet[][] {
  const runs: Meet[][] = [];
  for (const mt of meets) {
    const last = runs[runs.length - 1];
    const lastX = last?.[last.length - 1]?.x;
    if (last !== undefined && lastX !== undefined && mt.x - lastX < BAR.standW + BAR.standGap)
      last.push(mt);
    else runs.push([mt]);
  }
  return runs;
}

/** A stand-in node in bar l for each run of meets, noting in standOf which stand-in each edge's end meets. */
function standsOf(
  l: PLayer,
  runs: Meet[][],
  standOf: Map<string, { from?: string; to?: string }>,
): PNode[] {
  return runs.map((run, k): PNode => {
    const id = `${l.id}\u0000${k}`;
    for (const mt of run) standOf.set(mt.edge, { ...standOf.get(mt.edge), [mt.side]: id });
    const x0 = (run[0]?.x ?? 0) - BAR.standW / 2;
    const x1 = (run[run.length - 1]?.x ?? 0) + BAR.standW / 2;
    const is = { kind: "bar-end", id, bar: l.id } as const;
    return { id, is, layer: l.index, order: k, col: -1, x: x0, w: x1 - x0, h: BAR.h };
  });
}
