import type { Diagram } from "../../objects/diagram.ts";
import { RESET } from "../../objects/file/words.ts";
import { marksByNode } from "../../objects/marks.ts";
import { type DiagramNode, NODE_ATTRIBUTES } from "../../objects/nodes/node.ts";
import { nodesIn } from "../../objects/places.ts";
import type { Op } from "../ops.ts";
import type { Ctx } from "./context.ts";
import { marksOf } from "./mark.ts";
import { lcs, str } from "./shared.ts";

export interface Placed {
  node: DiagramNode;
  /** The node's layer. */
  layer: string;
}
/** Every node of a diagram by id, with the layer it sits in. */
export function nodesOf(d: Diagram): Map<string, Placed> {
  return new Map([
    ...d.layers.flatMap((l) =>
      nodesIn(d, l).map((node) => [node.id, { node, layer: l.id }] as const),
    ),
  ]);
}
/** A node's size step and the multiples of its width and height. */
const SIZE = ["size", "width", "height"] as const;
/** What a new node is said with after its place: its type, sublabel, size, styles and own look. */
function madeFlags(n: DiagramNode): Record<string, string> {
  return {
    type: n.type,
    ...(n.sublabel === undefined ? {} : { sublabel: n.sublabel }),
    ...NODE_ATTRIBUTES.changes(undefined, n, SIZE),
    ...NODE_ATTRIBUTES.changes(undefined, n, "looks"),
  };
}
/** Removes every node that `after` does not hold. */
export function nodesGo(cx: Ctx): void {
  const { ops, bN, aN } = cx;
  for (const id of bN.keys()) if (!aN.has(id)) ops.push({ op: "node.remove", ids: [id] });
}

/** Clears the alignments a move would break; they are set again once every node has its place. */
export function alignsClear(cx: Ctx): void {
  const { ops, bN, aN, cleared, movesLayer } = cx;
  // Alignments a move would break are cleared now and set again once every node has its place.
  for (const [id, is] of aN) {
    const was = bN.get(id)?.node.align;
    if (was === undefined || !aN.has(was)) continue;
    if (cleared.has(id)) continue;
    if (was !== is.node.align || movesLayer(id) || movesLayer(was)) {
      ops.push({ op: "node.set", ids: [id], align: RESET });
      cleared.add(id);
    }
  }
}

/** Makes or moves the nodes of each layer into their new layers and places (step 5). */
export function nodesPlace(cx: Ctx): void {
  const { b, a, ops, bN, movesLayer } = cx;
  // 5. Nodes in their new layers and places.
  for (const l of a.layers) {
    const was = b.layers.find((x) => x.id === l.id);
    const before = was === undefined ? [] : nodesIn(b, was).map((n) => n.id);
    const here = nodesIn(a, l).map((n) => n.id);
    const still = lcs(
      before.filter((id) => here.includes(id)),
      here.filter((id) => before.includes(id)),
    );
    nodesIn(a, l).forEach((n, k) => {
      const prev = here[k - 1];
      const place = prev === undefined ? { first: true as const } : { after: prev };
      if (!bN.has(n.id)) {
        ops.push({
          op: "node.set",
          ids: [n.id],
          label: n.text,
          layer: l.id,
          ...place,
          ...madeFlags(n),
        });
      } else if (!still.has(n.id)) {
        ops.push({
          op: "node.move",
          ids: [n.id],
          ...(movesLayer(n.id) ? { layer: l.id } : {}),
          ...place,
        });
      }
    });
  }
}

/** The commands for what changed of a kept node's own words, type and size. */
function nodeChanged(ops: Op[], id: string, n: DiagramNode, was: DiagramNode): void {
  if (n.text !== was.text) ops.push({ op: "node.set", ids: [id], label: n.text });
  if (n.sublabel !== was.sublabel)
    ops.push({ op: "node.set", ids: [id], sublabel: str(n.sublabel) });
  if (n.type !== was.type) ops.push({ op: "node.set", ids: [id], type: n.type });
  const size = NODE_ATTRIBUTES.changes(was, n, SIZE);
  if (Object.keys(size).length > 0) ops.push({ op: "node.set", ids: [id], ...size });
}

/** The alignment a node holds by now: the one it had, unless it was cleared or its target went. */
function alignNow(cx: Ctx, id: string, was: DiagramNode | undefined): string | undefined {
  if (was?.align === undefined || cx.cleared.has(id) || !cx.aN.has(was.align)) return undefined;
  return was.align;
}

/** Says the nodes' own facts and marks (step 7), and keeps their alignments for once memberships are said. */
export function nodesFacts(cx: Ctx): void {
  const { b, a, ops, bN, aN, ons } = cx;
  const bMarks = marksByNode(b);
  const aMarks = marksByNode(a);
  for (const [id, { node: n }] of aN) {
    const was = bN.get(id)?.node;
    if (was !== undefined) nodeChanged(ops, id, n, was);
    marksOf(ops, id, { now: aMarks.get(id), was: was === undefined ? undefined : bMarks.get(id) });
    const align = NODE_ATTRIBUTES.changes({ align: alignNow(cx, id, was) }, n, ["align"]);
    if (Object.keys(align).length > 0) ons.push({ op: "node.set", ids: [id], ...align });
  }
}
