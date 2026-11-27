import type { Diagram } from "../../objects/diagram.ts";
import { RESET } from "../../objects/file/words.ts";
import { marksByNode } from "../../objects/marks.ts";
import type { DiagramNode } from "../../objects/nodes/node.ts";
import { attachedNodes, nodesIn } from "../../objects/places.ts";
import type { Op } from "../ops.ts";
import type { Ctx } from "./context.ts";
import { marksOf } from "./mark.ts";
import { lcs, ownFlags, str, styleFlag } from "./shared.ts";

export interface Placed {
  node: DiagramNode;
  /** The node's layer; "" for an attached node, in no layer. */
  layer: string;
}
/** Every node of a diagram by id, with the layer it sits in. */
export function nodesOf(d: Diagram): Map<string, Placed> {
  return new Map([
    ...d.layers.flatMap((l) =>
      nodesIn(d, l).map((node) => [node.id, { node, layer: l.id }] as const),
    ),
    ...attachedNodes(d).map((node) => [node.id, { node, layer: "" }] as const),
  ]);
}
/** An attached node's place as a command's flags, on its side of the node `anchor`. */
const attachFlags = (n: DiagramNode, anchor: string): Record<string, string> => ({
  attach: anchor,
  side: n.side as string,
});
const samePlace = (x: DiagramNode, y: DiagramNode) => x.attach === y.attach && x.side === y.side;
/** A new node's size step and the multiples of its width and height, as `node --set` takes them. */
function sizeFlags(n: DiagramNode): Record<string, string> {
  const out: Record<string, string> = {};
  if (n.size !== undefined) out.size = n.size;
  if (n.width !== undefined) out.width = String(n.width);
  if (n.height !== undefined) out.height = String(n.height);
  return out;
}
/** What a new node is said with after its place: its type, sublabel, size, styles and own look. */
function madeFlags(n: DiagramNode): Record<string, string> {
  return {
    type: n.type,
    ...(n.sublabel === undefined ? {} : { sublabel: n.sublabel }),
    ...sizeFlags(n),
    ...styleFlag(n.style),
    ...ownFlags("node", undefined, n),
  };
}
/** Clears an alignment to or from a node that is about to wait: the node's place in its layer would not hold it. */
function waitersUnalign(cx: Ctx, waits: (id: string) => boolean): void {
  const { ops, bN, aN, cleared } = cx;
  for (const id of aN.keys()) {
    const was = bN.get(id)?.node.align;
    if (was === undefined || !aN.has(was) || (!waits(id) && !waits(was))) continue;
    ops.push({ op: "node.set", ids: [id], align: RESET });
    cleared.add(id);
  }
}
/**
 * The command that parks an attached node in a layer no node of which sits above or below it. It waits beside a
 * member of its own group where there is one, so that it splits no group, and never in a layer with no node, which it
 * would turn from a bar into a band.
 */
function waitIn(b: Diagram, id: string, group: string | undefined): Op | undefined {
  const rows = b.layers.filter(
    (l) => nodesIn(b, l).length > 0 && !nodesIn(b, l).some((n) => n.align === id),
  );
  const mate = (l: (typeof rows)[number]) =>
    [...nodesIn(b, l)].reverse().find((n) => group !== undefined && n.group === group);
  const row = rows.find((l) => mate(l) !== undefined) ?? rows[0] ?? b.layers[0];
  if (row === undefined) return undefined;
  const beside = mate(row);
  return beside === undefined
    ? { op: "node.move", ids: [id], layer: row.id, last: true }
    : { op: "node.move", ids: [id], layer: row.id, after: beside.id };
}
/**
 * Parks in a layer every attached node that does not keep its entry, so that no node is removed while another is
 * attached to it; it goes to the end of the list once the layers are in place. An alignment to or from a node about to
 * wait goes first.
 */
