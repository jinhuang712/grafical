// The labels of the diagram (specs/decisions, "A sort's file reads no other sort, and what links two sorts lies with the
// whole diagram"): what the `<label>` block on an edge or a region says, and the changes that set it or take it off.
// The file holds a label as a block of its own that names its object, so every question about a label, and every
// change of one, asks here and nowhere else, which is what lets the model in memory hold it as the file does. A
// question hands out a value for reading in the label's own words: a change is asked for by name. A node's text is
// no label: a node writes it in its own block.

import type { Column } from "./column.ts";
import type { Diagram } from "./diagram.ts";
import type { Edge } from "./edge.ts";
import type { EdgeSide, LabelAlign } from "./file/fields.ts";
import type { Own } from "./file/style-attributes.ts";
import type { Group } from "./group.ts";
import type { GroupTitle, LabelPlace } from "./label.ts";
import type { Lane } from "./lane.ts";
import type { Layer } from "./layer.ts";
import type { Wall } from "./wall.ts";

/**
 * A label, in the words of its block. Each sort's label holds only some of them: an edge's its text, align, seat,
 * style and look · a layer's and a column's its text and at · a lane's its text, align and at · a wall's its text and
 * align · a group's its text, sublabel, and at, side and place together. A block may state no text, and then holds
 * only its other words, which the file does not write.
 */
export interface Label {
  readonly text?: string;
  /** A group's second line. */
  readonly sublabel?: string;
  /** How its lines line up. */
  readonly align?: LabelAlign;
  /** The fraction along a layer's, a lane's or a column's head, or along the side of a group. */
  readonly at?: number;
  /** The side of a group it sits on. */
  readonly side?: EdgeSide;
  /** Whether it sits inside or outside that side. */
  readonly place?: LabelPlace;
  /** An edge's label sits beside its line. Absent: on it. */
  readonly seat?: "beside";
  /** The styles an edge's label marks. */
  readonly style?: readonly string[];
  /** The look an edge's label holds itself, over the styles it marks. */
  readonly look?: Readonly<Own<"label">>;
}

/**
 * A change of a label: each word it names is set, or taken off when it names it as undefined, and each word it does
 * not name stays. A word the owner's sort does not hold is passed over. A group's at, side and place go together.
 */
export type LabelChange = { text?: string } & {
  [K in Exclude<keyof Label, "text">]?: Label[K] | undefined;
};

/** The objects a label may be on, by their sort. */
interface Owners {
  edge: Edge;
  layer: Layer;
  group: Group;
  lane: Lane;
  column: Column;
  wall: Wall;
}

type Sort = keyof Owners;

/** An object a label may be on, with its sort. */
type Owner = { [S in Sort]: { sort: S; o: Owners[S] } }[Sort];

/** The words of a label as its owner's fields, in the order a change sets them. A group's place is its `titleAt`. */
const FIELDS = {
  edge: {
    text: "label",
    align: "labelAlign",
    seat: "seat",
    style: "labelStyle",
    look: "labelLook",
  } satisfies Partial<Record<keyof Label, keyof Edge>>,
  layer: { text: "label", at: "labelAt" } satisfies Partial<Record<keyof Label, keyof Layer>>,
  group: { text: "label", sublabel: "sublabel" } satisfies Partial<
    Record<keyof Label, keyof Group>
  >,
  lane: { text: "label", align: "labelAlign", at: "labelAt" } satisfies Partial<
    Record<keyof Label, keyof Lane>
  >,
  column: { text: "label", at: "labelAt" } satisfies Partial<Record<keyof Label, keyof Column>>,
  wall: { text: "label", align: "labelAlign" } satisfies Partial<Record<keyof Label, keyof Wall>>,
} as const;

/** The list of the diagram that holds the objects of each sort. */
const LISTS = {
  edge: "edges",
  layer: "layers",
  group: "groups",
  lane: "lanes",
  column: "columns",
  wall: "walls",
} as const satisfies Record<Sort, keyof Diagram>;

/** The object `id` a label may be on, with its sort, or nothing. */
function ownerOf(d: Diagram, id: string): Owner | undefined {
  for (const sort of Object.keys(LISTS) as Sort[]) {
    const list = d[LISTS[sort]] as readonly { id: string }[] | undefined;
    const o = list?.find((x) => x.id === id);
    if (o !== undefined) return { sort, o } as Owner;
  }
  return undefined;
}

