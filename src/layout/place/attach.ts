// Where an attached node sits across (specs/decisions, "Where a thing sits is said by eight relations, each held
// exactly"): beside its anchor's box, with the diagram's column gap and the two facing margins between them, or centred
// on its anchor above or below it. A root, the node in a layer that the anchors lead back to, takes room together with
// everything attached to it: the column grid gives the root's column the reach of the whole, as a node's margins
// widen its column, so that the root's neighbours stand aside and keep their layers and their order.

import { attachedSeats, attachRow, sideWay } from "../../objects/attached.ts";
import type { Diagram } from "../../objects/diagram.ts";
import type { AttachSide, DiagramNode } from "../../objects/nodes/node.ts";
import { everyNode, nodesIn } from "../../objects/places.ts";
import { type Margin, nodeMargins } from "../base/space.ts";
import type { Beside } from "./beside.ts";

/** How far a node, and what is attached to it, reaches across from its centre: the boxes, and past them the margins. */
export interface Reach {
  left: number;
  right: number;
  margin: Margin;
}

/** The attached nodes laid out in rows: each one's root and its centre's offset across from the root's centre, and each root's reach. */
export interface Units {
  root: Map<string, string>;
  offset: Map<string, number>;
  reach: Map<string, Reach>;
}

/** A node's own reach: half its width each way, and its margins past that. */
const own = (half: number, margin: Margin): Reach => ({ left: half, right: half, margin });

/** A reach widened by a box `half` wide each way of `at` across from the centre, and by that box's margins. */
function widened(r: Reach, half: number, at: number, m: Margin): Reach {
  const left = Math.max(r.left, half - at);
  const right = Math.max(r.right, half + at);
  const outLeft = Math.max(r.left + r.margin.left, half - at + m.left);
  const outRight = Math.max(r.right + r.margin.right, half + at + m.right);
  return { left, right, margin: { ...r.margin, left: outLeft - left, right: outRight - right } };
}

/** How far each root's boxes reach across from its centre, its own and those attached to it, and past them with their margins. */
function reaches(
  d: Diagram,
  units: Pick<Units, "root" | "offset">,
  widthOf: (n: DiagramNode) => number,
): Map<string, Reach> {
  const byId = new Map(everyNode(d).map((n) => [n.id, n]));
  const margin = nodeMargins(d);
  const out = new Map<string, Reach>();
  for (const r of new Set(units.root.values())) {
    const n = byId.get(r) as DiagramNode;
    out.set(r, own(widthOf(n) / 2, margin(n)));
  }
  for (const [id, r] of units.root) {
    const n = byId.get(id) as DiagramNode;
    const at = units.offset.get(id) ?? 0;
    out.set(r, widened(out.get(r) as Reach, widthOf(n) / 2, at, margin(n)));
  }
  return out;
}

/**
 * Each attached node's root and where it sits across from the root, anchor before what is attached to it: a node
 * attached left or right sits past its anchor's box the room two boxes side by side keep (beside.ts), the column gap
 * and the facing margins or a sideways label's room, and one attached above or below, centred on it; a corner sits as
 * left or right does, in the row above or below.
 */
export function unitsOf(d: Diagram, widthOf: (n: DiagramNode) => number, beside: Beside): Units {
  const margin = nodeMargins(d);
  const byId = new Map(everyNode(d).map((n) => [n.id, n]));
  const root = new Map<string, string>();
  const offset = new Map<string, number>();
  for (const [id, seat] of attachedSeats(d)) {
    const n = byId.get(id) as DiagramNode;
    const anchor = byId.get(n.attach as string) as DiagramNode;
    const way = sideWay(n.side as AttachSide).across;
    const room =
      way > 0
        ? beside(anchor.id, n.id, margin(anchor).right + margin(n).left)
        : beside(n.id, anchor.id, margin(n).right + margin(anchor).left);
    const apart = way === 0 ? 0 : (widthOf(anchor) + widthOf(n)) / 2 + room;
    root.set(id, seat.root);
    offset.set(id, (offset.get(anchor.id) ?? 0) + way * apart);
  }
  return { root, offset, reach: reaches(d, { root, offset }, widthOf) };
}

/**
 * The nodes at the two ends of what each root puts in its own row, left and right: the outermost attached beside it,
 * or itself. A row the engine adds holds no root.
 */
export function rowEnds(
  d: Diagram,
  units: Pick<Units, "root">,
): Map<string, { left: string; right: string }> {
  const ends = new Map<string, { left: string; right: string }>();
  for (const layer of d.layers.filter((l) => !attachRow(l.id))) {
    for (const n of nodesIn(d, layer)) {
      const root = units.root.get(n.id) ?? n.id;
      const was = ends.get(root);
      ends.set(root, { left: was?.left ?? n.id, right: n.id });
    }
  }
  return ends;
}
