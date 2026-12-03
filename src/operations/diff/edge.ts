import { EDGE_ATTRIBUTES, type Edge } from "../../objects/edges/edge.ts";
import { RESET } from "../../objects/file/words.ts";
import { labelsOf } from "../../objects/labels.ts";
import { LABEL_LOOK, type Label } from "../../objects/texts/label.ts";
import type { Op } from "../ops.ts";
import type { Ctx } from "./context.ts";
import { labelAligns, onOff, ownFlags, str } from "./shared.ts";

/** An edge's switches that are on, as `edge --set` takes them. */
function edgeSwitches(e: Edge): Record<string, string> {
  return {
    ...(e.both === true ? { both: "on" } : {}),
    ...(e.pass === true ? { pass: "on" } : {}),
  };
}
/** The sides an edge leaves and enters by, as `edge --set` takes them. */
function outIn(e: Edge): Record<string, string> {
  return {
    ...(e.out === undefined ? {} : { out: e.out }),
    ...(e.in === undefined ? {} : { in: e.in }),
  };
}
/** The sides an edge leaves and enters by and the object it passes, as `edge --set` takes them. */
function edgeSides(e: Edge): Record<string, string> {
  return {
    ...outIn(e),
    ...(e.via === undefined ? {} : { via: `${e.via.object}:${e.via.side}` }),
  };
}
/** How an edge is steered: straight, along the trunk it joins once that is `made`, where it bends and how far it reaches. */
function edgeSteering(e: Edge, made: ReadonlySet<string>): Record<string, string> {
  const trunkMade = e.with !== undefined && made.has(e.with);
  return {
    ...(e.straight === true ? { straight: "on" } : {}),
    ...(trunkMade ? { with: e.with as string } : {}),
    ...(e.bendAt === undefined ? {} : { bendAt: String(e.bendAt) }),
    ...(e.stretch === undefined ? {} : { stretch: String(e.stretch) }),
  };
}
/** An edge's weight and styles, as `edge --set` takes them: thin is no weight. */
function edgeLooks(e: Edge): Record<string, string> {
  const weighted = e.weight !== undefined && e.weight !== "thin";
  return {
    ...(weighted ? { weight: String(e.weight) } : {}),
    ...(e.style === undefined || e.style.length === 0 ? {} : { style: e.style.join(",") }),
  };
}
/**
 * The command that makes an edge as it ends up, so that the picture after it is drawn as the last one will be: its
 * type, sides, steering, weight and styles. Its label and number wait until every edge is made, since a gutter grows
 * with the edges in it and an earlier text may find no room yet; `with` waits when the trunk it joins is not in `made`.
 */
function edgeAdd(e: Edge, made: ReadonlySet<string>): Op {
  return {
    op: "edge.set",
    ids: [e.id],
    from: e.from,
    to: e.to,
    type: e.type,
    ...edgeSwitches(e),
    ...edgeSides(e),
    ...edgeSteering(e, made),
    ...edgeLooks(e),
    ...ownFlags(EDGE_ATTRIBUTES.own, undefined, e),
  };
}
/** How an edge is weighted: thin is no weight (specs/decisions, "Edge weights"). */
function weightLook(e: Edge | undefined): string {
  if (e === undefined) return "thin";
  if (e.weight !== undefined) return e.weight === "thin" ? "thin" : `w:${e.weight}`;
  return "thin";
}
/** The command that sets the given flags of one edge. */
const set = (id: string, flags: Record<string, string>): Op => ({
  op: "edge.set",
  ids: [id],
  ...flags,
});
/** What the edges that come put off until every edge is made: the trunks they join, and their labels and numbers. */
interface Later {
  made: Set<string>;
  trunks: Op[];
  texts: Op[];
}
/** The commands that give a new edge its label, number, seat and the label's styles and own look. */
function newEdgeTexts(e: Edge, label: Label): Op[] {
  if (label.text === undefined && e.number === undefined) return [];
  return [
    set(e.id, {
      ...(label.text === undefined ? {} : { label: label.text }),
      ...(e.number === undefined ? {} : { number: String(e.number) }),
    }),
    ...labelSays(e.id, label),
  ];
}
/** The commands that seat a new edge's label and give it its styles and own look. */
function labelSays(id: string, label: Label): Op[] {
  const texts: Op[] = [];
  if (label.seat !== undefined) texts.push({ op: "label.set", ids: [id], seat: label.seat });
  if (label.style !== undefined && label.style.length > 0)
    texts.push({ op: "label.set", ids: [id], style: label.style.join(",") });
  const look = ownFlags(LABEL_LOOK.own, undefined, label);
  if (label.text !== undefined && Object.keys(look).length > 0)
    texts.push({ op: "label.set", ids: [id], ...look });
  return texts;
}
/** Makes a new edge now, and puts off the trunk it joins when that is not made yet, and its label and number. */
function edgeComes(ops: Op[], e: Edge, later: Later, label: Label): void {
  ops.push(edgeAdd(e, later.made));
  if (e.with !== undefined && !later.made.has(e.with))
    later.trunks.push(set(e.id, { with: e.with }));
  later.texts.push(...newEdgeTexts(e, label));
  later.made.add(e.id);
}
/** The edges whose weight changes, said last: those that go thin, and those that take each weight. */
interface Weights {
  off: string[];
  on: Map<string | number, string[]>;
}
/** Notes an edge whose weight changes, under the weight it takes or among those that go thin. */
function weightChanges(w: Weights, e: Edge, was: Edge): void {
  if (weightLook(e) === weightLook(was)) return;
  if (e.weight !== undefined && e.weight !== "thin") {
    w.on.set(e.weight, [...(w.on.get(e.weight) ?? []), e.id]);
  } else w.off.push(e.id);
}
/** The labels of a kept edge, before and after. */
interface Labels {
  had: Label;
  now: Label;
}
/** The commands for a kept edge's ends, label and the label's own look, where they changed. */
function endsAndLabel(ops: Op[], e: Edge, was: Edge, { had, now }: Labels): void {
  if (e.from !== was.from || e.to !== was.to) {
    ops.push(
      set(e.id, {
        ...(e.from === was.from ? {} : { from: e.from }),
        ...(e.to === was.to ? {} : { to: e.to }),
      }),
    );
  }
  if (now.text !== had.text) ops.push(set(e.id, { label: str(now.text) }));
  // A label's own look goes with its label, so only a label that stays or comes says it.
  if (now.text !== undefined) {
    const look = ownFlags(LABEL_LOOK.own, had.text === undefined ? undefined : had, now);
    if (Object.keys(look).length > 0) ops.push({ op: "label.set", ids: [e.id], ...look });
  }
}
/** The commands for a kept edge's type and both ends' arrows: both ends off before a kind turns into a link, and on only after it leaves one. */
function kindAndBoth(ops: Op[], e: Edge, was: Edge): void {
  if (e.both !== true && was.both === true) ops.push(set(e.id, { both: "off" }));
  if (e.type !== was.type) ops.push(set(e.id, { type: e.type }));
  if (e.both === true && was.both !== true) ops.push(set(e.id, { both: "on" }));
}
/** Whether a kept edge lost a side it left or entered by. */
const lostSide = (e: Edge, was: Edge) =>
  (e.out === undefined && was.out !== undefined) || (e.in === undefined && was.in !== undefined);
