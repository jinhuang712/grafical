// The marks of the diagram (specs/decisions, "A sort's file reads no other sort, and what links two sorts lies with the
// whole diagram"): which mark sits in which slot of a node, and the changes that put one there or take it off. A
// diagram holds its marks as the file does (specs/decisions, "The file and the model in the code are one thing in two
// forms"): each is an object of its own that names its node and its slot, in the file's order of marks. Every question
// about a mark, and every change of one, asks here and nowhere else. A question hands out a value for reading: a
// change is asked for by name, and it gives the diagram a new list, so that a list handed out before stays as it was.
// A mark counts only while the node it is on is in the diagram.

import type { Diagram } from "./diagram.ts";
import {
  MARK_SLOTS,
  type Mark,
  type MarkSlot,
  markOf,
  type SlotMark,
  slotMark,
} from "./nodes/mark.ts";
import { everyNode, findNode } from "./places.ts";

/** The marks of one node, by their slots. */
export type Marks = Readonly<Partial<Record<MarkSlot, Mark>>>;

/** The index of each list of marks, made once: it holds while the list does, since a change gives a new list. */
const INDEXES = new WeakMap<readonly SlotMark[], Map<string, Marks>>();

const NO_MARKS: ReadonlyMap<string, Marks> = new Map();

/** The diagram's marks by the node each is on, each node's by its slots in their order; a later mark in a slot is the one it holds. */
function byNode(d: Diagram): ReadonlyMap<string, Marks> {
  const list = d.marks;
  if (list === undefined || list.length === 0) return NO_MARKS;
  const known = INDEXES.get(list);
  if (known !== undefined) return known;
  const held = new Map<string, Map<MarkSlot, SlotMark>>();
  for (const m of list) {
    const slots = held.get(m.on) ?? new Map<MarkSlot, SlotMark>();
    slots.set(m.slot, m);
    held.set(m.on, slots);
  }
  const made = new Map<string, Marks>();
  for (const [on, slots] of held) {
    const marks: Partial<Record<MarkSlot, Mark>> = {};
    for (const slot of MARK_SLOTS) {
      const m = slots.get(slot);
      if (m !== undefined) marks[slot] = markOf(m);
    }
    made.set(on, marks);
  }
  INDEXES.set(list, made);
  return made;
}

// --- The questions ---

/** The marks of the node `node`, or nothing when it has none or the diagram has no such node. */
export function marksOf(d: Diagram, node: string): Marks | undefined {
  const marks = byNode(d).get(node);
  return marks === undefined || findNode(d, node) === undefined ? undefined : marks;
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
  const on = byNode(d);
  if (on.size === 0) return out;
  for (const n of everyNode(d)) {
    const marks = on.get(n.id);
    if (marks !== undefined) out.set(n.id, marks);
  }
  return out;
}

/** Every mark of the diagram's nodes, as the file writes them: each node's in the order of the slots, the nodes in the order of every node. */
export function fileMarks(d: Diagram): SlotMark[] {
  const list = d.marks;
  if (list === undefined || list.length === 0) return [];
  const last = new Map<string, SlotMark>();
  for (const m of list) last.set(JSON.stringify([m.on, m.slot]), m);
  const seen = new Set<string>();
  const out: SlotMark[] = [];
  for (const n of everyNode(d)) {
    if (seen.has(n.id)) continue;
    seen.add(n.id);
    for (const slot of MARK_SLOTS) {
      const m = last.get(JSON.stringify([n.id, slot]));
      if (m !== undefined) out.push(m);
    }
  }
  return out;
}

// --- The changes ---

/** Gives the diagram these marks, or none. */
function setMarks(d: Diagram, marks: SlotMark[]): void {
  if (marks.length === 0) delete d.marks;
  else d.marks = marks;
}

/** Puts a mark in a slot of the node `node`, over the one it held. */
export function putMark(d: Diagram, node: string, slot: MarkSlot, mark: Mark): void {
  if (findNode(d, node) === undefined) return;
  const next = slotMark(node, slot, mark);
  const marks = d.marks ?? [];
  const at = marks.findIndex((m) => m.on === node && m.slot === slot);
  setMarks(d, at < 0 ? [...marks, next] : marks.map((m, k) => (k === at ? next : m)));
}

/** Takes the mark out of a slot of the node `node`; the diagram's marks go once none is left. */
export function takeMark(d: Diagram, node: string, slot: MarkSlot): void {
  const marks = d.marks;
  if (marks === undefined || !marks.some((m) => m.on === node && m.slot === slot)) return;
  setMarks(
    d,
    marks.filter((m) => m.on !== node || m.slot !== slot),
  );
}

/** Takes every mark off the node `node`. */
export function takeMarks(d: Diagram, node: string): void {
  const marks = d.marks;
  if (marks === undefined || !marks.some((m) => m.on === node)) return;
  setMarks(
    d,
    marks.filter((m) => m.on !== node),
  );
}

/**
 * Puts the diagram's marks in the file's order of marks, each node's in the order of the slots, the nodes in the order of
 * every node; a mark on a node the diagram no longer holds goes.
 */
export function marksInFileOrder(d: Diagram): void {
  const next = fileMarks(d);
  if (next.length === (d.marks?.length ?? 0) && next.every((m, k) => m === d.marks?.[k])) return;
  setMarks(d, next);
}
