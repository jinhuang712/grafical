// Where an issue lies in a parsed file: the value at a path, the name an error gives the place, and the keys the object
// there takes.

import { kebab } from "./file/write.ts";
import { ATTRS } from "./io.ts";
import { markId } from "./nodes/mark.ts";
import { orderId } from "./regions/layer.ts";
import { labelId } from "./texts/label.ts";
import { noteId } from "./texts/note.ts";

/** The value at `path` in `raw`, or nothing where the path leads nowhere. */
export function getPath(raw: unknown, path: readonly PropertyKey[]): unknown {
  let cur: unknown = raw;
  for (const key of path) {
    if (cur === null || typeof cur !== "object") return undefined;
    cur = (cur as Record<PropertyKey, unknown>)[key];
  }
  return cur;
}

/** The sort of the objects of each list of a parsed file. */
const SORT_OF: Record<string, string> = {
  types: "type",
  styles: "style",
  layers: "layer",
  groups: "group",
  lanes: "lane",
  columns: "column",
  walls: "wall",
  orders: "order",
  nodes: "node",
  edges: "edge",
  labels: "label",
  marks: "mark",
  notes: "note",
  texts: "text",
};

/** The words an ID is made from, in the objects that take none of their own: an order's, a label's, a mark's and a note's. */
interface Made {
  of?: unknown;
  on?: unknown;
  slot?: unknown;
}

/** How the file names the objects of the lists whose objects hold no ID, from what each holds and its place `k` in the list. */
const MADE_ID: Record<string, (o: Made | undefined, k: number) => string | undefined> = {
  notes: (_o, k) => noteId(k),
  orders: (o) => (typeof o?.of === "string" ? orderId(o.of) : undefined),
  labels: (o) => (typeof o?.on === "string" ? labelId(o.on) : undefined),
  marks: (o) => markId(String(o?.on), String(o?.slot)),
};

/** The ID the file gives an object of the list `list` at `k`. */
function idOf(raw: unknown, list: string, k: number): string | undefined {
  const o = getPath(raw, [list, k]) as (Made & { id?: unknown }) | undefined;
  const made = MADE_ID[list];
  if (made !== undefined) return made(o, k);
  return typeof o?.id === "string" ? o.id : undefined;
}

/**
 * A place of a parsed file as a refusal names it, by the object's sort and ID and the attribute's name in the file
 * (DECISIONS.md, "The file and the model in the code are one thing in two forms"): `node db.type`, `node db` for
 * the object itself, `label api-label.text` for a label's word and `label api-label.color` for its look,
 * `mark db-left.text` for a mark, and `diagram.title` for the diagram's own attributes.
 */
export function fileField(raw: unknown, path: readonly PropertyKey[]): string {
  const [list, k, field] = path;
  if (typeof list !== "string") return "";
  const sort = SORT_OF[list];
  if (sort === undefined) return diagramField(list, k);
  if (typeof k !== "number") return list;
  const id = idOf(raw, list, k);
  const named = id === undefined ? sort : `${sort} ${id}`;
  if (typeof field !== "string" || field === "id") return named;
  return `${named}.${kebab(field)}`;
}

/** An attribute of the diagram's own block, or of its legend's, which have no ID. */
function diagramField(key: string, sub: PropertyKey | undefined): string {
  if (key === "legend") return typeof sub === "string" ? `legend.${kebab(sub)}` : "legend";
  return `diagram.${kebab(key)}`;
}

/** The set of known keys of the object at `path`, found by its shape: an operation's or a diagram's object's. */
export function knownKeys(raw: unknown, path: readonly PropertyKey[]): readonly string[] {
  const op = (raw as { op?: unknown } | null)?.op;
  const opKeys = typeof op === "string" ? (OP_KEYS[op] ?? []) : undefined;
  if (path.length === 0 && opKeys !== undefined) return opKeys;
  return blockAttrs(path) ?? opKeys ?? [];
}

/** The attributes the block of the diagram's object at `path` takes, or nothing where the path is no object's. */
function blockAttrs(path: readonly PropertyKey[]): readonly string[] | undefined {
  const [list, k] = path;
  if (path.length === 0) return ATTRS.diagram;
  if (path.length === 1 && list === "legend") return ATTRS.legend;
  if (path.length !== 2 || typeof list !== "string" || typeof k !== "number") return undefined;
  const sort = SORT_OF[list];
  return sort === undefined ? undefined : ATTRS[sort];
}

// Filled in by ops.ts, so that an unknown field in an operation lists the right fields.
export const OP_KEYS: Record<string, string[]> = {};
