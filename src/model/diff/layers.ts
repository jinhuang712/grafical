import type { Ctx } from "./context.ts";
import { ownFlags, str, styleFlag } from "./shared.ts";

export function layersMove(cx: Ctx): void {
  const { a, ops, order, laneOfLayer, aLayerIds, stay } = cx;
  a.layers.forEach((l, k) => {
    const prev = aLayerIds[k - 1];
    const known = order.includes(l.id);
    if (known && stay.has(l.id)) return;
    if (known) {
      order.splice(order.indexOf(l.id), 1);
      ops.push(
        prev === undefined
          ? { op: "layer.move", ids: [l.id], first: true }
          : { op: "layer.move", ids: [l.id], after: prev },
      );
    } else {
      ops.push({
        op: "layer.set",
        ids: [l.id],
        ...(l.label === undefined ? {} : { label: l.label }),
        ...styleFlag(l.style),
        ...ownFlags("layer", undefined, l),
        ...(prev !== undefined
          ? { after: prev }
          : order.length > 0
            ? { before: order[0] as string }
            : {}),
      });
      const at = prev === undefined ? 0 : order.indexOf(prev) + 1;
      const above = laneOfLayer.get(order[at - 1] ?? "");
      laneOfLayer.set(
        l.id,
        above !== undefined && above === laneOfLayer.get(order[at] ?? "") ? above : undefined,
      );
    }
    const at = prev === undefined ? 0 : order.indexOf(prev) + 1;
    order.splice(at, 0, l.id);
  });
}

export function layersSay(cx: Ctx): void {
  const { b, a, ops } = cx;
  for (const l of a.layers) {
    const was = b.layers.find((x) => x.id === l.id);
    // No operation takes a layer's label away, so a layer that has none was made without one.
    if (was !== undefined && l.label !== undefined && was.label !== l.label) {
      ops.push({ op: "layer.set", ids: [l.id], label: l.label });
    }
    if (l.look !== was?.look) ops.push({ op: "layer.set", ids: [l.id], look: str(l.look) });
  }
}

export function layersGo(cx: Ctx): void {
  const { b, ops, aLayerIds } = cx;
  // 6. Layers that go, now empty.
  for (const l of b.layers)
    if (!aLayerIds.includes(l.id)) ops.push({ op: "layer.remove", ids: [l.id] });
}
