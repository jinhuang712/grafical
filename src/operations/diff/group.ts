import { RESET } from "../../objects/file/words.ts";
import { type Group, groupKind } from "../../objects/group.ts";
import type { GroupTitle, Label } from "../../objects/label.ts";
import { labelOf, titleOf } from "../../objects/labels.ts";
import { nodesIn } from "../../objects/places.ts";
import type { Op } from "../ops.ts";
import type { Ctx } from "./context.ts";
import type { Members } from "./members.ts";
import { ownFlags, str, styleFlag } from "./shared.ts";

/** Removes every group that does not keep its entry, taking it out of the group it sits in. */
export function groupsGo(cx: Ctx): void {
  const { ops, bGroups, goneGroups } = cx;
  for (const g of goneGroups)
    ops.push(
      bGroups.get(g)?.in === undefined
        ? { op: "group.remove", ids: [g] }
        : { op: "group.remove", ids: [g], out: true },
    );
}

/**
 * Takes out of `leavers` each one of a layer's `ids` that stands `inside` a group between two members that stay, since
 * leaving first would leave a gap. Returns whether it took any.
 */
function keepInGap(
  ids: readonly string[],
  inside: readonly boolean[],
  leavers: Set<string>,
): boolean {
  const stays = ids.map((id, k) => inside[k] === true && !leavers.has(id));
  const first = stays.indexOf(true);
  const last = stays.lastIndexOf(true);
  let changed = false;
  for (let k = first + 1; k < last; k++) {
    const id = ids[k] as string;
    if (inside[k] && leavers.has(id)) {
      leavers.delete(id);
      changed = true;
    }
  }
  return changed;
}

/**
 * Takes a node out of its group before anything moves, when that leaves no gap among those who stay: moved first, it
 * could stand between members of the group it is about to leave.
 */
export function groupsLeave(cx: Ctx): void {
  const { b, ops, bN, aN, keptGroups, groupLeft, groupNow } = cx;
  const parent = new Map((b.groups ?? []).map((g) => [g.id, g.in]));
  const within = (g: string | undefined, top: string): boolean =>
    g !== undefined && (g === top || within(parent.get(g), top));
  const leavers = new Set(
    [...aN]
      .filter(
        ([id, { node }]) =>
          groupNow(id) !== undefined && node.group !== groupNow(id) && bN.get(id)?.layer !== "",
      )
      .map(([id]) => id),
  );
  const rows = b.layers.map((l) =>
    nodesIn(b, l)
      .map((n) => n.id)
      .filter((id) => aN.has(id)),
  );
  for (let changed = true; changed; ) {
    changed = false;
    for (const ids of rows) {
      for (const top of keptGroups) {
        const inside = ids.map((id) => within(groupNow(id), top));
        if (keepInGap(ids, inside, leavers)) changed = true;
      }
    }
  }
  if (leavers.size > 0) {
    ops.push({ op: "node.set", ids: [...leavers], group: RESET });
    for (const id of leavers) groupLeft.add(id);
  }
}

/** Where the group `id`'s label sits, as `label --set` says it. */
function titleAt(id: string, title: GroupTitle | undefined): Op {
  if (title === undefined) return { op: "label.set", ids: [id], at: RESET };
  return {
    op: "label.set",
    ids: [id],
    at: String(title.at),
    side: title.side,
    place: title.place,
  };
}

/** The commands that make a new group with its words, type, styles, own look and where its label sits. */
function groupMade(ops: Op[], g: Group, label: Label): void {
  ops.push({
    op: "group.set",
    ids: [g.id],
    label: label.text as string,
    ...(label.sublabel === undefined ? {} : { sublabel: label.sublabel }),
    ...((g.type ?? g.kind) === undefined ? {} : { type: g.type ?? g.kind }),
    ...styleFlag(g.style),
    ...ownFlags("group", undefined, g),
  });
  const title = titleOf(label);
  if (title !== undefined) ops.push(titleAt(g.id, title));
}

/** The commands for what changed of a kept group's words, type and where its label sits. */
function groupChanged(ops: Op[], g: Group, was: Group, { had, now }: Labels): void {
  if (now.text !== had.text) ops.push({ op: "group.set", ids: [g.id], label: now.text as string });
  if (now.sublabel !== had.sublabel)
    ops.push({ op: "group.set", ids: [g.id], sublabel: str(now.sublabel) });
  if (g.kind !== was.kind || g.type !== was.type)
    ops.push({ op: "group.set", ids: [g.id], type: g.type ?? groupKind(g) });
  const title = titleOf(now);
  if (JSON.stringify(title) !== JSON.stringify(titleOf(had))) ops.push(titleAt(g.id, title));
}

/** The labels of a kept group, before and after. */
interface Labels {
  had: Label;
  now: Label;
}

/** Makes the new groups and says what changed of those that stay (step 8). */
export function groupsSay(cx: Ctx): void {
  const { b, a, ops, bGroups, aGroups, keptGroups } = cx;
  // 8. Groups and lanes, then who is in them: everyone leaves first, so that lanes
  // can change the way they run.
  for (const g of aGroups) {
    const was = keptGroups.has(g.id) ? bGroups.get(g.id) : undefined;
    const now = labelOf(a, g.id) ?? { on: g.id };
    if (was === undefined) groupMade(ops, g, now);
    else groupChanged(ops, g, was, { had: labelOf(b, was.id) ?? { on: was.id }, now });
  }
}

/** Puts the members that join a group in it, in an order that lets none stand among another group's members on the way. */
export function groupsJoin(cx: Ctx, m: Members): void {
  const { bGroups, aGroups, keptGroups, groupNow } = cx;
  const { groupJoin, isGroup, inGroup } = m;
  // A group takes its new members after those leaving it for another group have joined theirs, so that no one stands
  // among its members on the way.
  const keptParent = (id: string) => (keptGroups.has(id) ? bGroups.get(id)?.in : undefined);
  const current = (id: string) => (isGroup(id) ? keptParent(id) : groupNow(id));
  const pending = aGroups.map((g) => g.id).filter((g) => groupJoin.has(g));
  while (pending.length > 0) {
    const ready =
      pending.find(
        (t) =>
          !pending.some((u) => u !== t && (groupJoin.get(u) ?? []).some((x) => current(x) === t)),
      ) ?? (pending[0] as string);
    pending.splice(pending.indexOf(ready), 1);
    inGroup(groupJoin.get(ready) as string[], ready);
  }
}
