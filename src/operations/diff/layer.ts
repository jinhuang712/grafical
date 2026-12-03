import { labelOf } from "../../objects/labels.ts";
import { LAYER_ATTRIBUTES, type Layer } from "../../objects/regions/layer.ts";
import type { Op } from "../ops.ts";
import type { Ctx } from "./context.ts";
import { ownFlags, str, styleFlag } from "./shared.ts";

/** Where a new layer goes: after the layer before it, else before the first layer there is, else anywhere. */
function newLayerPlace(prev: string | undefined, order: readonly string[]): Record<string, string> {
  if (prev !== undefined) return { after: prev };
  if (order.length > 0) return { before: order[0] as string };
  return {};
}

/** The command that makes a new layer, with its label, styles, own look and place. */
function layerMade(
  l: Layer,
  text: string | undefined,
  at: { prev: string | undefined; order: readonly string[] },
): Op {
  const { prev, order } = at;
  return {
    op: "layer.set",
    ids: [l.id],
    ...(text === undefined ? {} : { label: text }),
    ...styleFlag(l.style),
    ...ownFlags(LAYER_ATTRIBUTES.own, undefined, l),
    ...newLayerPlace(prev, order),
  };
}

/** The command that moves a layer after the one before it, or first. */
function layerMoved(id: string, prev: string | undefined): Op {
  return prev === undefined
    ? { op: "layer.move", ids: [id], first: true }
    : { op: "layer.move", ids: [id], after: prev };
}

/** Notes the lane a new layer sits in: the one of the layers above and below it, when they share one. */
function newLayerLane(cx: Ctx, id: string, prev: string | undefined): void {
  const { order, laneOfLayer } = cx;
  const at = prev === undefined ? 0 : order.indexOf(prev) + 1;
  const above = laneOfLayer.get(order[at - 1] ?? "");
  laneOfLayer.set(
    id,
    above !== undefined && above === laneOfLayer.get(order[at] ?? "") ? above : undefined,
  );
}

/** Moves the layers out of step and makes the new ones, in their new order (step 4). */
export function layersMove(cx: Ctx): void {
  const { a, ops, order, aLayerIds, stay } = cx;
  a.layers.forEach((l, k) => {
    const prev = aLayerIds[k - 1];
    const known = order.includes(l.id);
    if (known && stay.has(l.id)) return;
    if (known) {
      order.splice(order.indexOf(l.id), 1);
      ops.push(layerMoved(l.id, prev));
    } else {
      ops.push(layerMade(l, labelOf(a, l.id)?.text, { prev, order }));
      newLayerLane(cx, l.id, prev);
    }
    const at = prev === undefined ? 0 : order.indexOf(prev) + 1;
    order.splice(at, 0, l.id);
  });
}

/** Says what changed of the label and look of each layer. */
export function layersSay(cx: Ctx): void {
  const { b, a, ops } = cx;
  for (const l of a.layers) {
    const was = b.layers.find((x) => x.id === l.id);
    // No operation takes a layer's label away, so a layer that has none was made without one.
    const text = labelOf(a, l.id)?.text;
    if (was !== undefined && text !== undefined && labelOf(b, was.id)?.text !== text) {
      ops.push({ op: "layer.set", ids: [l.id], label: text });
    }
    if (l.look !== was?.look) ops.push({ op: "layer.set", ids: [l.id], look: str(l.look) });
  }
}

/** Removes the layers that go, now empty (step 6). */
export function layersGo(cx: Ctx): void {
  const { b, ops, aLayerIds } = cx;
  // 6. Layers that go, now empty.
  for (const l of b.layers)
    if (!aLayerIds.includes(l.id)) ops.push({ op: "layer.remove", ids: [l.id] });
}
