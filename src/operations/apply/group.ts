// The changes of groups (DECISIONS.md, "Every layered diagram type"): `group --set` adds a group, sets its words, its
// type, its looks and the group it sits in, and groups join, leave and are removed. Where groups go is in group-move.ts.

import type { OpError } from "../../core/errors.ts";
import { builtInType } from "../../objects/classes/type.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { RESET } from "../../objects/file/words.ts";
import { setLabel } from "../../objects/labels.ts";
import { among } from "../../objects/members.ts";
import { everyNode, findNode } from "../../objects/places.ts";
import {
  DEFAULT_GROUP_KIND,
  GROUP_ATTRIBUTES,
  type Group,
  groupChain,
  groupHeight,
  innerGroups,
  MAX_GROUP_DEPTH,
} from "../../objects/regions/group.ts";
import { groupTypes } from "../../theme/paint.ts";
import type { OpOf } from "../ops.ts";
import { isGroup, missingNodes, paintOf, unknownGroup, unknownType } from "./find.ts";
import { likeCycle } from "./like.ts";
import {
  dupError,
  firstRefusal,
  missingField,
  optional,
  orNone,
  type Run,
  type State,
  settled,
  touch,
} from "./shared.ts";
import { styleOf } from "./style.ts";

/** Puts nodes in a group, or takes them out of every group. */
function setGroup(s: State, ids: readonly string[], group: string | undefined) {
  for (const id of ids) {
    const n = findNode(s.d, id)?.node;
    if (n === undefined || n.group === group) continue;
    if (group === undefined) delete n.group;
    else n.group = group;
    touch(s, n.id);
  }
}

/** Sets the group a group sits in, or takes it out of every group. */
function setParent(s: State, id: string, parent: string | undefined) {
  const g = s.d.groups?.find((x) => x.id === id);
  if (g === undefined || g.in === parent) return;
  if (parent === undefined) delete g.in;
  else g.in = parent;
  touch(s, id);
}

/** A group that would sit more than three deep, with what is inside it, or inside itself. */
function nestError(
  d: Diagram,
  id: string,
  parent: string,
  i: number,
  field: string,
): OpError | undefined {
  const around = groupChain(d.groups, parent);
  // The value at fault: the group it would sit in, or the group joining another.
  const found = field === "in" ? parent : id;
  if (around.includes(id)) {
    return {
      code: "group-cycle",
      index: i,
      field,
      found,
      facts: { chain: [id, ...around.slice(0, around.indexOf(id) + 1)] },
    };
  }
  const levels = around.length + groupHeight(d.groups, id);
  if (levels <= MAX_GROUP_DEPTH) return undefined;
  return {
    code: "group-too-deep",
    index: i,
    field,
    found,
    facts: { count: levels, max: MAX_GROUP_DEPTH, chain: [id, ...around] },
  };
}

/** A new group's facts: its id, its words and the group it sits in. */
interface NewGroup {
  id: string;
  label: string;
  sublabel: string | undefined;
  parent: string | undefined;
}

/** Adds a group, inside another when it names one, or returns why it cannot be added. */
function addGroup(s: State, n: NewGroup, i: number): OpError[] {
  const d = s.d;
  const { id, parent } = n;
  const given = parent === undefined ? {} : { in: parent };
  const dup = dupError(d, id, i);
  const errors = [...(dup ? [dup] : []), ...GROUP_ATTRIBUTES.unknown(given, among(d), i)];
  if (errors.length > 0) return errors;
  const deep = parent === undefined ? undefined : nestError(d, id, parent, i, "in");
  if (deep) return [deep];
  d.groups = [...(d.groups ?? []), { id, ...GROUP_ATTRIBUTES.made(given) }];
  setLabel(d, id, { text: n.label, sublabel: n.sublabel });
  touch(s, id);
  return [];
}

/**
 * Nodes, and groups that move inside this one with everything in them, join the group `group`, which exists. The
 * members always come from `id`.
 */
export function joinGroup(
  s: State,
  group: string,
  members: readonly string[],
  i: number,
): OpError[] {
  const d = s.d;
  const g = d.groups?.find((x) => x.id === group) as Group;
  const errors = missingNodes(
    d,
    members.filter((id) => !isGroup(d, id)),
    i,
    "id",
  );
  if (errors.length > 0) return errors;
  for (const id of members) {
    if (!isGroup(d, id)) {
      setGroup(s, [id], g.id);
      continue;
    }
    const wrong = nestError(d, id, g.id, i, "id");
    if (wrong) return [wrong];
    setParent(s, id, g.id);
  }
  return [];
}

/** Nodes or groups leave every group. */
export function leaveGroup(s: State, members: readonly string[]) {
  for (const id of members) {
    if (isGroup(s.d, id)) setParent(s, id, undefined);
    else setGroup(s, [id], undefined);
  }
}

