import { RESET } from "../file/words.ts";
import type { Edge } from "../objects/edge.ts";
import type { Op } from "../ops.ts";
import type { Ctx } from "./context.ts";
import { aligns, onOff, ownFlags, str } from "./shared.ts";

/**
 * The command that makes an edge as it ends up, so that the picture after it is drawn as the last one will be: its
 * type, sides, steering, weight and styles. Its label and number wait until every edge is made, since a gutter grows
 * with the edges in it and an earlier text may find no room yet; `with` waits when the trunk it joins is not made yet.
 */
function edgeAdd(e: Edge, trunkMade: boolean): Op {
  const weighted = e.weight !== undefined && e.weight !== "thin";
  return {
    op: "edge.set",
    ids: [e.id],
    from: e.from,
    to: e.to,
    type: e.type ?? e.kind,
    ...(e.both === true ? { both: "on" } : {}),
    ...(e.pass === true ? { pass: "on" } : {}),
    ...(e.out === undefined ? {} : { out: e.out }),
    ...(e.in === undefined ? {} : { in: e.in }),
    ...(e.via === undefined ? {} : { via: `${e.via.object}:${e.via.side}` }),
    ...(e.straight === true ? { straight: "on" } : {}),
    ...(e.with === undefined || !trunkMade ? {} : { with: e.with }),
    ...(e.bendAt === undefined ? {} : { bendAt: String(e.bendAt) }),
    ...(e.stretch === undefined ? {} : { stretch: String(e.stretch) }),
    ...(weighted ? { weight: String(e.weight) } : {}),
    ...(e.style === undefined || e.style.length === 0 ? {} : { style: e.style.join(",") }),
    ...ownFlags("edge", undefined, e),
  };
}
/** How an edge is weighted: thin is no weight (specs/decisions, "Edge weights"). */
function weightLook(e: Edge | undefined): string {
  if (e === undefined) return "thin";
  if (e.weight !== undefined) return e.weight === "thin" ? "thin" : `w:${e.weight}`;
  return "thin";
}
export function edgesGo(cx: Ctx): void {
  const { b, ops, keptEdges } = cx;
  // 2. Edges that go.
  for (const e of b.edges) if (!keptEdges.has(e.id)) ops.push({ op: "edge.remove", ids: [e.id] });
}

export function edgesCome(cx: Ctx): void {
  const { b, a, ops, bEdges, keptEdges } = cx;
  // 9. Edges that come, each made as it ends up, and the facts of the edges that stay. Their weights come last.
  const weightOff: string[] = [];
  const weighted = new Map<string | number, string[]>();
  const set = (id: string, flags: Record<string, string>): Op => ({
    op: "edge.set",
    ids: [id],
    ...flags,
  });
  const made = new Set([...keptEdges]);
  const trunks: Op[] = [];
  const texts: Op[] = [];
  for (const e of a.edges) {
    const was = keptEdges.has(e.id) ? bEdges.get(e.id) : undefined;
    if (was === undefined) {
      const trunkMade = e.with === undefined || made.has(e.with);
      ops.push(edgeAdd(e, trunkMade));
      if (!trunkMade) trunks.push(set(e.id, { with: e.with as string }));
      if (e.label !== undefined || e.step !== undefined) {
        texts.push(
          set(e.id, {
            ...(e.label === undefined ? {} : { label: e.label }),
            ...(e.step === undefined ? {} : { number: String(e.step) }),
          }),
        );
        if (e.seat !== undefined) texts.push({ op: "label.set", ids: [e.id], seat: e.seat });
        if (e.labelStyle !== undefined && e.labelStyle.length > 0)
          texts.push({ op: "label.set", ids: [e.id], style: e.labelStyle.join(",") });
        const look = ownFlags("label", undefined, e.labelLook);
        if (e.label !== undefined && Object.keys(look).length > 0)
          texts.push({ op: "label.set", ids: [e.id], ...look });
      }
      made.add(e.id);
      continue;
    }
    if (weightLook(e) !== weightLook(was)) {
      if (e.weight !== undefined && e.weight !== "thin") {
        weighted.set(e.weight, [...(weighted.get(e.weight) ?? []), e.id]);
      } else weightOff.push(e.id);
    }
    if (e.from !== was.from || e.to !== was.to) {
      ops.push(
        set(e.id, {
          ...(e.from === was.from ? {} : { from: e.from }),
          ...(e.to === was.to ? {} : { to: e.to }),
        }),
      );
    }
    if (e.label !== was.label) ops.push(set(e.id, { label: str(e.label) }));
    // A label's own look goes with its label, so only a label that stays or comes says it.
    if (e.label !== undefined) {
      const look = ownFlags(
        "label",
        was.label === undefined ? undefined : was.labelLook,
        e.labelLook,
      );
      if (Object.keys(look).length > 0) ops.push({ op: "label.set", ids: [e.id], ...look });
    }
    // Both ends off before a kind turns into a link, and on only after it leaves one.
    if (e.both !== true && was.both === true) ops.push(set(e.id, { both: "off" }));
    if (e.kind !== was.kind || e.type !== was.type) ops.push(set(e.id, { type: e.type ?? e.kind }));
    if (e.both === true && was.both !== true) ops.push(set(e.id, { both: "on" }));
    if (e.out !== was.out || e.in !== was.in) {
      // A side taken away resets both, and what stays is stated again.
      if (
        (e.out === undefined && was.out !== undefined) ||
        (e.in === undefined && was.in !== undefined)
      ) {
        ops.push(set(e.id, { out: RESET, in: RESET }));
      }
      if (e.out !== undefined || e.in !== undefined) {
        ops.push(
          set(e.id, {
            ...(e.out === undefined ? {} : { out: e.out }),
            ...(e.in === undefined ? {} : { in: e.in }),
          }),
        );
      }
    }
    if (e.seat !== was.seat) ops.push({ op: "label.set", ids: [e.id], seat: e.seat ?? "on" });
    if (JSON.stringify(e.via) !== JSON.stringify(was.via)) {
      ops.push(set(e.id, { via: e.via === undefined ? RESET : `${e.via.object}:${e.via.side}` }));
    }
    if (e.straight !== was.straight) ops.push(set(e.id, { straight: onOff(e.straight) }));
    if (e.with !== was.with) ops.push(set(e.id, { with: str(e.with) }));
    if (e.bendAt !== was.bendAt) ops.push(set(e.id, { bendAt: str(e.bendAt) }));
    if (e.stretch !== was.stretch) ops.push(set(e.id, { stretch: str(e.stretch) }));
    if (e.pass !== was.pass) ops.push(set(e.id, { pass: onOff(e.pass) }));
    if (e.step !== was.step) ops.push(set(e.id, { number: str(e.step) }));
  }
  ops.push(...trunks);
  ops.push(...texts);
  if (weightOff.length > 0) ops.push({ op: "edge.set", ids: weightOff, weight: RESET });
  for (const [weight, edges] of weighted) {
    ops.push({ op: "edge.set", ids: edges, weight: String(weight) });
  }
  aligns(ops, b.edges, a.edges);
}