/** The commands for a kept edge's sides: a side taken away resets both, and what stays is stated again. */
function sidesChanged(ops: Op[], e: Edge, was: Edge): void {
  if (e.out === was.out && e.in === was.in) return;
  if (lostSide(e, was)) ops.push(set(e.id, { out: RESET, in: RESET }));
  const now = outIn(e);
  if (Object.keys(now).length > 0) ops.push(set(e.id, now));
}
/** The commands for a kept edge's seat and the object it passes, where they changed. */
function seatAndVia(ops: Op[], e: Edge, was: Edge, { had, now }: Labels): void {
  if (now.seat !== had.seat) ops.push({ op: "label.set", ids: [e.id], seat: now.seat ?? "on" });
  if (JSON.stringify(e.via) !== JSON.stringify(was.via)) {
    ops.push(set(e.id, { via: e.via === undefined ? RESET : `${e.via.object}:${e.via.side}` }));
  }
}
/** The commands for a kept edge's steering, pass and number, where they changed. */
function steeringChanged(ops: Op[], e: Edge, was: Edge): void {
  if (e.straight !== was.straight) ops.push(set(e.id, { straight: onOff(e.straight) }));
  if (e.with !== was.with) ops.push(set(e.id, { with: str(e.with) }));
  if (e.bendAt !== was.bendAt) ops.push(set(e.id, { bendAt: str(e.bendAt) }));
  if (e.stretch !== was.stretch) ops.push(set(e.id, { stretch: str(e.stretch) }));
  if (e.pass !== was.pass) ops.push(set(e.id, { pass: onOff(e.pass) }));
  if (e.number !== was.number) ops.push(set(e.id, { number: str(e.number) }));
}
/** Removes every edge that does not keep its entry (step 2). */
export function edgesGo(cx: Ctx): void {
  const { b, ops, keptEdges } = cx;
  // 2. Edges that go.
  for (const e of b.edges) if (!keptEdges.has(e.id)) ops.push({ op: "edge.remove", ids: [e.id] });
}

/** Makes the edges that come, each as it ends up, and says what changed of those that stay (step 9). */
export function edgesCome(cx: Ctx): void {
  const { b, a, ops, bEdges, keptEdges } = cx;
  // 9. Edges that come, each made as it ends up, and the facts of the edges that stay. Their weights come last.
  const weights: Weights = { off: [], on: new Map() };
  const later: Later = { made: new Set([...keptEdges]), trunks: [], texts: [] };
  const bLabels = labelsOf(b);
  const aLabels = labelsOf(a);
  for (const e of a.edges) {
    const was = keptEdges.has(e.id) ? bEdges.get(e.id) : undefined;
    if (was === undefined) {
      edgeComes(ops, e, later, aLabels.get(e.id) ?? { on: e.id });
      continue;
    }
    const labels = {
      had: bLabels.get(was.id) ?? { on: was.id },
      now: aLabels.get(e.id) ?? { on: e.id },
    };
    weightChanges(weights, e, was);
    endsAndLabel(ops, e, was, labels);
    kindAndBoth(ops, e, was);
    sidesChanged(ops, e, was);
    seatAndVia(ops, e, was, labels);
    steeringChanged(ops, e, was);
  }
  ops.push(...later.trunks);
  ops.push(...later.texts);
  if (weights.off.length > 0) ops.push({ op: "edge.set", ids: weights.off, weight: RESET });
  for (const [weight, edges] of weights.on) {
    ops.push({ op: "edge.set", ids: edges, weight: String(weight) });
  }
  labelAligns(ops, b, a, (d) => d.edges);
}
