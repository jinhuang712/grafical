// The labels of the diagram (specs/decisions, "A sort's file reads no other sort, and what links two sorts lies with the
// whole diagram"): what the `<label>` block on an edge or a region says, and the changes that set it or take it off.
// A diagram holds its labels as the file does (specs/decisions, "The file and the model in the code are one thing in
// two forms"): each is an object of its own that names what it is on, in the file's order of labels. Every question
// about a label, and every change of one, asks here and nowhere else. A question hands out a value for reading: a
// change is asked for by name, and it gives the diagram a new list, so that a list handed out before stays as it
// was. A label counts only while what it is on is in the diagram. A node's text is no label: a node writes it in its
// own block.

import type { Diagram } from "./diagram.ts";
import {
  type GroupTitle,
  LABEL_ATTRIBUTES,
  LABEL_WORDS,
  type Label,
  type LabelledSort,
  saysAnything,
} from "./texts/label.ts";

/**
 * A change of a label: each word it names is set, or taken off when it names it as undefined, and each word it does
 * not name stays. A word the owner's sort does not hold is passed over. A group's at, side and place go together.
 */
export type LabelChange = { [K in Exclude<keyof Label, "on">]?: Label[K] | undefined };

/** The words of a label each sort holds. A group's at, side and place are its place, set together. */
const WORDS: Record<LabelledSort, readonly (keyof Label)[]> = {
  edge: ["text", "seat", "align", "style", ...LABEL_ATTRIBUTES.own],
  layer: ["text", "at"],
  group: ["text", "sublabel"],
  lane: ["text", "align", "at"],
  column: ["text", "at"],
  wall: ["text", "align"],
};

/** The list of the diagram that holds the objects of each sort, in the order an ID is looked for. */
const LISTS = {
  edge: "edges",
  layer: "layers",
  group: "groups",
  lane: "lanes",
  column: "columns",
  wall: "walls",
} as const satisfies Record<LabelledSort, keyof Diagram>;

/** The objects of a sort that a label may be on. */
const listOf = (d: Diagram, sort: LabelledSort): readonly { id: string }[] =>
  (d[LISTS[sort]] as readonly { id: string }[] | undefined) ?? [];

/** The sort of the object `id` a label may be on, or nothing. */
function sortOf(d: Diagram, id: string): LabelledSort | undefined {
  return (Object.keys(LISTS) as LabelledSort[]).find((sort) =>
    listOf(d, sort).some((x) => x.id === id),
  );
}

/** The sorts in the file's order of labels: layers, groups, lanes, columns, walls, edges. */
const FILE_ORDER: readonly LabelledSort[] = ["layer", "group", "lane", "column", "wall", "edge"];

/** The index of each list of labels, made once: it holds while the list does, since a change gives a new list. */
const INDEXES = new WeakMap<readonly Label[], Map<string, Label>>();

const NO_LABELS: ReadonlyMap<string, Label> = new Map();

/** The diagram's labels by what each is on. */
function byOn(d: Diagram): ReadonlyMap<string, Label> {
  const labels = d.labels;
  if (labels === undefined || labels.length === 0) return NO_LABELS;
  const known = INDEXES.get(labels);
  if (known !== undefined) return known;
  const made = new Map(labels.map((l) => [l.on, l]));
  INDEXES.set(labels, made);
  return made;
}

/** A value as a label keeps it: a list or a look of its own, so that the caller's is not shared. */
function kept(v: unknown): unknown {
  if (Array.isArray(v)) return [...v];
  return typeof v === "object" && v !== null ? { ...v } : v;
}

/** A label with its words in the order of its block. */
function inOrder(words: Record<string, unknown>): Label {
  const out: Record<string, unknown> = { on: words.on };
  for (const w of LABEL_WORDS) if (words[w] !== undefined) out[w] = words[w];
  return out as unknown as Label;
}

