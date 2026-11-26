// A wall: its fields, its schema, its form in the .grafical file and the table of its operations.
// Its operations run in operations/apply/wall.ts, its difference in operations/diff/wall.ts
// and its rules over the whole diagram in operations/checks/walls.ts.

import { z } from "zod";
import type { Diagram } from "./diagram.ts";
import { attribute, type Held, table } from "./file/attribute.ts";
import { nodeId, text } from "./file/fields.ts";
import { list, type Read } from "./file/read.ts";
import { ID, many, resettable, words } from "./file/words.ts";
import { block, quote, ref } from "./file/write.ts";
import type { LabelAlign } from "./label.ts";
import { LABEL_ALIGNS, named } from "./label.ts";

/** The wall's attributes after its id and its two sides, in the order of its block (specs/decisions, "An attribute is declared once, and its order is its block's"). */
const WALL_FIELDS = {
  /** Edges, nodes and groups the wall lets through. */
  allow: attribute({
    value: z.array(z.string().min(1)).min(1),
    words: words(z.string(), { list: true, reset: true }),
    write: (v) => v.map(quote),
    read: list,
  }),
};

const WALL_ATTRIBUTES = table(WALL_FIELDS);

/**
 * A wall (specs/decisions, "Walls as space"): empty space between two sides, each a list of nodes and groups. An edge
 * from one side to the other crosses it only where `allow` names the edge, or a node or
 * group at one of its ends.
 */
export interface Wall extends Held<typeof WALL_FIELDS> {
  id: string;
  between: string[];
  and: string[];
  /** Drawn as a dashed line through the wall's middle, with these words at its start. Absent: invisible. */
  label?: string;
  /** Absent: centred. */
  labelAlign?: LabelAlign;
}

/** Empty space between two sides (specs/decisions, "Walls as space"): nodes and groups; it lets through edges, nodes and groups. */
export const wallSchema = z.strictObject({
  id: nodeId,
  between: z.array(nodeId).min(1),
  and: z.array(nodeId).min(1),
  label: text.optional(),
  labelAlign: z.enum(LABEL_ALIGNS).optional(),
  ...WALL_ATTRIBUTES.schema,
});

/** A wall of a parsed file, as the model holds it. */
export function buildWall(x: z.output<typeof wallSchema>): Wall {
  const wall: Wall = { id: x.id, between: [...x.between], and: [...x.and] };
  if (x.label !== undefined) wall.label = x.label;
  if (x.labelAlign !== undefined) wall.labelAlign = x.labelAlign;
  WALL_ATTRIBUTES.copy(x, wall);
  return wall;
}

/**
 * After an operation removed nodes, groups or edges, the walls forget them. A wall left
 * with an empty side goes too. Returns the walls changed or removed.
 */
export function pruneWalls(d: Diagram, gone: ReadonlySet<string>): string[] {
  if (gone.size === 0 || d.walls === undefined) return [];
  const touched: string[] = [];
  const kept = [];
  for (const w of d.walls) {
    const { changed, wall } = pruneWall(w, gone);
    if (changed) touched.push(w.id);
    if (wall !== undefined) kept.push(wall);
  }
  if (kept.length > 0) d.walls = kept;
  else delete d.walls;
  return touched;
}

/** One wall without the gone ids: whether it changed, and the wall, or undefined when a side is left empty. */
function pruneWall(w: Wall, gone: ReadonlySet<string>): { changed: boolean; wall?: Wall } {
  const keep = (ids: string[]) => ids.filter((id) => !gone.has(id));
  const between = keep(w.between);
  const and = keep(w.and);
  const allow = keep(w.allow ?? []);
  const changed =
    between.length !== w.between.length ||
    and.length !== w.and.length ||
    allow.length !== (w.allow ?? []).length;
  if (between.length === 0 || and.length === 0) return { changed };
  const wall: Wall = { ...w, between, and };
  if (allow.length > 0) wall.allow = allow;
  else delete wall.allow;
  return { changed, wall };
}

/** The attribute names a wall block takes in the file. */
export const WALL_ATTRS = ["between", "and", ...WALL_ATTRIBUTES.names];

/** The file blocks of the diagram's walls. */
export function writeWalls(d: Diagram): string[] {
  return (d.walls ?? []).map((w) =>
    block("wall", w.id, [
      ["between", w.between.map(ref)],
      ["and", w.and.map(ref)],
      ...WALL_ATTRIBUTES.write(w),
    ]),
  );
}

/** The walls of a file, as raw objects for the schema to check. */
export function readWalls(r: Read): Record<string, unknown>[] {
  return r.of("wall").map((b) => {
    const o: Record<string, unknown> = {
      id: b.id,
      between: list(b.attrs.get("between")),
      and: list(b.attrs.get("and")),
    };
    WALL_ATTRIBUTES.take(b, o);
    named(r, b.id as string, o);
    return o;
  });
}

/** The operations on a wall, by name, as the command line takes them. */
export const WALL_OPS = {
  "wall.set": many(ID, {
    between: words(nodeId, { list: true }),
    and: words(nodeId, { list: true }),
    ...WALL_ATTRIBUTES.words,
    label: resettable(text),
  }),
  "wall.remove": many(ID, {}),
};
