import type { Diagram } from "../../objects/diagram.ts";
import { syncOrders } from "../../objects/order.ts";
import { membersIn, nodesIn, orderMembers } from "../../objects/places.ts";
import type { Layer } from "../../objects/regions/layer.ts";
import { type DiagramText, TEXT_ATTRIBUTES } from "../../objects/texts/text.ts";
import type { Op } from "../ops.ts";
import type { Ctx } from "./context.ts";
import { keptStart } from "./shared.ts";

/** Where a text is, as the flags of `text --set` and `text --move` say it, apart from its place among a cell's members. */
function textPlaceFlags(t: DiagramText): Record<string, string> {
  if (t.layer !== undefined) return { layer: t.layer };
  if (t.side !== undefined) return { side: t.side, at: String(t.at ?? 0) };
  return { foot: "on" };
}
/** Both sides' texts, which kept their entry, which waited at the foot, and the texts before by id. */
interface TextSides {
  b: Diagram;
  a: Diagram;
  kept: ReadonlySet<string>;
  parked: ReadonlySet<string>;
  bById: Map<string, DiagramText>;
}
/** Whether a kept text that is not in a cell stands somewhere other than `where` says. */
const standsElsewhere = (where: Partial<DiagramText>, t: DiagramText) =>
  Object.keys(TEXT_ATTRIBUTES.changes(where, t, ["layer", "side", "at", "foot"])).length > 0;
/**
 * The texts made again in creation order, each at the end of its layer when it is in a cell, and the kept texts outside
 * a cell moved to where they now stand.
 */
function textsPlaced(s: TextSides): Op[] {
  const ops: Op[] = [];
  for (const t of s.a.texts ?? []) {
    if (!s.kept.has(t.id)) {
      ops.push({
        op: "text.set",
        ids: [t.id],
        ...TEXT_ATTRIBUTES.changes(undefined, t, ["text"]),
        ...textPlaceFlags(t),
        ...(t.layer === undefined ? {} : { last: true }),
        ...TEXT_ATTRIBUTES.changes(undefined, t, "looks"),
      } as Op);
      continue;
    }
    const was = s.bById.get(t.id) as DiagramText;
    const where: Partial<DiagramText> = s.parked.has(t.id) ? { foot: true } : was;
    if (t.layer !== undefined) continue;
    if (standsElsewhere(where, t)) {
      ops.push({ op: "text.move", ids: [t.id], ...textPlaceFlags(t) } as Op);
    }
  }
  return ops;
}
/** The ids of a layer's members in order across, nodes and texts both. */
const membersAcross = (d: Diagram, l: Layer | undefined) =>
  l === undefined ? [] : membersIn(d, l);
/** What the layer holds by now: the order it had, its nodes as they are, the texts that stayed in it, and the new ones last. */
function cellNow(
  s: TextSides,
  l: Layer,
  cell: readonly DiagramText[],
  had: readonly string[],
): string[] {
  const { a, kept, parked, bById } = s;
  const stayed = cell.filter(
    (t) => kept.has(t.id) && bById.get(t.id)?.layer === l.id && !parked.has(t.id),
  );
  const copy: Layer = { ...l };
  const there: Diagram = { ...a, layers: [copy], texts: stayed };
  const nodes = nodesIn(a, l);
  orderMembers(
    there,
    copy,
    had.filter((id) => stayed.some((t) => t.id === id) || nodes.some((n) => n.id === id)),
  );
  syncOrders(there);
  const sim = [...membersIn(there, copy)];
  for (const t of cell) if (!sim.includes(t.id) && !kept.has(t.id)) sim.push(t.id);
  return sim;
}
/** The moves that put each text of a layer's cell after the member before it, where it stands wrong. */
function cellMoves(a: Diagram, l: Layer, cell: readonly DiagramText[], sim: string[]): Op[] {
  const ops: Op[] = [];
  const order = membersAcross(a, l);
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
  return ops;
}
/** The moves of the texts of one layer, when its members or their order changed. */
function cellOps(s: TextSides, l: Layer): Op[] {
  const cell = (s.a.texts ?? []).filter((t) => t.layer === l.id);
  const had = membersAcross(
    s.b,
    s.b.layers.find((x) => x.id === l.id),
  );
  if (cell.length === 0) return [];
  const sameOrder = membersAcross(s.a, l).join("\u0000") === had.join("\u0000");
  if (sameOrder && cell.every((t) => s.kept.has(t.id))) return [];
  return cellMoves(s.a, l, cell, cellNow(s, l, cell, had));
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
  const s: TextSides = {
    b,
    a,
    kept,
    parked,
    bById: new Map((b.texts ?? []).map((t) => [t.id, t])),
  };
  // Each layer whose members changed, in its order across.
  return [...textsPlaced(s), ...a.layers.flatMap((l) => cellOps(s, l))];
}
/** Removes the texts that do not keep their entry, and parks at the foot a kept one whose layer goes. */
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

/**
 * The texts that keep their entry (specs/decisions, "A text is the picture's own words, and a note is words about one
 * object"), the way notes do: the longest start of the texts that stay as they are. Every other text goes now and is
 * said again once the layers and nodes have their places. A kept text whose layer goes waits at the foot.
 */
export function textsOf(
  b: Diagram,
  a: Diagram,
): Pick<Ctx, "bTexts" | "aTexts" | "keptTexts" | "parked"> {
  const bTexts = b.texts ?? [];
  const aTexts = a.texts ?? [];
  const aTextById = new Map(aTexts.map((t) => [t.id, t]));
  const keptTexts = keptStart(
    bTexts
      .filter((t) => {
        const u = aTextById.get(t.id);
        return (
          u !== undefined &&
          Object.keys(TEXT_ATTRIBUTES.changes(t, u, ["text"])).length === 0 &&
          Object.keys(TEXT_ATTRIBUTES.changes(t, u, "looks")).length === 0
        );
      })
      .map((t) => t.id),
    aTexts.map((t) => t.id),
  );
  return { bTexts, aTexts, keptTexts, parked: new Set<string>() };
}