/**
 * Removes a group and the edges that end at it. Its nodes and inner groups move into the group around it, or out of
 * every group with `out`.
 */
export function removeGroup(s: State, id: string, how: { out: boolean }, i: number): OpError[] {
  const d = s.d;
  const groups = d.groups ?? [];
  const g = groups.find((x) => x.id === id);
  if (!g) return [unknownGroup(d, id, i, "id")];
  const into = how.out ? undefined : g.in;
  const members = everyNode(d)
    .filter((n) => n.group === g.id)
    .map((n) => n.id);
  for (const c of innerGroups(d.groups, g.id)) setParent(s, c, into);
  d.groups = groups.filter((x) => x.id !== g.id);
  touch(s, g.id);
  setGroup(s, members, into);
  // The edges that end at the group go with it, as a node's do (DECISIONS.md, "Edges that end at containers").
  const gone = d.edges.filter((e) => e.from === g.id || e.to === g.id);
  d.edges = d.edges.filter((e) => e.from !== g.id && e.to !== g.id);
  touch(s, ...gone.map((e) => e.id));
  return [];
}

/** Sets a group's type: the default is never written. */
export function setGroupType(g: Group, type: string): void {
  if (type === DEFAULT_GROUP_KIND) delete g.type;
  else g.type = type;
}

/**
 * A group's type (DECISIONS.md, "A type sets a shape and a dash, and one object cannot change them"): a built-in one, one of
 * the diagram's own group types, or `-` for the built-in type that draws it.
 */
function groupType(s: State, g: Group, id: string, raw: string, i: number): OpError[] {
  const d = s.d;
  const kinds = groupTypes(paintOf(s));
  if (raw === RESET) {
    if (g.type !== undefined) setGroupType(g, builtInType(d.types, g.type));
  } else if (kinds.includes(raw)) setGroupType(g, raw);
  else {
    const own = (d.types ?? []).some((x) => x.id === raw);
    const kind = own ? builtInType(d.types, raw) : undefined;
    if (kind === undefined || !kinds.includes(kind)) {
      return [unknownType(d, raw, i, { sort: "group", kinds })];
    }
    g.type = raw;
  }
  touch(s, id);
  return [];
}

/** Sets the facts of each group `group --set` names, and adds the ones that do not exist yet. */
export const groupSet: Run<"group.set"> = (s, op, i) => {
  for (const id of op.ids) {
    const g = s.d.groups?.find((x) => x.id === id);
    const errors = firstRefusal([
      () => (g === undefined ? createGroup(s, op, id, i) : groupFacts(s, op, g, i)),
      () => groupLooks(s, op, id, i),
    ]);
    if (errors.length > 0) return errors;
  }
  return [];
};

/** Adds the group `group --set` names, which needs its label. */
function createGroup(s: State, op: OpOf<"group.set">, id: string, i: number): OpError[] {
  if (op.label === undefined) return [missingField("label", i)];
  const n = { id, label: op.label, sublabel: optional(op.sublabel), parent: optional(op.in) };
  return addGroup(s, n, i);
}

/** The facts `group --set` changes on a group that exists: its words and the group it sits in. */
function groupFacts(s: State, op: OpOf<"group.set">, g: Group, i: number): OpError[] {
  if (op.label !== undefined) {
    setLabel(s.d, g.id, { text: op.label });
    touch(s, g.id);
  }
  if (op.sublabel !== undefined) {
    setLabel(s.d, g.id, { sublabel: op.sublabel === RESET ? undefined : op.sublabel });
    touch(s, g.id);
  }
  if (op.in === undefined) return [];
  const parent = orNone(op.in);
  if (parent === undefined) {
    if (g.in !== undefined) leaveGroup(s, [g.id]);
    return [];
  }
  if (parent === g.in) return [];
  const unknown = GROUP_ATTRIBUTES.unknown({ in: parent }, among(s.d), i);
  return unknown.length > 0 ? unknown : joinGroup(s, parent, [g.id], i);
}

/** The type, style, own attributes and look to follow that `group --set` gives a group. */
function groupLooks(s: State, op: OpOf<"group.set">, id: string, i: number): OpError[] {
  const d = s.d;
  const group = d.groups?.find((x) => x.id === id) as Group;
  return firstRefusal([
    () => (op.type === undefined ? [] : groupType(s, group, id, op.type, i)),
    () => (op.style === undefined ? [] : styleOf(s, group, id, op.style, i)),
    () => settled(s, id, GROUP_ATTRIBUTES.put(group, op, GROUP_ATTRIBUTES.own, among(d), i)),
    () => settled(s, id, GROUP_ATTRIBUTES.put(group, op, ["like"], among(d), i)),
    () => likeCycle(d.groups ?? [], group, i),
  ]);
}