/** The label `was` with a change made, for an object of the sort `sort`, or nothing when it says nothing then. */
function changed(was: Label, sort: LabelledSort, change: LabelChange): Label | undefined {
  const words: Record<string, unknown> = { ...was };
  for (const word of WORDS[sort]) {
    if (!Object.hasOwn(change, word)) continue;
    words[word] = kept((change as Record<string, unknown>)[word]);
  }
  if (sort === "group" && ["at", "side", "place"].some((w) => Object.hasOwn(change, w))) {
    const placed = change.at !== undefined;
    words.at = change.at;
    words.side = placed ? change.side : undefined;
    words.place = placed ? change.place : undefined;
  }
  const label = inOrder(words);
  return saysAnything(label) ? label : undefined;
}

/** Gives the label on `id` this value, or takes it off with undefined. The other labels stay. */
function put(d: Diagram, id: string, label: Label | undefined): void {
  const labels = d.labels ?? [];
  const at = labels.findIndex((l) => l.on === id);
  const next = labels.filter((l) => l.on !== id);
  if (label !== undefined) next.splice(at < 0 ? next.length : at, 0, label);
  if (next.length === 0) delete d.labels;
  else d.labels = next;
}

// --- The questions ---

/** The label on the edge or the region `id`, or nothing when it has none or the diagram has no such object. */
export function labelOf(d: Diagram, id: string): Label | undefined {
  const label = byOn(d).get(id);
  return label === undefined || sortOf(d, id) === undefined ? undefined : label;
}

/** Every label of the diagram, by the id of its edge or region, in the file's order of labels: asked once, outside a loop. */
export function labelsOf(d: Diagram): ReadonlyMap<string, Label> {
  const on = byOn(d);
  const out = new Map<string, Label>();
  if (on.size === 0) return out;
  for (const sort of FILE_ORDER) {
    for (const { id } of listOf(d, sort)) {
      const label = on.get(id);
      if (label !== undefined) out.set(id, label);
    }
  }
  return out;
}

/** Where a group's label sits, as one place, or nothing when the label states none. */
export function titleOf(label: Label | undefined): GroupTitle | undefined {
  if (label?.at === undefined || label.side === undefined || label.place === undefined) {
    return undefined;
  }
  return { at: label.at, side: label.side, place: label.place };
}

/**
 * An object with what its label holds of its attributes, its words and its second line, under the names its sort's
 * table gives them, so that the table says and compares them with the rest.
 */
export function andLabel<O extends object>(
  o: O,
  label: Label | undefined,
): O & { text?: string | undefined; sublabel?: string | undefined } {
  return { ...o, text: label?.text, sublabel: label?.sublabel };
}

/** A label's words as a change that gives another object the same label. */
export function wordsOf(label: Label): LabelChange {
  const { on: _on, ...words } = label;
  return words as LabelChange;
}

// --- The changes ---

/** Changes the label on the edge or the region `id`, which a change of its text puts on when it has none. */
export function setLabel(d: Diagram, id: string, change: LabelChange): void {
  const sort = sortOf(d, id);
  if (sort === undefined) return;
  put(d, id, changed(byOn(d).get(id) ?? { on: id }, sort, change));
}

/**
 * Takes the label off the edge or the region `id`, with every word of it. A group and a lane keep theirs: their sort
 * must have one.
 */
export function takeLabel(d: Diagram, id: string): void {
  const sort = sortOf(d, id);
  if (sort === undefined || sort === "group" || sort === "lane") return;
  put(d, id, undefined);
}

/**
 * Puts the diagram's labels in the file's order of labels, those of the layers top to bottom, then of the groups,
 * lanes, columns, walls and edges, each in its list's order; a label on nothing the diagram holds goes.
 */
export function labelsInFileOrder(d: Diagram): void {
  const next = [...labelsOf(d).values()];
  if (next.length === (d.labels?.length ?? 0) && next.every((l, k) => l === d.labels?.[k])) return;
  if (next.length === 0) delete d.labels;
  else d.labels = next;
}

// --- The derived diagrams ---

/**
 * A diagram like `d` whose edge or region `id` has its label changed: its list of labels is new, and `d` is not
 * changed. `d` itself when it has no such object.
 */
export function withLabel(d: Diagram, id: string, change: LabelChange): Diagram {
  if (sortOf(d, id) === undefined) return d;
  const out = { ...d };
  setLabel(out, id, change);
  return out;
}
