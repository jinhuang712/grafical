// A group: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in operations/apply/group.ts and its difference in operations/diff/group.ts.

import { z } from "zod";
import type { OpError } from "../core/errors.ts";
import type { Diagram } from "./diagram.ts";
import {
  attribute,
  attributeFields,
  attributeNames,
  attributeWords,
  copyAttributes,
  type Held,
  takeAttributes,
  writeAttributes,
} from "./file/attribute.ts";
import { EDGE_SIDES, idSuffix, nodeId, text } from "./file/fields.ts";
import type { Read } from "./file/read.ts";
import { closest } from "./file/suggest.ts";
import { ID, many, one, PLACE, resettable, TEXT, words } from "./file/words.ts";
import { block, opt, ref } from "./file/write.ts";
import type { GroupTitle } from "./label.ts";
import { LABEL_PLACES, named } from "./label.ts";
import type { DiagramNode } from "./node.ts";
import { LIKE, ownTable, STYLE_MARKS } from "./style.ts";

/** The built-in types of a group (specs/decisions, "A type sets a shape and a dash, and one object cannot change them"). */
export const GROUP_KINDS = ["group", "boundary"] as const;
export type GroupKind = (typeof GROUP_KINDS)[number];

/** The group's attributes after its type, in the order of its block (specs/decisions, "An attribute is declared once, and its order is its block's"). */
const GROUP_FIELDS = {
  /** The group this one sits inside, drawn as a box within its box (specs/decisions, "Every layered diagram type"). */
  in: attribute({ value: nodeId, write: ref }),
  ...ownTable("group"),
  like: LIKE,
  /** The styles it marks. */
  style: STYLE_MARKS,
};

/** A system drawn as one box around its member nodes, which may sit in several layers (specs/decisions, "Layers unseen, groups as systems"). */
export interface Group extends Held<typeof GROUP_FIELDS> {
  id: string;
  label: string;
  /** A second, quieter part of the label, such as "write side". */
  sublabel?: string;
  /** Where its label sits. Absent: the engine seats it in the head. */
  titleAt?: GroupTitle;
  /** The kind that draws it. Absent: `group`, a solid frame. */
  kind?: Exclude<GroupKind, "group">;
  /** The type it is, when an agent defined it. `kind` then holds the kind that draws it. */
  type?: string;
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
  kind: z.enum(GROUP_KINDS).optional(),
  type: nodeId.optional(),
  ...attributeFields(GROUP_FIELDS),
});

/**
 * Group rules: members and inner groups name an existing group, and groups sit
 * inside each other at most three deep, with no group inside itself (specs/decisions, "Layers unseen, groups as systems", "Every layered diagram type").
 */
export function checkGroups(d: Diagram, index: number): OpError[] {
  const groups = d.groups ?? [];
  const ids = groups.map((g) => g.id);
  return [
    ...memberErrors(d, ids, index),
    ...groups.flatMap((g, gi) => nestingErrors(d, g, `groups[${gi}].in`, ids, index)),
  ];
}

/** The unknown-group errors of the nodes whose group does not exist. */
function memberErrors(d: Diagram, ids: string[], index: number): OpError[] {
  const listed = [
    ...d.layers.flatMap((l, li) =>
      l.nodes.map((n, ni) => ({ n, at: `layers[${li}].nodes[${ni}]` })),
    ),
    ...(d.nodes ?? []).map((n, ni) => ({ n, at: `nodes[${ni}]` })),
  ];
  return listed.flatMap(({ n, at }) =>
    n.group === undefined || ids.includes(n.group)
      ? []
      : [
          {
            code: "unknown-group",
            index,
            field: `${at}.group`,
            found: n.group,
            facts: { near: closest(n.group, ids) },
          },
        ],
  );
}