/** Every object a label may be on, in the file's order of labels: layers, groups, lanes, columns, walls, edges. */
function owners(d: Diagram): Owner[] {
  return [
    ...d.layers.map((o): Owner => ({ sort: "layer", o })),
    ...(d.groups ?? []).map((o): Owner => ({ sort: "group", o })),
    ...(d.lanes ?? []).map((o): Owner => ({ sort: "lane", o })),
    ...(d.columns ?? []).map((o): Owner => ({ sort: "column", o })),
    ...(d.walls ?? []).map((o): Owner => ({ sort: "wall", o })),
    ...d.edges.map((o): Owner => ({ sort: "edge", o })),
  ];
}

/** An owner's fields, by name. */
const fieldsOf = (owner: Owner) => owner.o as unknown as Record<string, unknown>;

/** The label an owner holds, or nothing when it holds no word of one. */
function read(owner: Owner): Label | undefined {
  const o = fieldsOf(owner);
  const out: Record<string, unknown> = {};
  for (const [word, field] of Object.entries(FIELDS[owner.sort])) {
    if (o[field] !== undefined) out[word] = o[field];
  }
  if (owner.sort === "group" && owner.o.titleAt !== undefined) {
    const { at, side, place } = owner.o.titleAt;
    Object.assign(out, { at, side, place });
  }
  return Object.keys(out).length === 0 ? undefined : (out as Label);
}

/** A value as the owner keeps it: a list or a look of its own, so that the caller's is not shared. */
function kept(v: unknown): unknown {
  if (Array.isArray(v)) return [...v];
  return typeof v === "object" && v !== null ? { ...v } : v;
}

/** Makes a change on the owner itself. */
function write(owner: Owner, change: LabelChange): void {
  const o = fieldsOf(owner);
  for (const [word, field] of Object.entries(FIELDS[owner.sort])) {
    if (!Object.hasOwn(change, word)) continue;
    const v = (change as Record<string, unknown>)[word];
    if (v === undefined) delete o[field];
    else o[field] = kept(v);
  }
  if (owner.sort !== "group") return;
  if (!["at", "side", "place"].some((w) => Object.hasOwn(change, w))) return;
  if (change.at === undefined) delete owner.o.titleAt;
  else owner.o.titleAt = { at: change.at, side: change.side, place: change.place } as GroupTitle;
}

// --- The questions ---

/** The label on the edge or the region `id`, or nothing when it has none or the diagram has no such object. */
export function labelOf(d: Diagram, id: string): Label | undefined {
  const owner = ownerOf(d, id);
  return owner === undefined ? undefined : read(owner);
}

/** Every label of the diagram, by the id of its edge or region: asked once, outside a loop over edges or regions. */
export function labelsOf(d: Diagram): ReadonlyMap<string, Label> {
  const out = new Map<string, Label>();
  for (const owner of owners(d)) {
    const label = read(owner);
    if (label !== undefined) out.set(owner.o.id, label);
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

// --- The changes ---

/** Changes the label on the edge or the region `id`, which a change of its text puts on when it has none. */
export function setLabel(d: Diagram, id: string, change: LabelChange): void {
  const owner = ownerOf(d, id);
  if (owner !== undefined) write(owner, change);
}

/**
 * Takes the label off the edge or the region `id`, with every word of it. A group and a lane keep theirs: their sort
 * must have one.
 */
export function takeLabel(d: Diagram, id: string): void {
  const owner = ownerOf(d, id);
  if (owner === undefined || owner.sort === "group" || owner.sort === "lane") return;
  const o = fieldsOf(owner);
  for (const field of Object.values(FIELDS[owner.sort])) delete o[field];
}

// --- The new and the derived objects ---

/** What `labelled` makes: a group or a lane, or a layer before it is given its nodes. */
interface Born {
  group: Group;
  lane: Lane;
  layer: Omit<Layer, "nodes">;
}

/**
 * A new group, lane or layer with the id `id` and this label, which the caller gives its other facts and puts in a
 * diagram: its label comes first after its id, as a new object of these sorts holds it.
 */
export function labelled<S extends keyof Born>(
  sort: S,
  id: string,
  label: LabelChange & { text: string },
): Born[S] {
  const o = { id };
  write({ sort, o } as unknown as Owner, label);
  return o as Born[S];
}

/** A diagram like `d` whose edge or region `id` has its label changed: that object is a copy, and `d` is not changed. */
export function withLabel(d: Diagram, id: string, change: LabelChange): Diagram {
  const owner = ownerOf(d, id);
  if (owner === undefined) return d;
  const copy = { sort: owner.sort, o: { ...owner.o } } as Owner;
  write(copy, change);
  const list = d[LISTS[owner.sort]] as readonly unknown[] | undefined;
  return { ...d, [LISTS[owner.sort]]: list?.map((x) => (x === owner.o ? copy.o : x)) };
}
