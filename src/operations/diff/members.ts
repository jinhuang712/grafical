// Who leaves and who joins a group, a lane or a column, said by member: set on the member, never on the container.
// Each sort's table names the references that make its objects members (specs/decisions, "An attribute is declared
// once, and its order is its block's"), and the diff's context says what holds each member now.

import type { Target } from "../../objects/file/attribute.ts";
import { RESET } from "../../objects/file/words.ts";
import { NODE_ATTRIBUTES } from "../../objects/nodes/node.ts";
import { GROUP_ATTRIBUTES } from "../../objects/regions/group.ts";
import { LAYER_ATTRIBUTES } from "../../objects/regions/layer.ts";
import type { Op } from "../ops.ts";
import type { Ctx } from "./context.ts";

/** One member of a container: its sort and its id. */
export interface Member {
  sort: Target;
  id: string;
}

/** Who leaves and who joins one sort of container: the members that leave, and the members each container takes. */
interface Moves {
  leave: Member[];
  join: Map<string, Member[]>;
}

/** A sort of object that may be a member: the references that make it one, and its objects after the change. */
interface MemberSort {
  sort: Target;
  memberships: typeof NODE_ATTRIBUTES.memberships;
  after: (cx: Ctx) => readonly object[];
}

/**
 * The sorts of object that may be members, in the order their commands are said: layers join a lane before nodes,
 * and nodes join a group before groups.
 */
const MEMBER_SORTS: readonly MemberSort[] = [
  { sort: "layer", memberships: LAYER_ATTRIBUTES.memberships, after: (cx) => cx.a.layers },
  {
    sort: "node",
    memberships: NODE_ATTRIBUTES.memberships,
    after: (cx) => [...cx.aN.values()].map((p) => p.node),
  },
  { sort: "group", memberships: GROUP_ATTRIBUTES.memberships, after: (cx) => cx.aGroups },
];

/** The sorts of container a member goes from one to another of in one command; it leaves any other first. */
const SWITCHES: ReadonlySet<Target> = new Set(["group"]);

/** Notes that `m` leaves what holds it `now` for `to`, or for none, among the moves of the containers of a sort. */
function move(
  [moves, container]: [Moves, Target],
  m: Member,
  [now, to]: [string | undefined, string | undefined],
) {
  if (to === now) return;
  if (now !== undefined && (to === undefined || !SWITCHES.has(container))) moves.leave.push(m);
  if (to !== undefined) moves.join.set(to, [...(moves.join.get(to) ?? []), m]);
}

/** Who joins and leaves which group, lane or column, and how to say it. */
export function membersOf(cx: Ctx) {
  const moves = new Map<Target, Moves>();
  const of = (container: Target): Moves => {
    const m = moves.get(container) ?? { leave: [], join: new Map() };
    moves.set(container, m);
    return m;
  };
  for (const { sort, memberships, after } of MEMBER_SORTS) {
    for (const { key, in: container } of memberships) {
      for (const o of after(cx)) {
        const v = o as Record<string, unknown>;
        const m = { sort, id: v.id as string };
        const now = cx.inNow[container]?.(sort, m.id);
        move([of(container), container], m, [now, v[key] as string | undefined]);
      }
    }
  }
  return {
    /** The members that leave a sort of container. */
    leave: (container: Target): Member[] => of(container).leave,
    /** The members each container of a sort takes, by its id. */
    join: (container: Target): ReadonlyMap<string, Member[]> => of(container).join,
    /** Puts `members` in the container `to` of a sort, or takes them out with `-`: one command for each sort of member. */
    say: (container: Target, members: readonly Member[], to: string): void => {
      for (const { sort, memberships } of MEMBER_SORTS) {
        const field = memberships.find((x) => x.in === container)?.field;
        const ids = members.filter((m) => m.sort === sort).map((m) => m.id);
        if (field !== undefined && ids.length > 0)
          cx.ops.push({ op: `${sort}.set`, ids, [field]: to } as Op);
      }
    },
  };
}

export type Members = ReturnType<typeof membersOf>;

/** Takes the members that leave a group or a lane out of it, before the containers change. */
export function membersLeave(m: Members): void {
  m.say("group", m.leave("group"), RESET);
  m.say("lane", m.leave("lane"), RESET);
}
