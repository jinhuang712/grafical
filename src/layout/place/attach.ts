// Where an attached node sits across (specs/decisions, "Where a thing sits is said by eight relations, each held
// exactly"): beside its anchor's box, with the diagram's column gap and the two facing margins between them, or centred
// on its anchor above or below it. An anchor, a node in a layer, takes room together with what is attached to it: the
// column grid gives the anchor's column the reach of the whole, as a node's margins widen its column, so that the
// anchor's neighbours stand aside and keep their layers and their order.

import { attachedSeats } from "../../objects/attached.ts";
import type { Diagram } from "../../objects/diagram.ts";
import type { DiagramNode } from "../../objects/nodes/node.ts";
import { everyNode } from "../../objects/places.ts";
import { type Margin, nodeMargins, spacingOf } from "../base/space.ts";

/** How far a node, and what is attached to it, reaches across from its centre: the boxes, and past them the margins. */
export interface Reach {
  left: number;
  right: number;
  margin: Margin;
}

/** The attached nodes laid out in rows: each one's anchor and its centre's offset across from the anchor's centre, and each anchor's reach. */
export interface Units {
  anchor: Map<string, string>;
  offset: Map<string, number>;
  reach: Map<string, Reach>;
}

/** A reach widened by a box `half` wide each way of `at` across from the centre, and by that box's margins. */
function widened(r: Reach, half: number, at: number, m: Margin): Reach {
  const left = Math.max(r.left, half - at);
  const right = Math.max(r.right, half + at);
  const outLeft = Math.max(r.left + r.margin.left, half - at + m.left);
  const outRight = Math.max(r.right + r.margin.right, half + at + m.right);
  return { left, right, margin: { ...r.margin, left: outLeft - left, right: outRight - right } };
}

/**
 * Each attached node's anchor and where it sits across from the anchor, and how far each anchor's boxes reach with what
 * is attached to it: a node attached left or right sits past its anchor's box at the column gap and the facing margins,
 * and one attached above or below, centred on it; a corner sits as left or right does, in the row above or below.
 */
export function unitsOf(d: Diagram, widthOf: (n: DiagramNode) => number): Units {
  const margin = nodeMargins(d);
  const gap = spacingOf(d).columnGap;
  const byId = new Map(everyNode(d).map((n) => [n.id, n]));
  const anchor = new Map<string, string>();
  const offset = new Map<string, number>();
  const reach = new Map<string, Reach>();
  for (const [id, seat] of attachedSeats(d)) {
    const n = byId.get(id) as DiagramNode;
    const of = byId.get(seat.anchor) as DiagramNode;
    const facing =
      seat.across > 0 ? margin(of).right + margin(n).left : margin(n).right + margin(of).left;
    const at = seat.across * ((widthOf(of) + widthOf(n)) / 2 + gap + facing);
    anchor.set(id, of.id);
    offset.set(id, at);
    const own = { left: widthOf(of) / 2, right: widthOf(of) / 2, margin: margin(of) };
    reach.set(of.id, widened(reach.get(of.id) ?? own, widthOf(n) / 2, at, margin(n)));
  }
  return { anchor, offset, reach };
}
