// The marks of the diagram (specs/decisions, "A sort's file reads no other sort, and what links two sorts lies with the
// whole diagram"): which mark sits in which slot of a node, and the changes that put one there or take it off. The
// file holds a mark as a block of its own that names its node and its slot, so every question about a mark, and
// every change of one, asks here and nowhere else, which is what lets the model in memory hold it as the file does.
// A question hands out a value for reading: a change is asked for by name.

import type { Diagram } from "./diagram.ts";
import type { Mark, MarkSlot } from "./mark.ts";
import { everyNode, findNode } from "./places.ts";

/** The marks of one node, by their slots. */
export type Marks = Readonly<Partial<Record<MarkSlot, Mark>>>;

// --- The questions ---

/** The marks of the node `node`, or nothing when it has none or the diagram has no such node. */
export function marksOf(d: Diagram, node: string): Marks | undefined {
  return findNode(d, node)?.node.marks;
}

/** The mark in a slot of the node `node`, or nothing when the slot holds none. */
export function markAt(d: Diagram, node: string, slot: MarkSlot): Mark | undefined {
  return marksOf(d, node)?.[slot];
}

/**
 * The marks of every node that has any, by the node's id, in the order of every node: asked once, outside a loop
 * over nodes.
 */
export function marksByNode(d: Diagram): ReadonlyMap<string, Marks> {
  const out = new Map<string, Marks>();
  for (const n of everyNode(d)) if (n.marks !== undefined) out.set(n.id, n.marks);
  return out;
}

// --- The changes ---

/** Puts a mark in a slot of the node `node`, over the one it held. */
export function putMark(d: Diagram, node: string, slot: MarkSlot, mark: Mark): void {
  const n = findNode(d, node)?.node;
  if (n !== undefined) n.marks = { ...n.marks, [slot]: mark };
}

/** Takes the mark out of a slot of the node `node`; the node's marks go once none is left. */
export function takeMark(d: Diagram, node: string, slot: MarkSlot): void {
  const n = findNode(d, node)?.node;
  if (n?.marks === undefined) return;
  delete n.marks[slot];
  if (Object.keys(n.marks).length === 0) delete n.marks;
}
