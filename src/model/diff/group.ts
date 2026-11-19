import { RESET } from "../file/words.ts";
import type { Op } from "../ops.ts";
import type { Ctx } from "./context.ts";
import type { Members } from "./members.ts";
import { ownFlags, str, styleFlag } from "./shared.ts";

export function groupsGo(cx: Ctx): void {
  const { ops, bGroups, goneGroups } = cx;
  for (const g of goneGroups)
    ops.push(
      bGroups.get(g)?.in === undefined
        ? { op: "group.remove", ids: [g] }
        : { op: "group.remove", ids: [g], out: true },
    );
}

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
  for (let changed = true; changed; ) {
    changed = false;
    for (const l of b.layers) {
      const ids = l.nodes.map((n) => n.id).filter((id) => aN.has(id));
      for (const top of keptGroups) {
        const inside = ids.map((id) => within(groupNow(id), top));
        const stays = ids.map((id, k) => inside[k] === true && !leavers.has(id));
        const first = stays.indexOf(true);
        const last = stays.lastIndexOf(true);
        for (let k = first + 1; k < last; k++) {
          const id = ids[k] as string;
          if (inside[k] && leavers.has(id)) {
            leavers.delete(id);
            changed = true;
          }
        }
      }
    }
  }
  if (leavers.size > 0) {
    ops.push({ op: "node.set", ids: [...leavers], group: RESET });
    for (const id of leavers) groupLeft.add(id);
  }
}

export function groupsSay(cx: Ctx): void {
  const { ops, bGroups, aGroups, keptGroups } = cx;
  // 8. Groups and lanes, then who is in them: everyone leaves first, so that lanes
  // can change the way they run.
  for (const g of aGroups) {
    const was = keptGroups.has(g.id) ? bGroups.get(g.id) : undefined;
    /** Where a group's label sits, as `label --set` says it. */
    const titleAt = (): Op =>
      g.titleAt === undefined
        ? { op: "label.set", ids: [g.id], at: RESET }
        : {
            op: "label.set",
            ids: [g.id],
            at: String(g.titleAt.at),
            side: g.titleAt.side,
            place: g.titleAt.place,
          };
    if (was === undefined) {
      ops.push({
        op: "group.set",
        ids: [g.id],
        label: g.label,
        ...(g.sublabel === undefined ? {} : { sublabel: g.sublabel }),
        ...((g.type ?? g.kind) === undefined ? {} : { type: g.type ?? g.kind }),
        ...styleFlag(g.style),
        ...ownFlags("group", undefined, g),
      });
      if (g.titleAt !== undefined) ops.push(titleAt());
      continue;
    }
    if (g.label !== was.label) ops.push({ op: "group.set", ids: [g.id], label: g.label });
    if (g.sublabel !== was.sublabel)
      ops.push({ op: "group.set", ids: [g.id], sublabel: str(g.sublabel) });
    if (g.kind !== was.kind || g.type !== was.type)
      ops.push({ op: "group.set", ids: [g.id], type: g.type ?? g.kind ?? "group" });
    if (JSON.stringify(g.titleAt) !== JSON.stringify(was.titleAt)) ops.push(titleAt());
  }
}

export function groupsJoin(cx: Ctx, m: Members): void {
  const { bGroups, aGroups, keptGroups, groupNow } = cx;
  const { groupJoin, isGroup, inGroup } = m;
  // A group takes its new members after those leaving it for another group have joined theirs, so that no one stands
  // among its members on the way.
  {
    const current = (id: string) =>
      isGroup(id) ? (keptGroups.has(id) ? bGroups.get(id)?.in : undefined) : groupNow(id);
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
}
