// A group: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in apply/group.ts and its difference in diff/group.ts.

import { z } from "zod";
import type { OpError } from "../../errors.ts";
import { EDGE_SIDES, idSuffix, nodeId, styleNames, text } from "../fields.ts";
import { type Read, styles, take } from "../file/read.ts";
import { block, marks, opt } from "../file/write.ts";
import { closest } from "../suggest.ts";
import { ID, LIKE_NODE, many, one, PLACE, resettable, STYLE, TEXT, words } from "../words.ts";
import type { Diagram } from "./diagram.ts";
import type { GroupTitle } from "./label.ts";
import { LABEL_PLACES, named } from "./label.ts";
import type { DiagramNode } from "./node.ts";
import type { Own } from "./style.ts";
import { copyOwn, own, ownAttrs, ownFields, ownWords, takeOwn } from "./style.ts";

/** The built-in types of a group (specs/decisions, "A type sets a shape and a dash, and one object cannot change them"). */
export const GROUP_KINDS = ["group", "boundary"] as const;
export type GroupKind = (typeof GROUP_KINDS)[number];

/** A system drawn as one node around its member nodes, which may sit in several layers (specs/decisions, "Layers unseen, groups as systems"). */
export interface Group extends Own<"group"> {
  id: string;
  label: string;
  /** A second, quieter part of the label, such as "write side". */
  sublabel?: string;
  /** The group this one sits inside, drawn as a node within its node (specs/decisions, "Every layered diagram type"). */
  in?: string;
  /** Where its label sits. Absent: the engine seats it in the head. */
  titleAt?: GroupTitle;
  /** The kind that draws it. Absent: `group`, a solid frame. */
  kind?: Exclude<GroupKind, "group">;
  /** The type it is, when an agent defined it. `kind` then holds the kind that draws it. */
  type?: string;
  /** The object of its own sort whose look it follows (specs/decisions, "`like` follows an object's look and nothing else"). */
  like?: string;
  /** The styles it marks. */
  style?: string[];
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
  in: nodeId.optional(),
  titleAt: groupTitle.optional(),
  kind: z.enum(GROUP_KINDS).optional(),
  type: nodeId.optional(),
  ...ownFields("group"),
  like: nodeId.optional(),
  style: styleNames,
});

/**
 * Group rules: members and inner groups name an existing group, and groups sit
 * inside each other at most three deep, with no group inside itself (specs/decisions, "Layers unseen, groups as systems", "Every layered diagram type").
 */
export function checkGroups(d: Diagram, index: number): OpError[] {
  const errors: OpError[] = [];
  const groups = d.groups ?? [];
  const ids = groups.map((g) => g.id);
  const listed = [
    ...d.layers.flatMap((l, li) =>
      l.nodes.map((n, ni) => ({ n, at: `layers[${li}].nodes[${ni}]` })),
    ),
    ...(d.nodes ?? []).map((n, ni) => ({ n, at: `nodes[${ni}]` })),
  ];
  for (const { n, at } of listed) {
    if (n.group === undefined || ids.includes(n.group)) continue;
    errors.push({
      code: "unknown-group",
      index,
      field: `${at}.group`,
      found: n.group,
      facts: { near: closest(n.group, ids) },
    });
  }
  groups.forEach((g, gi) => {
    if (g.in === undefined) return;
    if (!ids.includes(g.in)) {
      errors.push({
        code: "unknown-group",
        index,
        field: `groups[${gi}].in`,
        found: g.in,
        facts: { near: closest(g.in, ids) },
      });
      return;
    }
    const chain = groupChain(d, g.id);
    const parent = groups.find((x) => x.id === chain[chain.length - 1])?.in;
    if (parent !== undefined && chain.includes(parent)) {
      errors.push({
        code: "group-cycle",
        index,
        field: `groups[${gi}].in`,
        found: g.in,
        facts: { chain: [...chain, parent] },
      });
    } else if (chain.length > MAX_GROUP_DEPTH) {
      errors.push({
        code: "group-too-deep",
        index,
        field: `groups[${gi}].in`,
        found: g.in,
        facts: { count: chain.length, max: MAX_GROUP_DEPTH, chain },
      });
    }
  });
  return errors;
}

/** A group of a parsed file, as the model holds it. */
export function buildGroup(g: z.output<typeof groupSchema>): Group {
  const group: Group = { id: g.id, label: g.label };
  if (g.sublabel !== undefined) group.sublabel = g.sublabel;
  if (g.in !== undefined) group.in = g.in;
  if (g.titleAt !== undefined) group.titleAt = g.titleAt;
  if (g.kind !== undefined && g.kind !== "group") group.kind = g.kind;
  if (g.type !== undefined) group.type = g.type;
  copyOwn("group", g, group);
  if (g.like !== undefined) group.like = g.like;
  if (g.style !== undefined) group.style = [...g.style];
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

export const GROUP_ATTRS = ["type", "in", "like", "style", ...ownAttrs("group")];

export function writeGroups(d: Diagram): string[] {
  return (d.groups ?? []).map((g) =>
    block("group", g.id, [
      ["type", opt(g.type ?? g.kind)],
      ["in", opt(g.in)],
      ...own("group", g),
      ["like", opt(g.like)],
      ["style", marks(g.style)],
    ]),
  );
}

export function readGroups(r: Read): Record<string, unknown>[] {
  return r.of("group").map((b) => {
    const o: Record<string, unknown> = { id: b.id };
    r.typed(b, o);
    take(b, { in: "in", like: "like" }, o);
    takeOwn(b, "group", o);
    styles(b, o);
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
    in: resettable(nodeId),
    style: STYLE,
    like: LIKE_NODE,
    ...ownWords("group"),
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