/** The error of a group's `in`, if any: a group that does not exist, a cycle, or groups too deep. */
function nestingErrors(
  d: Diagram,
  g: Group,
  field: string,
  ids: string[],
  index: number,
): OpError[] {
  if (g.in === undefined) return [];
  if (!ids.includes(g.in)) {
    return [
      { code: "unknown-group", index, field, found: g.in, facts: { near: closest(g.in, ids) } },
    ];
  }
  const chain = groupChain(d, g.id);
  const parent = (d.groups ?? []).find((x) => x.id === chain[chain.length - 1])?.in;
  if (parent !== undefined && chain.includes(parent)) {
    return [
      { code: "group-cycle", index, field, found: g.in, facts: { chain: [...chain, parent] } },
    ];
  }
  if (chain.length > MAX_GROUP_DEPTH) {
    return [
      {
        code: "group-too-deep",
        index,
        field,
        found: g.in,
        facts: { count: chain.length, max: MAX_GROUP_DEPTH, chain },
      },
    ];
  }
  return [];
}

/** A group of a parsed file, as the model holds it. */
export function buildGroup(g: z.output<typeof groupSchema>): Group {
  const group: Group = { id: g.id, label: g.label };
  if (g.sublabel !== undefined) group.sublabel = g.sublabel;
  if (g.titleAt !== undefined) group.titleAt = g.titleAt;
  if (g.kind !== undefined && g.kind !== "group") group.kind = g.kind;
  if (g.type !== undefined) group.type = g.type;
  copyAttributes(GROUP_FIELDS, g, group);
  return group;
}

// Groups inside groups (specs/decisions, "Layers unseen, groups as systems", "Every layered diagram type"): which groups hold a node or a group, through
// every level. A group names the group it sits in; a node names its innermost one.

/** Groups may sit inside each other this deep: a region, a network in it, a host group in that. */
export const MAX_GROUP_DEPTH = 3;

/** A group and every group around it, innermost first. Stops at a cycle or an unknown parent. */
export function groupChain(d: Diagram, id: string | undefined): string[] {
  const parent = new Map((d.groups ?? []).map((g) => [g.id, g.in]));
  const out: string[] = [];
  for (let at = id; at !== undefined && !out.includes(at); at = parent.get(at)) {
    out.push(at);
    if (!parent.has(at)) break;
  }
  return out;
}

/** Whether a node lies in a group, directly or through the groups inside it. */
export function inGroup(d: Diagram, n: DiagramNode, id: string): boolean {
  return groupChain(d, n.group).includes(id);
}

/** The nodes of a group, its own and its inner groups', in layer order, then those placed by steps. */
export function groupNodes(d: Diagram, id: string): DiagramNode[] {
  return [...d.layers.flatMap((l) => l.nodes), ...(d.nodes ?? [])].filter((n) => inGroup(d, n, id));
}

/** How many levels a group and the groups inside it take: 1 with none inside it. */
export function groupHeight(d: Diagram, id: string): number {
  return 1 + Math.max(0, ...innerGroups(d, id).map((c) => groupHeight(d, c)));
}

/** The groups directly inside a group. */
export function innerGroups(d: Diagram, id: string): string[] {
  return (d.groups ?? []).filter((g) => g.in === id).map((g) => g.id);
}

/** The attribute names a group block takes in the file. */
export const GROUP_ATTRS = ["type", ...attributeNames(GROUP_FIELDS)];

/** The group blocks of the file, in the diagram's order of groups. */
export function writeGroups(d: Diagram): string[] {
  return (d.groups ?? []).map((g) =>
    block("group", g.id, [["type", opt(g.type ?? g.kind)], ...writeAttributes(GROUP_FIELDS, g)]),
  );
}

/** The groups of a file, as raw objects for the schema to check, with their labels and title places. */
export function readGroups(r: Read): Record<string, unknown>[] {
  return r.of("group").map((b) => {
    const o: Record<string, unknown> = { id: b.id };
    r.typed(b, o);
    takeAttributes(b, GROUP_FIELDS, o);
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
    ...attributeWords(GROUP_FIELDS),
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
