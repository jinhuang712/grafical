// The groups the nodes and groups sit in (specs/decisions, "Layers unseen, groups as systems", "Every layered diagram
// type"), checked over the whole diagram.

import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { among } from "../../objects/members.ts";
import { NODE_ATTRIBUTES } from "../../objects/nodes/node.ts";
import { everyNode } from "../../objects/places.ts";
import {
  GROUP_ATTRIBUTES,
  type Group,
  groupChain,
  MAX_GROUP_DEPTH,
} from "../../objects/regions/group.ts";

/**
 * Group rules: members and inner groups name an existing group, and groups sit
 * inside each other at most three deep, with no group inside itself (specs/decisions, "Layers unseen, groups as systems", "Every layered diagram type").
 */
export function checkGroups(d: Diagram, index: number): OpError[] {
  const groups = d.groups ?? [];
  return [...memberErrors(d, index), ...groups.flatMap((g) => nestingErrors(d, g, index))];
}

/** The unknown-group errors of the nodes whose group does not exist. */
function memberErrors(d: Diagram, index: number): OpError[] {
  return everyNode(d).flatMap((n) =>
    NODE_ATTRIBUTES.unknown({ group: n.group }, among(d), index, (f) => `node ${n.id}.${f}`),
  );
}

/** The error of a group's `in`, if any: a group that does not exist, a cycle, or groups too deep. */
function nestingErrors(d: Diagram, g: Group, index: number): OpError[] {
  if (g.in === undefined) return [];
  const field = `group ${g.id}.in`;
  const unknown = GROUP_ATTRIBUTES.unknown(
    { in: g.in },
    among(d),
    index,
    (f) => `group ${g.id}.${f}`,
  );
  if (unknown.length > 0) return unknown;
  const chain = groupChain(d.groups, g.id);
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
