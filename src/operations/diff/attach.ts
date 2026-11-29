// The attached nodes of a diff (step 5), each made or moved in the list's order so that the file keeps that order,
// and each line taking only a side no node holds at that moment (specs/decisions, "Where a thing sits is said by
// eight relations, each held exactly"). Every anchor of the diagram after is a node in a layer, in its place by now. A
// node whose side another holds waits on a side no node holds before, while or after it waits, or in a layer where no
// side is free, and takes its own once its side is free.

import { ATTACH_SIDES, type AttachSide, type DiagramNode } from "../../objects/nodes/node.ts";
import { nodesIn } from "../../objects/places.ts";
import type { Op } from "../ops.ts";
import type { Ctx } from "./context.ts";
import { madeFlags, type WaitPlace, waitIn } from "./node.ts";

/** A side of a node, as a node is attached to it. */
interface Place {
  anchor: string;
  side: AttachSide;
}

const keyOf = (p: Place): string => `${p.anchor}\u0000${p.side}`;

/** A node's own place, in the diagram after. */
const ownPlace = (n: DiagramNode): Place => ({
  anchor: n.attach as string,
  side: n.side as AttachSide,
});

/**
 * Which node holds each side now, the sides the diagram after gives its nodes, which no node waits on, and the attached
 * nodes now in the order of the list.
 */
interface Holds {
  now: Map<string, string>;
  after: Set<string>;
  order: string[];
}

/** The sides held as the attached nodes begin to take their places: those of the nodes that kept their entry. */
function holdsOf(cx: Ctx): Holds {
  const now = new Map<string, string>();
  for (const id of cx.keptAttached) {
    const was = cx.bN.get(id)?.node;
    if (was?.attach !== undefined) now.set(keyOf(ownPlace(was)), id);
  }
  return {
    now,
    after: new Set(cx.aAttached.map((n) => keyOf(ownPlace(n)))),
    order: cx.aAttached.filter((n) => cx.keptAttached.has(n.id)).map((n) => n.id),
  };
}

/** Node `id` leaves the side it held. */
function leave(holds: Holds, id: string): void {
  for (const [k, by] of holds.now) if (by === id) holds.now.delete(k);
}

/** Whether `p` is held now by a node other than `id`. */
const heldByOther = (holds: Holds, p: Place, id: string): boolean => {
  const by = holds.now.get(keyOf(p));
  return by !== undefined && by !== id;
};

/**
 * Where node `n` waits: on a side of a node of a layer in its group as it then is, the one it had or none for a node
 * made here, that no node holds now or in the diagram after. A node no side of which is held is taken first, on the
 * waiting node's own side, so that no box comes near; then the first free side. With none free, it waits in a layer.
 */
function waitingPlace(cx: Ctx, holds: Holds, n: DiagramNode): Place | undefined {
  const groupNow = (id: string) => cx.bN.get(id)?.node.group;
  const layered = cx.a.layers.flatMap((l) => nodesIn(cx.a, l));
  const anchors = layered.filter((x) => groupNow(x.id) === groupNow(n.id));
  const free = (p: Place) => !holds.now.has(keyOf(p)) && !holds.after.has(keyOf(p));
  const bare = anchors.find((x) => ATTACH_SIDES.every((side) => free({ anchor: x.id, side })));
  if (bare !== undefined) return { anchor: bare.id, side: n.side as AttachSide };
  for (const x of anchors) {
    for (const side of ATTACH_SIDES)
      if (free({ anchor: x.id, side })) return { anchor: x.id, side };
  }
  return undefined;
}

/**
 * Makes node `n` attached at `p`, or moves it there: one attached already keeps its place in the list, and any other
 * goes last.
 */
function put(cx: Ctx, holds: Holds, n: DiagramNode, p: Place, how: "made" | "moved"): void {
  const at = { attach: p.anchor, side: p.side };
  leave(holds, n.id);
  holds.now.set(keyOf(p), n.id);
  if (!holds.order.includes(n.id)) holds.order.push(n.id);
  if (how === "moved") cx.ops.push({ op: "node.move", ids: [n.id], ...at });
  else cx.ops.push({ op: "node.set", ids: [n.id], label: n.text, ...at, ...madeFlags(n) });
}

