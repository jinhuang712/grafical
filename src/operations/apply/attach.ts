// A node attached to a side of another node (specs/decisions, "Where a thing sits is said by eight relations, each
// held exactly"): what an operation gives, what refuses it, and how it is set on a node.

import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import {
  type AttachSide,
  attachChain,
  type DiagramNode,
  sideHolder,
} from "../../objects/nodes/node.ts";
import { attachedNodes, findNode } from "../../objects/places.ts";
import { unknownNode } from "./find.ts";
import { conflicting } from "./place.ts";
import { missingField } from "./shared.ts";

/** The node a node is attached to, and the side. */
export interface Attaching {
  attach?: string | undefined;
  side?: AttachSide | undefined;
}

/** Whether a place or an operation attaches its node: it names a node to attach to, or a side. */
export const attaches = (p: { attach?: string | undefined; side?: string | undefined }): boolean =>
  p.attach !== undefined || p.side !== undefined;

/**
 * The errors of attaching node `id`: the node it is attached to and the side, both given; a node the diagram holds that
 * is not attached to it, through others or not; a side no other node holds; and none of `others`, the options that
 * would say where the node is too.
 */
export function attachErrors(
  d: Diagram,
  id: string,
  p: Attaching,
  others: string[],
  i: number,
): OpError[] {
  return [
    ...others.map((f) => conflicting(i, ["attach", f])),
    ...(p.attach === undefined ? [missingField("attach", i)] : anchorErrors(d, id, p.attach, i)),
    ...(p.side === undefined ? [missingField("side", i)] : []),
    ...(p.attach === undefined || p.side === undefined
      ? []
      : takenSide(d, id, p.attach, p.side, i)),
  ];
}

/** The refusal of a side another node holds, which names that node and the side. */
function takenSide(d: Diagram, id: string, attach: string, side: AttachSide, i: number): OpError[] {
  const holder = sideHolder(attachedNodes(d), { attach, side }, id);
  if (holder === undefined) return [];
  return [
    {
      code: "attach-blocked",
      index: i,
      field: "side",
      found: side,
      facts: { node: holder.id, side },
    },
  ];
}

/** The errors of the node a node is attached to: one the diagram lacks, or one attached to it. */
function anchorErrors(d: Diagram, id: string, anchor: string, i: number): OpError[] {
  if (!findNode(d, anchor)) return [unknownNode(d, anchor, i, "attach")];
  const chain = [anchor, ...attachChain(attachedNodes(d), anchor)];
  const k = chain.indexOf(id);
  if (k < 0) return [];
  return [
    {
      code: "attach-cycle",
      index: i,
      field: "attach",
      found: anchor,
      facts: { chain: [id, ...chain.slice(0, k + 1)] },
    },
  ];
}

/** Attaches a node to a side of another, or takes its attachment off with neither. */
export function setAttach(node: DiagramNode, p: Attaching): void {
  if (p.attach === undefined) delete node.attach;
  else node.attach = p.attach;
  if (p.side === undefined) delete node.side;
  else node.side = p.side;
}
