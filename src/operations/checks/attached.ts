// The attachments of nodes (specs/decisions, "Where a thing sits is said by eight relations, each held exactly"),
// checked over the whole diagram.

import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { closest } from "../../objects/file/suggest.ts";
import { type AttachSide, type DiagramNode, sideHolder } from "../../objects/nodes/node.ts";
import { attachedNodes, everyNode, findNode } from "../../objects/places.ts";
import { groupChain } from "../../objects/regions/group.ts";

/**
 * Attachment rules: each attached node names a node that exists in a layer, since no chain of attachments is, takes a
 * side no node before it in the list holds, since a side holds one attached node, lies in its anchor's group, since it
 * lies inside the frame of every group around its anchor, and no edge ends at it, since it is a part of its node.
 */
export function checkAttachments(d: Diagram, index: number): OpError[] {
  const ids = everyNode(d).map((n) => n.id);
  const attached = attachedNodes(d);
  return attached.flatMap(
    (n, k) =>
      anchorError(d, n, ids, index) ??
      sideError(attached.slice(0, k), n, index) ??
      groupError(d, n, index) ??
      edgeError(d, n, index) ??
      [],
  );
}

/** The error of an attached node on a side that a node before it holds, which names that node and the side. */
function sideError(
  before: readonly DiagramNode[],
  n: DiagramNode,
  index: number,
): OpError[] | undefined {
  const side = n.side as AttachSide;
  const holder = sideHolder(before, { attach: n.attach as string, side }, n.id);
  if (holder === undefined) return undefined;
  return [
    {
      code: "attach-blocked",
      index,
      field: `node ${n.id}.side`,
      found: side,
      facts: { node: holder.id, side },
    },
  ];
}

/** The error of an attached node's anchor, if any: one the diagram lacks, or one in no layer, attached itself. */
function anchorError(
  d: Diagram,
  n: DiagramNode,
  ids: readonly string[],
  index: number,
): OpError[] | undefined {
  const field = `node ${n.id}.attach`;
  const anchor = n.attach as string;
  if (!ids.includes(anchor)) {
    return [
      { code: "unknown-node", index, field, found: anchor, facts: { near: closest(anchor, ids) } },
    ];
  }
  if (findNode(d, anchor)?.layer !== undefined) return undefined;
  return [{ code: "attach-chain", index, field, found: anchor, facts: { node: anchor } }];
}

/**
 * The error of an attached node in another group than its anchor's: it would lie inside the frame of a group around
 * its anchor that it is not in, or its own group's frame would take its anchor, which that group does not hold.
 */
function groupError(d: Diagram, n: DiagramNode, index: number): OpError[] | undefined {
  const anchor = findNode(d, n.attach as string)?.node;
  if (anchor === undefined || anchor.group === n.group) return undefined;
  const around = groupChain(d.groups, n.group);
  const missed = groupChain(d.groups, anchor.group).find((g) => !around.includes(g));
  const facts =
    missed !== undefined
      ? { node: n.id, group: missed }
      : { node: anchor.id, group: n.group as string };
  return [
    {
      code: "attach-blocked",
      index,
      field: `node ${n.id}.group`,
      found: n.group ?? "",
      facts,
    },
  ];
}

/** The error of the first edge that ends at an attached node, which is a part of its node. */
function edgeError(d: Diagram, n: DiagramNode, index: number): OpError[] | undefined {
  const e = d.edges.find((x) => x.from === n.id || x.to === n.id);
  if (e === undefined) return undefined;
  const field = `edge ${e.id}.${e.from === n.id ? "from" : "to"}`;
  return [{ code: "attach-edge", index, field, found: n.id, facts: { node: n.id } }];
}