/** Node `n` leaves its attachment for a layer, and holds no side and no place in the list. */
function park(cx: Ctx, holds: Holds, n: DiagramNode, how: "made" | "moved"): void {
  leave(holds, n.id);
  holds.order = holds.order.filter((id) => id !== n.id);
  // The diagram after has a node in a layer, which nodesAttach asks first.
  const into = waitIn(cx.a, n.id, cx.bN.get(n.id)?.node.group) as WaitPlace;
  if (how === "moved") cx.ops.push({ op: "node.move", ids: [n.id], ...into });
  else cx.ops.push({ op: "node.set", ids: [n.id], label: n.text, ...into, ...madeFlags(n) });
}

/** Node `n` waits: on a free side, or in a layer where none is free. */
function wait(cx: Ctx, holds: Holds, n: DiagramNode, how: "made" | "moved"): void {
  const at = waitingPlace(cx, holds, n);
  if (at === undefined) park(cx, holds, n, how);
  else put(cx, holds, n, at, how);
}

/**
 * Puts the attached nodes back in the order of the list, where a node that waited in a layer came back last: from the
 * first out of order on, each leaves its side for a layer and takes it again.
 */
function reorder(cx: Ctx, holds: Holds): void {
  const k = cx.aAttached.findIndex((n, i) => holds.order[i] !== n.id);
  if (k < 0) return;
  for (const n of cx.aAttached.slice(k)) {
    park(cx, holds, n, "moved");
    put(cx, holds, n, ownPlace(n), "moved");
  }
}

/**
 * Makes or moves each attached node that did not keep its entry, in the list's order: on its own side when the side is
 * free, and waiting until then. Returns the nodes that must take their own later.
 */
function attachEach(cx: Ctx, holds: Holds): Set<string> {
  const later = new Set<string>();
  for (const n of cx.aAttached) {
    if (cx.keptAttached.has(n.id) || n.attach === undefined) continue;
    const own = ownPlace(n);
    const how = cx.bN.has(n.id) ? "moved" : "made";
    if (heldByOther(holds, own, n.id)) {
      later.add(n.id);
      wait(cx, holds, n, how);
      continue;
    }
    put(cx, holds, n, own, how);
  }
  return later;
}

/**
 * Moves the nodes that wait to their own sides, in passes over the list's order: each once its side is free. Where a
 * pass moves none, nodes hold each other's sides, and the first that holds a side another waits for steps aside.
 */
function moveLate(cx: Ctx, holds: Holds, later: Set<string>): void {
  const pending = cx.aAttached.filter((n) => later.has(n.id));
  while (pending.length > 0) {
    let moved = false;
    for (const n of [...pending]) {
      const own = ownPlace(n);
      if (heldByOther(holds, own, n.id)) continue;
      put(cx, holds, n, own, "moved");
      pending.splice(pending.indexOf(n), 1);
      moved = true;
    }
    if (moved) continue;
    const wanted = new Set(pending.map((n) => holds.now.get(keyOf(ownPlace(n)))));
    const blocker = pending.find((n) => wanted.has(n.id));
    if (blocker === undefined) return;
    wait(cx, holds, blocker, "moved");
  }
}

/**
 * Places the attached nodes, past the ones that kept their entry, in the list's order. A node takes its own side once
 * no node holds it, and waits until then. A node that kept its entry and its side stays where it is.
 */
export function nodesAttach(cx: Ctx): void {
  const { a, bN, aAttached, keptAttached } = cx;
  if (a.layers.every((l) => nodesIn(a, l).length === 0)) return;
  const fixed = (n: DiagramNode) => {
    const was = bN.get(n.id)?.node;
    return n.attach === was?.attach && n.side === was?.side;
  };
  const holds = holdsOf(cx);
  const later = attachEach(cx, holds);
  for (const n of aAttached) if (keptAttached.has(n.id) && !fixed(n)) later.add(n.id);
  moveLate(cx, holds, later);
  reorder(cx, holds);
}
