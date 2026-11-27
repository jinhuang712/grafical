// Nodes attached to a side of another node (specs/decisions, "Where a thing sits is said by eight relations, each held
// exactly"), put in rows for layout. A node attached left or right lies in its anchor's row. One attached above, below
// or at a corner lies in a row the engine adds directly above or below its anchor's row, which holds only attached
// nodes. Each moves with its root, the node in a layer its anchors lead back to, and lies in its root's lane and
// column. How far across each sits is the layout's, from the sizes (src/layout/place/attach.ts).

import type { Diagram } from "./diagram.ts";
import type { AttachSide, DiagramNode } from "./nodes/node.ts";
import { everyNode, nodesIn, orderIn, orderMembers, type Row, withLayers } from "./places.ts";
import type { Layer } from "./regions/layer.ts";

/** Where each side leads from a node: across -1 left, 0 on its line, 1 right; down -1 up, 0 in its row, 1 down. */
const WAYS: Record<AttachSide, { across: number; down: number }> = {
  "top-left": { across: -1, down: -1 },
  top: { across: 0, down: -1 },
  "top-right": { across: 1, down: -1 },
  left: { across: -1, down: 0 },
  right: { across: 1, down: 0 },
  "bottom-left": { across: -1, down: 1 },
  bottom: { across: 0, down: 1 },
  "bottom-right": { across: 1, down: 1 },
};

/** Where a side leads from a node, across and down. */
export const sideWay = (side: AttachSide): { across: number; down: number } => WAYS[side];

/** Where an attached node lies from its root: the root's id, the rows down from the root's row, and the way across of each attachment from the root out. */
export interface Seat {
  root: string;
  down: number;
  ways: number[];
}

/**
 * Every attached node whose anchors lead back to a node in a layer, with its seat, each after the node it is attached
 * to. A node whose anchors lead round a ring or to no node has none.
 */
export function attachedSeats(d: Diagram): Map<string, Seat> {
  const all = everyNode(d);
  const roots = new Set(
    all.filter((n) => n.layer !== undefined && n.attach === undefined).map((n) => n.id),
  );
  const seats = new Map<string, Seat>();
  const seatOf = (id: string): Seat | undefined =>
    roots.has(id) ? { root: id, down: 0, ways: [] } : seats.get(id);
  const waiting = all.filter((n) => n.attach !== undefined);
  for (let grew = true; grew; ) {
    grew = false;
    for (const n of waiting) {
      const at = seats.has(n.id) ? undefined : seatOf(n.attach as string);
      if (at === undefined) continue;
      const way = sideWay(n.side as AttachSide);
      seats.set(n.id, { root: at.root, down: at.down + way.down, ways: [...at.ways, way.across] });
      grew = true;
    }
  }
  return seats;
}

/** Whether a layer is a row the engine adds for attached nodes. Its id is "-", a layer's id and "^", which no id in a file can be; output names it "-". */
export const attachRow = (id: string): boolean => id.startsWith("-") && id.includes("^");

/** The row the engine adds `down` rows from a layer, in the layer's lane. */
function rowLayer(layer: Layer, down: number): Layer {
  const id = `-${layer.id}^${down}`;
  return layer.lane === undefined ? { id } : { id, lane: layer.lane };
}

/** Orders two seats across, by the way of each attachment from the root out, a way missing counting as on the line. */
function acrossOrder(a: Seat, b: Seat): number {
  for (let k = 0; k < Math.max(a.ways.length, b.ways.length); k++) {
    const diff = (a.ways[k] ?? 0) - (b.ways[k] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/** An attached node as it lies in its row: in its root's lane and column. */
function inRootPlace(n: DiagramNode, root: DiagramNode): DiagramNode {
  const out = { ...n };
  if (root.lane !== undefined) out.lane = root.lane;
  if (root.column !== undefined) out.column = root.column;
  return out;
}

/** What a root and the nodes attached to it put in one row, left to right: in its own row, the root among them. */
function runOf(root: DiagramNode, down: number, mine: [DiagramNode, Seat][]): DiagramNode[] {
  const here = mine
    .filter(([, s]) => s.root === root.id && s.down === down)
    .sort(([x, a], [y, b]) => acrossOrder(a, b) || (x.id < y.id ? -1 : 1));
  const placed = here.map(([n]) => inRootPlace(n, root));
  if (down !== 0) return placed;
  const left = here.filter(([, s]) => acrossOrder(s, { root: root.id, down, ways: [] }) < 0);
  return [...placed.slice(0, left.length), root, ...placed.slice(left.length)];
}

/** The rows of one layer: the rows added above it, top first, the layer itself, and the rows added below it. */
function rowsOf(
  d: Diagram,
  layer: Layer,
  mine: [DiagramNode, Seat][],
): { rows: Row[]; runs: Map<string, DiagramNode[]> } {
  const roots = nodesIn(d, layer);
  const downs = [...new Set(mine.map(([, s]) => s.down))].filter((x) => x !== 0);
  const runs = new Map(roots.map((r) => [r.id, runOf(r, 0, mine)]));
  const row = (down: number): Row =>
    down === 0
      ? { layer, nodes: roots.flatMap((r) => runs.get(r.id) ?? []) }
      : { layer: rowLayer(layer, down), nodes: roots.flatMap((r) => runOf(r, down, mine)) };
  return { rows: [...downs, 0].sort((a, b) => a - b).map(row), runs };
}

/**
 * The diagram with every attached node in its row, the rows the engine adds among the layers; the same diagram when it
 * has none. A layer that keeps an order across its nodes and texts lists each attached node of its row beside its
 * root. A node whose anchors lead nowhere stays in no layer.
 */
export function placeAttached(d: Diagram): Diagram {
  const seats = attachedSeats(d);
  if (seats.size === 0) return d;
  const byId = new Map(everyNode(d).map((n) => [n.id, n]));
  const seated = [...seats].map(([id, s]): [DiagramNode, Seat] => [byId.get(id) as DiagramNode, s]);
  const parts = d.layers.map((layer) =>
    rowsOf(
      d,
      layer,
      seated.filter(([, s]) => byId.get(s.root)?.layer === layer.id),
    ),
  );
  const out = withLayers(
    d,
    parts.flatMap((p) => p.rows),
  );
  d.layers.forEach((layer, k) => {
    const order = orderIn(d, layer);
    const runs = parts[k]?.runs;
    if (order === undefined || runs === undefined) return;
    orderMembers(
      out,
      layer,
      order.flatMap((id) => (runs.get(id) ?? [{ id }]).map((n) => n.id)),
    );
  });
  return out;
}

/**
 * The diagram as the column grid sees it: no attached node, and no row the engine adds for them; a wall's side that
 * names an attached node names its root, whose room holds it. `d` is not changed.
 */
export function withoutAttached(d: Diagram): Diagram {
  if (!d.layers.some((l) => attachRow(l.id) || nodesIn(d, l).some((n) => n.attach !== undefined)))
    return d;
  const seats = attachedSeats(d);
  const rootOf = (id: string) => seats.get(id)?.root ?? id;
  const base = withLayers(
    d,
    d.layers
      .filter((l) => !attachRow(l.id))
      .map((layer) => ({ layer, nodes: nodesIn(d, layer).filter((n) => n.attach === undefined) })),
  );
  if (d.walls === undefined) return base;
  return {
    ...base,
    walls: d.walls.map((w) => ({ ...w, between: w.between.map(rootOf), and: w.and.map(rootOf) })),
  };
}
