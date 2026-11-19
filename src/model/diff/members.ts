import { RESET } from "../file/words.ts";
import type { Ctx } from "./context.ts";

/** Who joins and leaves which group, lane or column, said by member (set on the member, never on the container). */
export function membersOf(cx: Ctx) {
  const {
    b,
    a,
    ops,
    aN,
    aGroups,
    bGroups,
    keptGroups,
    keptLanes,
    laneOfLayer,
    groupNow,
    columnNow,
    laneNow,
  } = cx;
  const columnLeave: string[] = [];
  const columnJoin = new Map<string, string[]>();
  const groupLeave: string[] = [];
  const groupJoin = new Map<string, string[]>();
  const laneLeave: string[] = [];
  const laneJoin = new Map<string, string[]>();
  const want = <K>(map: Map<K, string[]>, key: K, id: string) =>
    map.set(key, [...(map.get(key) ?? []), id]);
  for (const [id, { node: n }] of aN) {
    const g = groupNow(id);
    if (n.group !== g) {
      if (n.group === undefined) groupLeave.push(id);
      else want(groupJoin, n.group, id);
    }
    const c = columnNow(id);
    if (n.column !== c) {
      if (c !== undefined) columnLeave.push(id);
      if (n.column !== undefined) want(columnJoin, n.column, id);
    }
    const x = laneNow(id);
    if (n.lane !== x) {
      if (x !== undefined) laneLeave.push(id);
      if (n.lane !== undefined) want(laneJoin, n.lane, id);
    }
  }
  // A group sits in the group it did before, if both are kept; a new group in none.
  for (const g of aGroups) {
    const before = keptGroups.has(g.id) ? bGroups.get(g.id)?.in : undefined;
    const now = before !== undefined && keptGroups.has(before) ? before : undefined;
    if (g.in === now) continue;
    if (g.in === undefined) groupLeave.push(g.id);
    else want(groupJoin, g.in, g.id);
  }
  for (const l of a.layers) {
    const x = laneOfLayer.get(l.id);
    const now = x !== undefined && keptLanes.has(x) ? x : undefined;
    if (l.lane === now) continue;
    if (now !== undefined) laneLeave.push(l.id);
    if (l.lane !== undefined) want(laneJoin, l.lane, l.id);
  }
  // Membership is set on the member: a node's group, a group's group, a layer's or a node's lane, a node's column.
  const isGroup = (id: string) => aGroups.some((g) => g.id === id) || bGroups.has(id);
  const isLayer = (id: string) =>
    a.layers.some((l) => l.id === id) || b.layers.some((l) => l.id === id);
  const inGroup = (members: readonly string[], group: string) => {
    const nodes = members.filter((m) => !isGroup(m));
    const groups = members.filter(isGroup);
    if (nodes.length > 0) ops.push({ op: "node.set", ids: nodes, group });
    if (groups.length > 0) ops.push({ op: "group.set", ids: groups, in: group });
  };
  const inLane = (members: readonly string[], lane: string) => {
    const layers = members.filter(isLayer);
    const nodes = members.filter((m) => !isLayer(m));
    if (layers.length > 0) ops.push({ op: "layer.set", ids: layers, lane });
    if (nodes.length > 0) ops.push({ op: "node.set", ids: nodes, lane });
  };
  return {
    columnLeave,
    columnJoin,
    groupLeave,
    groupJoin,
    laneLeave,
    laneJoin,
    isGroup,
    inGroup,
    inLane,
  };
}

export type Members = ReturnType<typeof membersOf>;
export function membersLeave(m: Members): void {
  const { groupLeave, laneLeave, inGroup, inLane } = m;
  if (groupLeave.length > 0) inGroup(groupLeave, RESET);
  if (laneLeave.length > 0) inLane(laneLeave, RESET);
}