export function nodesWait(cx: Ctx): void {
  const { b, ops, bN, bAttached, keptAttached } = cx;
  waitersUnalign(cx, (x) => bAttached.includes(x) && !keptAttached.has(x));
  for (const id of bAttached) {
    if (keptAttached.has(id)) continue;
    const op = waitIn(b, id, bN.get(id)?.node.group);
    if (op !== undefined) ops.push(op);
  }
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

/** Adds to `done` every node attached to one in it, as long as one is; calls `reached` for each it adds. */
function spread(
  attached: readonly DiagramNode[],
  done: Set<string>,
  may: (n: DiagramNode) => boolean,
  reached: (n: DiagramNode) => void,
): void {
  for (let grew = true; grew; ) {
    grew = false;
    for (const n of attached) {
      if (done.has(n.id) || !may(n) || !done.has(n.attach ?? "")) continue;
      done.add(n.id);
      grew = true;
      reached(n);
    }
  }
}

/** The command that makes a node attached to `anchor`, or moves one that exists there. */
function attachOp(n: DiagramNode, anchor: string, how: "made" | "moved"): Op {
  if (how === "moved") return { op: "node.move", ids: [n.id], ...attachFlags(n, anchor) };
  return { op: "node.set", ids: [n.id], label: n.text, ...attachFlags(n, anchor), ...madeFlags(n) };
}

/**
 * Makes or moves each attached node that did not keep its entry: attached to its own anchor when that is `final`, and
 * to `firstNode` until then. Returns the nodes that must take their own anchor later.
 */
function attachEach(cx: Ctx, final: Set<string>, firstNode: string): Set<string> {
  const { ops, bN, aAttached, keptAttached } = cx;
  const later = new Set<string>();
  for (const n of aAttached) {
    const anchor = n.attach;
    if (keptAttached.has(n.id) || anchor === undefined) continue;
    const to = final.has(anchor) ? anchor : firstNode;
    if (to === anchor) final.add(n.id);
    else later.add(n.id);
    ops.push(attachOp(n, to, bN.has(n.id) ? "moved" : "made"));
  }
  return later;
}

/**
 * Places the attached nodes, past the ones that kept their entry, in the list's order. A node is attached to its own
 * anchor once that anchor's chain is final, and to the first layer's first node until then; every node then takes its
 * own, its anchor first, so that no node is ever attached to itself.
 */
export function nodesAttach(cx: Ctx): void {
  const { a, ops, bN, aAttached, keptAttached } = cx;
  const firstNode = a.layers.flatMap((l) => nodesIn(a, l))[0]?.id;
  const final = new Set(a.layers.flatMap((l) => nodesIn(a, l).map((n) => n.id)));
  const fixed = (n: DiagramNode) => {
    const was = bN.get(n.id)?.node;
    return keptAttached.has(n.id) && was !== undefined && samePlace(n, was);
  };
  spread(aAttached, final, fixed, () => {});
  const later = firstNode === undefined ? new Set<string>() : attachEach(cx, final, firstNode);
  for (const n of aAttached) if (keptAttached.has(n.id) && !fixed(n)) later.add(n.id);
  const moveLate = (n: DiagramNode) => {
    if (later.has(n.id))
      ops.push({ op: "node.move", ids: [n.id], ...attachFlags(n, n.attach as string) });
  };
  spread(aAttached, new Set(final), () => true, moveLate);
}

/** The commands for what changed of a kept node's own words, type and size. */
function nodeChanged(ops: Op[], id: string, n: DiagramNode, was: DiagramNode): void {
  if (n.text !== was.text) ops.push({ op: "node.set", ids: [id], label: n.text });
  if (n.sublabel !== was.sublabel)
    ops.push({ op: "node.set", ids: [id], sublabel: str(n.sublabel) });
  if (n.type !== was.type) ops.push({ op: "node.set", ids: [id], type: n.type });
  if (n.size !== was.size) ops.push({ op: "node.set", ids: [id], size: str(n.size) });
  if (n.width !== was.width) ops.push({ op: "node.set", ids: [id], width: str(n.width) });
  if (n.height !== was.height) ops.push({ op: "node.set", ids: [id], height: str(n.height) });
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
    if (n.align !== alignNow(cx, id, was))
      ons.push({ op: "node.set", ids: [id], align: str(n.align) });
  }
}
