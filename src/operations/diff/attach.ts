// The attached nodes of a diff (step 5), each made or moved in the list's order so that the file keeps that order,
// and each line taking only a side no node holds at that moment (specs/decisions, "Where a thing sits is said by
// eight relations, each held exactly"). A node whose anchor is not yet in its place waits on a side no node holds
// before, while or after it waits, and takes its own once its anchor has its place and its side is free.

import { ATTACH_SIDES, type AttachSide, type DiagramNode } from "../../objects/nodes/node.ts";
import { nodesIn } from "../../objects/places.ts";
import type { Op } from "../ops.ts";
import type { Ctx } from "./context.ts";
import { madeFlags } from "./node.ts";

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

/** Which node holds each side now, and the sides the diagram after gives its nodes, which no node waits on. */
interface Holds {
  now: Map<string, string>;
  after: Set<string>;
}

/** The sides held as the attached nodes begin to take their places: those of the nodes that kept their entry. */
function holdsOf(cx: Ctx): Holds {
  const now = new Map<string, string>();
  for (const id of cx.keptAttached) {
    const was = cx.bN.get(id)?.node;
    if (was?.attach !== undefined) now.set(keyOf(ownPlace(was)), id);
  }
  return { now, after: new Set(cx.aAttached.map((n) => keyOf(ownPlace(n)))) };
}

/** Node `id` leaves the side it held and takes `p`. */
function take(holds: Holds, id: string, p: Place): void {
  for (const [k, by] of holds.now) if (by === id) holds.now.delete(k);
  holds.now.set(keyOf(p), id);
}

/** Whether `p` is held now by a node other than `id`. */
const heldByOther = (holds: Holds, p: Place, id: string): boolean => {
  const by = holds.now.get(keyOf(p));
  return by !== undefined && by !== id;
};

/**
 * Where node `n` waits: on a side of a node of a layer in its group as it then is, the one it had or none for a node
 * made here, that no node holds now or in the diagram after. A node no side of which is held is taken first, on the
 * waiting node's own side, so that no box comes near; then the first free side; then, with none free, the first
 * layer's first node.
 */
function waitingPlace(cx: Ctx, holds: Holds, n: DiagramNode): Place {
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
  return { anchor: layered[0]?.id as string, side: n.side as AttachSide };
}

/** The command that makes a node attached at `p`, or moves one that exists there. */
function attachOp(n: DiagramNode, p: Place, how: "made" | "moved"): Op {
  const at = { attach: p.anchor, side: p.side };
  if (how === "moved") return { op: "node.move", ids: [n.id], ...at };
  return { op: "node.set", ids: [n.id], label: n.text, ...at, ...madeFlags(n) };
}

/** Adds to `done` every node `may` takes that is attached to one in it, as long as one is. */
function spread(
  attached: readonly DiagramNode[],
  done: Set<string>,
  may: (n: DiagramNode) => boolean,
): void {
  for (let grew = true; grew; ) {
    grew = false;
    for (const n of attached) {
      if (done.has(n.id) || !may(n) || !done.has(n.attach ?? "")) continue;
      done.add(n.id);
      grew = true;
    }
  }
}

/**
 * Makes or moves each attached node that did not keep its entry, in the list's order: on its own side when its anchor
 * is `final` and the side is free, and on a waiting side until then. Returns the nodes that must take their own later.
 */
function attachEach(cx: Ctx, final: Set<string>, holds: Holds): Set<string> {
  const later = new Set<string>();
  for (const n of cx.aAttached) {
    if (cx.keptAttached.has(n.id) || n.attach === undefined) continue;
    const own = ownPlace(n);
    const ready = final.has(own.anchor) && !heldByOther(holds, own, n.id);
    const at = ready ? own : waitingPlace(cx, holds, n);
    if (ready) final.add(n.id);
    else later.add(n.id);
    take(holds, n.id, at);
    cx.ops.push(attachOp(n, at, cx.bN.has(n.id) ? "moved" : "made"));
  }
  return later;
}

/**
 * Moves the nodes that wait to their own sides, in passes over the list's order: each once its anchor is `final` and
 * its side is free. Where a pass moves none, nodes hold each other's sides, and the first that holds a side another
 * waits for steps aside to a waiting side.
 */
function moveLate(cx: Ctx, final: Set<string>, holds: Holds, later: Set<string>): void {
  const pending = cx.aAttached.filter((n) => later.has(n.id));
  while (pending.length > 0) {
    let moved = false;
    for (const n of [...pending]) {
      const own = ownPlace(n);
      if (!final.has(own.anchor) || heldByOther(holds, own, n.id)) continue;
      take(holds, n.id, own);
      cx.ops.push(attachOp(n, own, "moved"));
      final.add(n.id);
      pending.splice(pending.indexOf(n), 1);
      moved = true;
    }
    if (moved) continue;
    const wanted = new Set(pending.map((n) => holds.now.get(keyOf(ownPlace(n)))));
    const blocker = pending.find((n) => wanted.has(n.id));
    if (blocker === undefined) return;
    const aside = waitingPlace(cx, holds, blocker);
    take(holds, blocker.id, aside);
    cx.ops.push(attachOp(blocker, aside, "moved"));
  }
}

/**
 * Places the attached nodes, past the ones that kept their entry, in the list's order. A node takes its own side once
 * its anchor's chain is in place and no node holds the side, and waits on a free side until then; every node then takes
 * its own, its anchor first, so that no node is ever attached to itself.
 */
export function nodesAttach(cx: Ctx): void {
  const { a, bN, aAttached, keptAttached } = cx;
  if (a.layers.every((l) => nodesIn(a, l).length === 0)) return;
  const final = new Set(a.layers.flatMap((l) => nodesIn(a, l).map((n) => n.id)));
  // A node that kept its entry and its side moves with its anchor, wherever that is.
  const fixed = (n: DiagramNode) => {
    const was = bN.get(n.id)?.node;
    return keptAttached.has(n.id) && n.attach === was?.attach && n.side === was?.side;
  };
  spread(aAttached, final, fixed);
  const holds = holdsOf(cx);
  const later = attachEach(cx, final, holds);
  for (const n of aAttached) if (keptAttached.has(n.id) && !fixed(n)) later.add(n.id);
  moveLate(cx, final, holds, later);
}
