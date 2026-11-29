// A node attached to a side of another node (specs/decisions, "Where a thing sits is said by eight relations, each
// held exactly"): what an operation gives, what refuses it, and how it is set on a node.

import type { Facts, OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { type AttachSide, type DiagramNode, sideHolder } from "../../objects/nodes/node.ts";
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
 * The errors of attaching node `id`: the node it is attached to and the side, both given; a node in a layer, other
 * than `id`, while no node is attached to `id`; no edge at `id`; a side no other node holds; and none of `others`, the
 * options that would say where the node is too.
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
    ...edgeErrors(d, id, i),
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

/**
 * The errors of the node a node is attached to: one the diagram lacks; or a chain, an anchor that is itself attached or
 * the node itself, or a node that others are attached to, which names them.
 */
function anchorErrors(d: Diagram, id: string, anchor: string, i: number): OpError[] {
  const at = findNode(d, anchor);
  if (at === undefined) return [unknownNode(d, anchor, i, "attach")];
  const chain = (facts: Facts): OpError[] => [
    { code: "attach-chain", index: i, field: "attach", found: anchor, facts },
  ];
  if (anchor === id) return chain({ node: id });
  if (at.layer === undefined) return chain({ node: anchor });
  const held = attachedNodes(d)
    .filter((n) => n.attach === id)
    .map((n) => n.id);
  return held.length > 0 ? chain({ node: id, nodes: held }) : [];
}

/** The refusal of attaching a node an edge ends at, which names the edges: an attached node is a part of its node. */
function edgeErrors(d: Diagram, id: string, i: number): OpError[] {
  const edges = d.edges.filter((e) => e.from === id || e.to === id).map((e) => e.id);
  if (edges.length === 0) return [];
  return [
    { code: "attach-edge", index: i, field: "attach", found: id, facts: { node: id, edges } },
  ];
}

/**
 * Attaches a node to a side of another, in its anchor's group, or takes its attachment off with neither and keeps the
 * group it had.
 */
export function setAttach(d: Diagram, node: DiagramNode, p: Attaching): void {
  if (p.attach === undefined) delete node.attach;
  else node.attach = p.attach;
  if (p.side === undefined) delete node.side;
  else node.side = p.side;
  inAnchorGroup(d, node);
}

/**
 * An attached node lies in its anchor's group, which the engine writes and the agent never gives (specs/decisions,
 * "Where a thing sits is said by eight relations, each held exactly"). A node attached to nothing keeps its own.
 */
export function inAnchorGroup(d: Diagram, node: DiagramNode): void {
  if (node.attach === undefined) return;
  const group = findNode(d, node.attach)?.node.group;
  if (group === undefined) delete node.group;
  else node.group = group;
}
