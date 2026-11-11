import type { Diagram } from "../objects/diagram.ts";
import { syncOrders } from "../objects/layer.ts";
import type { DiagramText } from "../objects/text.ts";
import type { Op } from "../ops.ts";
import type { Ctx } from "./context.ts";
import { ownFlags } from "./shared.ts";

/** Where a text is, as the flags of `text --set` and `text --move` say it, apart from its place among a cell's members. */
function textPlaceFlags(t: DiagramText): Record<string, string> {
  if (t.layer !== undefined) return { layer: t.layer };
  if (t.side !== undefined) return { side: t.side, at: String(t.at ?? 0) };
  return { foot: "on" };
}
/**
 * The commands that give every text its words, its looks and its place once the layers and nodes are in theirs: the
 * texts made again in creation order, each at the end of its layer when it is in a cell; then each cell's members in
 * order, a text that stands wrong moved after the member before it. `kept` are the texts that stayed as they were,
 * `parked` those that waited at the foot.
 */
function textOps(
  b: Diagram,
  a: Diagram,
  kept: ReadonlySet<string>,
  parked: ReadonlySet<string>,
): Op[] {
  const ops: Op[] = [];
  const bById = new Map((b.texts ?? []).map((t) => [t.id, t]));
  for (const t of a.texts ?? []) {
    if (!kept.has(t.id)) {
      ops.push({
        op: "text.set",
        ids: [t.id],
        text: t.text,
        ...textPlaceFlags(t),
        ...(t.layer === undefined ? {} : { last: true }),
        ...ownFlags("text", undefined, t),
      } as Op);
      continue;
    }
    const was = bById.get(t.id) as DiagramText;
    const where: Partial<DiagramText> = parked.has(t.id) ? { foot: true } : was;
    if (t.layer !== undefined) continue;
    if (
      where.side !== t.side ||
      where.at !== t.at ||
      where.foot !== t.foot ||
      where.layer !== undefined
    ) {
      ops.push({ op: "text.move", ids: [t.id], ...textPlaceFlags(t) } as Op);
    }
  }
  // Each layer whose members changed, in its order across.
  for (const l of a.layers) {
    const cell = (a.texts ?? []).filter((t) => t.layer === l.id);
    const was = b.layers.find((x) => x.id === l.id);
    const order = l.order ?? l.nodes.map((n) => n.id);
    const had = was?.order ?? was?.nodes.map((n) => n.id) ?? [];
    if (
      cell.length === 0 ||
      (order.join("\u0000") === had.join("\u0000") && cell.every((t) => kept.has(t.id)))
    ) {
      continue;
    }
    // What the layer holds by now: the order it had, its nodes as they are, the texts that stayed in it, and the new ones last.
    const stayed = cell.filter(
      (t) => kept.has(t.id) && bById.get(t.id)?.layer === l.id && !parked.has(t.id),
    );
    const there: Diagram = {
      ...a,
      layers: [
        {
          ...l,
          order: had.filter(
            (id) => stayed.some((t) => t.id === id) || l.nodes.some((n) => n.id === id),
          ),
        },
      ],
      texts: stayed,
    };
    syncOrders(there);
    const sim = [
      ...((there.layers[0] as (typeof there.layers)[number]).order ?? l.nodes.map((n) => n.id)),
    ];
    for (const t of cell) if (!sim.includes(t.id) && !kept.has(t.id)) sim.push(t.id);
    order.forEach((id, k) => {
      if (!cell.some((t) => t.id === id) || sim[k] === id) return;
      const prev = order[k - 1];
      const at = sim.indexOf(id);
      if (at >= 0) sim.splice(at, 1);
      sim.splice(prev === undefined ? 0 : sim.indexOf(prev) + 1, 0, id);
      ops.push({
        op: "text.move",
        ids: [id],
        layer: l.id,
        ...(prev === undefined ? { first: true } : { after: prev }),
      } as Op);
    });
  }
  return ops;
}
export function textsGo(cx: Ctx): void {
  const { ops, aLayerSet, bTexts, keptTexts, parked } = cx;
  // Texts (specs/decisions, "A text is the picture's own words, and a note is words about one object") keep creation order the way notes do: the
  // longest start of the texts that stay as they are keeps its entry, and every other text goes now and is said again once
  // the layers and nodes have their places. A kept text whose layer goes waits at the foot.
  for (const t of bTexts) {
    if (!keptTexts.has(t.id)) ops.push({ op: "text.remove", ids: [t.id] });
    else if (t.layer !== undefined && !aLayerSet.has(t.layer)) {
      ops.push({ op: "text.move", ids: [t.id], foot: "on" });
      parked.add(t.id);
    }
  }
}

/** Gives every text its words, looks and place. */
export function textsSay(cx: Ctx): void {
  const { b, a, ops, keptTexts, parked } = cx;
  ops.push(...textOps(b, a, keptTexts, parked));
}
