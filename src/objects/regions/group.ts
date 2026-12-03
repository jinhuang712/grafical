// A group: its fields, its schema, its form in the .grafical file and the table of its operations.
// Its operations run in operations/apply/group.ts, its difference in operations/diff/group.ts
// and its rules over the whole diagram in operations/checks/groups.ts.

import { z } from "zod";
import { attribute, type Held, reference, table } from "../file/attribute.ts";
import { idSuffix, nodeId, text } from "../file/fields.ts";
import { labelText } from "../file/label-text.ts";
import type { Read } from "../file/read.ts";
import { likeOf, OWN_LOOK, OWN_MARGINS, STYLE_MARKS } from "../file/style-attributes.ts";
import { ID, many, one, PLACE, resettable, TEXT, words } from "../file/words.ts";
import { block, ref } from "../file/write.ts";

/**
 * A built-in type of group (specs/decisions, "A type sets a shape and a dash, and one object cannot change them"): a type
 * the theme declares, which the operations judge with the theme they are handed.
 */
export type GroupKind = string;

/** The type a group has when it states none, drawn in the look every group starts from. It is never written. */
export const DEFAULT_GROUP_KIND: GroupKind = "group";

/**
 * The group's attributes, in the order of its block (specs/decisions, "An attribute is declared once, and its order is
 * its block's"), after its label's words, which the head of its line in `show` says with its type.
 */
const GROUP_FIELDS = {
  /** Its label's words, which it cannot be without. */
  text: {
    ...labelText("the name, short, as a reader would say it", { reset: false }),
    head: "quoted" as const,
  },
  /** A second, quieter part of its label. */
  sublabel: {
    ...attribute({
      value: text,
      head: "sub",
      help: { words: "text", about: "a second, quieter part of the label; - clears it" },
    }),
    label: true as const,
  },
  /**
   * The type it is: a built-in type or one of the diagram's own. Absent: the default type, a solid frame, which a diff
   * names.
   */
  type: attribute({
    value: z.string(),
    words: resettable(nodeId),
    write: ref,
    none: DEFAULT_GROUP_KIND,
    head: "flag",
    help: { words: "type", about: "group, boundary or one of your own; - its built-in type" },
  }),
  /** The group this one sits inside, drawn as a box within its box (specs/decisions, "Every layered diagram type"). */
  in: reference({ to: ["group"], about: "the group it sits inside; - none", member: true }),
  ...OWN_LOOK,
  ...OWN_MARGINS,
  like: likeOf("group"),
  /** The styles it marks. */
  style: STYLE_MARKS,
};

/** The group's attributes with all that comes from them. */
export const GROUP_ATTRIBUTES = table(GROUP_FIELDS);

/** A system drawn as one box around its member nodes, which may sit in several layers (specs/decisions, "Layers unseen, groups as systems"). */
export interface Group extends Held<typeof GROUP_FIELDS> {
  id: string;
}

/** A group's type: its own, or the default when it states none. */
export function groupType(g: Pick<Group, "type">): string {
  return g.type ?? DEFAULT_GROUP_KIND;
}

export const groupSchema = z.strictObject({
  id: nodeId,
  ...GROUP_ATTRIBUTES.schema,
});

/** A group of a parsed file, as the model holds it. */
export function buildGroup(g: z.output<typeof groupSchema>): Group {
  const group: Group = { id: g.id };
  GROUP_ATTRIBUTES.copy(g, group);
  // The default type is never held.
  if (group.type === DEFAULT_GROUP_KIND) delete group.type;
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
export const GROUP_ATTRS = GROUP_ATTRIBUTES.names;

/** The group blocks of the file, in the diagram's order of groups. */
export function writeGroups(groups: readonly Group[] | undefined): string[] {
  return (groups ?? []).map((g) => block("group", g.id, GROUP_ATTRIBUTES.write(g)));
}

/** The groups of a file, as raw objects for the schema to check. */
export function readGroups(r: Read): Record<string, unknown>[] {
  return r.of("group").map((b) => {
    const o: Record<string, unknown> = { id: b.id };
    GROUP_ATTRIBUTES.take(b, o);
    return o;
  });
}

/** The operations on a group, by name, as the command line takes them. */
export const GROUP_OPS = {
  "group.set": many(ID, GROUP_ATTRIBUTES.words),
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
