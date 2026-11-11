import type { OpError } from "../../errors.ts";

import type { Diagram } from "../objects/diagram.ts";
import type { Group } from "../objects/group.ts";
import { groupChain, groupHeight, innerGroups, MAX_GROUP_DEPTH } from "../objects/group.ts";
import { everyNode } from "../objects/node.ts";
import { dupError, findNode, missingNodes, type State, touch, unknownGroup } from "./shared.ts";

// --- Groups (specs/decisions, "Every layered diagram type") ---

function setGroup(s: State, ids: readonly string[], group: string | undefined) {
  for (const id of ids) {
    const at = findNode(s.d, id);
    if (!at || at.node.group === group) continue;
    if (group === undefined) delete at.node.group;
    else at.node.group = group;
    touch(s, id);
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
  const around = groupChain(d, parent);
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
  const levels = around.length + groupHeight(d, id);
  if (levels <= MAX_GROUP_DEPTH) return undefined;
  return {
    code: "group-too-deep",
    index: i,
    field,
    found,
    facts: { count: levels, max: MAX_GROUP_DEPTH, chain: [id, ...around] },
  };
}

const isGroup = (d: Diagram, id: string) => (d.groups ?? []).some((x) => x.id === id);

export function addGroup(
  s: State,
  id: string,
  label: string,
  sublabel: string | undefined,
  parent: string | undefined,
  i: number,
): OpError[] {
  const d = s.d;
  const errors: OpError[] = [];
  const dup = dupError(d, id, i);
  if (dup) errors.push(dup);
  if (parent !== undefined && !isGroup(d, parent)) errors.push(unknownGroup(d, parent, i, "in"));
  if (errors.length > 0) return errors;
  const deep = parent === undefined ? undefined : nestError(d, id, parent, i, "in");
  if (deep) return [deep];
  const group: Group = { id, label };
  if (sublabel !== undefined) group.sublabel = sublabel;
  if (parent !== undefined) group.in = parent;
  d.groups = [...(d.groups ?? []), group];
  touch(s, id);
  return [];
}

/** Nodes, and groups that move inside this one with everything in them, join a group. */
export function joinGroup(
  s: State,
  group: string,
  members: readonly string[],
  i: number,
  groupField: string,
  memberField: string,
): OpError[] {
  const d = s.d;
  const g = d.groups?.find((x) => x.id === group);
  if (!g) return [unknownGroup(d, group, i, groupField)];
  const errors = missingNodes(
    d,
    members.filter((id) => !isGroup(d, id)),
    i,
    memberField,
  );
  if (errors.length > 0) return errors;
  for (const id of members) {
    if (!isGroup(d, id)) {
      setGroup(s, [id], g.id);
      continue;
    }
    const wrong = nestError(d, id, g.id, i, memberField);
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

export function removeGroup(s: State, id: string, out: boolean, i: number): OpError[] {
  const d = s.d;
  const groups = d.groups ?? [];
  const g = groups.find((x) => x.id === id);
  if (!g) return [unknownGroup(d, id, i, "id")];
  // Its nodes and inner groups move into the group around it, or out of every group.
  const into = out ? undefined : g.in;
  const members = everyNode(d)
    .filter((n) => n.group === g.id)
    .map((n) => n.id);
  for (const c of innerGroups(d, g.id)) setParent(s, c, into);
  d.groups = groups.filter((x) => x.id !== g.id);
  touch(s, g.id);
  setGroup(s, members, into);
  // The edges that end at the group go with it, as a node's do (specs/decisions, "Edges that end at containers").
  const gone = d.edges.filter((e) => e.from === g.id || e.to === g.id);
  d.edges = d.edges.filter((e) => e.from !== g.id && e.to !== g.id);
  touch(s, ...gone.map((e) => e.id));
  return [];
}
