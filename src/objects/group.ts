// A group: its fields, its schema, its form in the .grafical file and the table of its operations.
// Its operations run in operations/apply/group.ts, its difference in operations/diff/group.ts
// and its rules over the whole diagram in operations/checks/groups.ts.

import { z } from "zod";
import { attribute, type Held, table } from "./file/attribute.ts";
import { EDGE_SIDES, idSuffix, nodeId, text } from "./file/fields.ts";
import type { Read } from "./file/read.ts";
import { LIKE, ownTable, STYLE_MARKS } from "./file/style-attributes.ts";
import { ID, many, one, PLACE, resettable, TEXT, words } from "./file/words.ts";
import { block, opt, ref } from "./file/write.ts";
import type { GroupTitle } from "./label.ts";
import { LABEL_PLACES, named } from "./label.ts";

/**
 * A built-in type of group (specs/decisions, "A type sets a shape and a dash, and one object cannot change them"): a type
 * the theme declares, which the operations judge with the theme they are handed.
 */
export type GroupKind = string;

/** The type a group has when it states none, drawn in the look every group starts from. It is never written. */
export const DEFAULT_GROUP_KIND: GroupKind = "group";

/** The group's attributes after its type, in the order of its block (specs/decisions, "An attribute is declared once, and its order is its block's"). */
const GROUP_FIELDS = {
  /** The group this one sits inside, drawn as a box within its box (specs/decisions, "Every layered diagram type"). */
  in: attribute({ value: nodeId, write: ref }),
  ...ownTable("group"),
  like: LIKE,
  /** The styles it marks. */
  style: STYLE_MARKS,
};

const GROUP_ATTRIBUTES = table(GROUP_FIELDS);

/** A system drawn as one box around its member nodes, which may sit in several layers (specs/decisions, "Layers unseen, groups as systems"). */
export interface Group extends Held<typeof GROUP_FIELDS> {
  id: string;
  label: string;
  /** A second, quieter part of the label, such as "write side". */
  sublabel?: string;
  /** Where its label sits. Absent: the engine seats it in the head. */
  titleAt?: GroupTitle;
  /** The kind that draws it. Absent: the default type, a solid frame. */
  kind?: GroupKind;
  /** The type it is, when an agent defined it. `kind` then holds the kind that draws it. */
  type?: string;
}

/** The built-in type that draws a group: its own, or the default when it states none. */
export function groupKind(g: Pick<Group, "kind">): GroupKind {
  return g.kind ?? DEFAULT_GROUP_KIND;
}

/** Where a region's label sits (specs/decisions, "A region's label sits at a fraction of a side"). */
export const groupTitle = z.strictObject({
  at: z.number().min(0).max(1),
  side: z.enum(EDGE_SIDES),
  place: z.enum(LABEL_PLACES),
});

export const groupSchema = z.strictObject({
  id: nodeId,
  label: text,
  sublabel: text.optional(),
  titleAt: groupTitle.optional(),
  kind: z.string().optional(),
  type: nodeId.optional(),
  ...GROUP_ATTRIBUTES.schema,
});

/** A group of a parsed file, as the model holds it. */
export function buildGroup(g: z.output<typeof groupSchema>): Group {
  const group: Group = { id: g.id, label: g.label };
  if (g.sublabel !== undefined) group.sublabel = g.sublabel;
  if (g.titleAt !== undefined) group.titleAt = g.titleAt;
  if (g.kind !== undefined && g.kind !== DEFAULT_GROUP_KIND) group.kind = g.kind;
  if (g.type !== undefined) group.type = g.type;
  GROUP_ATTRIBUTES.copy(g, group);
  return group;
}

// Groups inside groups (specs/decisions, "Layers unseen, groups as systems", "Every layered diagram type"): which groups hold a node or a group, through
// every level. A group names the group it sits in; a node names its innermost one.

/** Groups may sit inside each other this deep: a region, a network in it, a host group in that. */
export const MAX_GROUP_DEPTH = 3;

/** A group and every group around it, innermost first. Stops at a cycle or an unknown parent. */
export function groupChain(groups: readonly Group[] | undefined, id: string | undefined): string[] {
  const parent = new Map((groups ?? []).map((g) => [g.id, g.in]));
  const out: string[] = [];
  for (let at = id; at !== undefined && !out.includes(at); at = parent.get(at)) {
    out.push(at);
    if (!parent.has(at)) break;
  }
  return out;
}

/** How many levels a group and the groups inside it take: 1 with none inside it. */
export function groupHeight(groups: readonly Group[] | undefined, id: string): number {
  return 1 + Math.max(0, ...innerGroups(groups, id).map((c) => groupHeight(groups, c)));
}

/** The groups directly inside a group. */
export function innerGroups(groups: readonly Group[] | undefined, id: string): string[] {
  return (groups ?? []).filter((g) => g.in === id).map((g) => g.id);
}

/** The attribute names a group block takes in the file. */
export const GROUP_ATTRS = ["type", ...GROUP_ATTRIBUTES.names];

/** The group blocks of the file, in the diagram's order of groups. */
export function writeGroups(groups: readonly Group[] | undefined): string[] {
  return (groups ?? []).map((g) =>
    block("group", g.id, [["type", opt(g.type ?? g.kind)], ...GROUP_ATTRIBUTES.write(g)]),
  );
}

/** The groups of a file, as raw objects for the schema to check, with their labels and title places. */
export function readGroups(r: Read): Record<string, unknown>[] {
  return r.of("group").map((b) => {
    const o: Record<string, unknown> = { id: b.id };
    r.typed(b, o);
    GROUP_ATTRIBUTES.take(b, o);
    named(r, b.id as string, o);
    const title = r.labels.get(b.id as string)?.attrs;
    if (title?.has("at") === true) {
      o.titleAt = {
        at: Number(title.get("at")),
        side: title.get("side"),
        place: title.get("place"),
      };
    }
    return o;
  });
}

/** The operations on a group, by name, as the command line takes them. */
export const GROUP_OPS = {
  "group.set": many(ID, {
    label: TEXT,
    sublabel: resettable(text),
    type: resettable(nodeId),
    ...GROUP_ATTRIBUTES.words,
  }),
  "group.move": many(ID, PLACE),
  "group.copy": one(
    {
      id: ID,
      into: ID,
      label: TEXT,
      suffix: words(idSuffix),
      before: ID,
      after: ID,
      outside: z.boolean(),
    },
    ["id", "into", "label", "suffix"],
  ),
  "group.remove": many(ID, { out: z.boolean() }),
};
