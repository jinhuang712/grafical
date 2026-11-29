import { RESET } from "../../objects/file/words.ts";
import type { Ctx } from "./context.ts";

/** Who leaves and who joins one kind of container: the members that leave, and the members each container takes. */
interface Moves {
  leave: string[];
  join: Map<string, string[]>;
}

/** An empty list of who leaves and joins. */
const noMoves = (): Moves => ({ leave: [], join: new Map() });

/** Notes that `id` joins `container`, after those that joined it before. */
const joins = (m: Moves, container: string, id: string) =>
  m.join.set(container, [...(m.join.get(container) ?? []), id]);

/** Notes that node `id` leaves its group `now` for group `to`, or for none. */
function groupMove(
  group: Moves,
  id: string,
  to: string | undefined,
  now: string | undefined,
): void {
  if (to === now) return;
  if (to === undefined) group.leave.push(id);
  else joins(group, to, id);
}

/**
 * Notes the nodes that leave or join a group, a column or a lane. An attached node's group is its anchor's, which the
 * engine writes: no line says it.
 */
function nodesMove(cx: Ctx, group: Moves, column: Moves, lane: Moves): void {
  const { aN, groupNow, columnNow, laneNow } = cx;
  for (const [id, { node: n }] of aN) {
    if (n.attach === undefined) groupMove(group, id, n.group, groupNow(id));
    const c = columnNow(id);
    if (n.column !== c) {
      if (c !== undefined) column.leave.push(id);
      if (n.column !== undefined) joins(column, n.column, id);
    }
    const x = laneNow(id);
    if (n.lane !== x) {
      if (x !== undefined) lane.leave.push(id);
      if (n.lane !== undefined) joins(lane, n.lane, id);
    }
  }
}

/** Notes the groups that leave or join a group: a group sits in the group it did before, if both are kept; a new group in none. */
function groupsMove(cx: Ctx, group: Moves): void {
  const { aGroups, bGroups, keptGroups } = cx;
  for (const g of aGroups) {
    const before = keptGroups.has(g.id) ? bGroups.get(g.id)?.in : undefined;
    const now = before !== undefined && keptGroups.has(before) ? before : undefined;
    if (g.in === now) continue;
    if (g.in === undefined) group.leave.push(g.id);
    else joins(group, g.in, g.id);
  }
}

/** Notes the layers that leave or join a lane. */
function layersMove(cx: Ctx, lane: Moves): void {
  const { a, keptLanes, laneOfLayer } = cx;
  for (const l of a.layers) {
    const x = laneOfLayer.get(l.id);
    const now = x !== undefined && keptLanes.has(x) ? x : undefined;
    if (l.lane === now) continue;
    if (now !== undefined) lane.leave.push(l.id);
    if (l.lane !== undefined) joins(lane, l.lane, l.id);
  }
}

/** Who joins and leaves which group, lane or column, said by member (set on the member, never on the container). */
export function membersOf(cx: Ctx) {
  const { b, a, ops, aGroups, bGroups } = cx;
  const column = noMoves();
  const group = noMoves();
  const lane = noMoves();
  nodesMove(cx, group, column, lane);
  groupsMove(cx, group);
  layersMove(cx, lane);
  // Membership is set on the member: a node's group, a group's group, a layer's or a node's lane, a node's column.
  const isGroup = (id: string) => aGroups.some((g) => g.id === id) || bGroups.has(id);
  const isLayer = (id: string) =>
    a.layers.some((l) => l.id === id) || b.layers.some((l) => l.id === id);
  const inGroup = (members: readonly string[], to: string) => {
    const nodes = members.filter((m) => !isGroup(m));
    const groups = members.filter(isGroup);
    if (nodes.length > 0) ops.push({ op: "node.set", ids: nodes, group: to });
    if (groups.length > 0) ops.push({ op: "group.set", ids: groups, in: to });
  };
  const inLane = (members: readonly string[], to: string) => {
    const layers = members.filter(isLayer);
    const nodes = members.filter((m) => !isLayer(m));
    if (layers.length > 0) ops.push({ op: "layer.set", ids: layers, lane: to });
    if (nodes.length > 0) ops.push({ op: "node.set", ids: nodes, lane: to });
  };
  return {
    columnLeave: column.leave,
    columnJoin: column.join,
    groupLeave: group.leave,
    groupJoin: group.join,
    laneLeave: lane.leave,
    laneJoin: lane.join,
    isGroup,
    inGroup,
    inLane,
  };
}

export type Members = ReturnType<typeof membersOf>;
/** Takes the members that leave a group or a lane out of it, before the containers change. */
export function membersLeave(m: Members): void {
  const { groupLeave, laneLeave, inGroup, inLane } = m;
  if (groupLeave.length > 0) inGroup(groupLeave, RESET);
  if (laneLeave.length > 0) inLane(laneLeave, RESET);
}
