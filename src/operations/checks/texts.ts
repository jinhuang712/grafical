// The texts (specs/decisions, "A text is the picture's own words, and a note is words about one object"), checked over
// the whole diagram: the place of each and the orders of the layers that hold them.

import type { OpError } from "../../core/errors.ts";
import { barLayers } from "../../objects/bars.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { closest } from "../../objects/file/suggest.ts";
import { nodesIn, orderIn } from "../../objects/places.ts";
import { orderId } from "../../objects/regions/layer.ts";
import type { DiagramText } from "../../objects/texts/text.ts";

/**
 * Text rules (specs/decisions, "A text is the picture's own words, and a note is words about one object"): a text has one place, a cell of a layer that
 * exists, a side with a fraction, or the foot, and its layer's order lists its members in the order of its nodes. No edge ends at a text.
 */
export function checkTexts(d: Diagram, index: number): OpError[] {
  return [
    ...(d.texts ?? []).flatMap((x) => [
      ...placeErrors(d, x, `text ${x.id}`, index),
      ...sideErrors(x, `text ${x.id}`, index),
    ]),
    ...d.layers.flatMap((l) => orderErrors(d, l, index)),
  ];
}

/** The errors of a text's place: more than one place or none, a layer that does not exist, or a bar. */
function placeErrors(d: Diagram, x: DiagramText, field: string, index: number): OpError[] {
  const errors: OpError[] = [];
  const named = [
    x.layer !== undefined ? "layer" : undefined,
    x.side !== undefined ? "side" : undefined,
    x.foot === true ? "foot" : undefined,
  ].filter((k): k is string => k !== undefined);
  if (named.length > 1) {
    errors.push({
      code: "conflicting-position",
      index,
      field,
      found: named.join(","),
      facts: { max: 1, text: x.id },
    });
  } else if (named.length === 0) {
    errors.push({
      code: "missing-field",
      index,
      field: `${field}.place`,
      found: "",
      facts: { allowed: ["layer", "side", "foot"], text: x.id },
    });
  } else if (x.layer !== undefined && !d.layers.some((l) => l.id === x.layer)) {
    errors.push({
      code: "unknown-layer",
      index,
      field: `${field}.layer`,
      found: x.layer,
      facts: {
        near: closest(
          x.layer,
          d.layers.map((l) => l.id),
        ),
      },
    });
  }
  // A bar is a layer with no node that an edge ends at or that has a look: one bar high, so it holds no text.
  if (x.layer !== undefined && barLayers(d).has(x.layer)) {
    errors.push({
      code: "text-in-bar",
      index,
      field: `${field}.layer`,
      found: x.layer,
      facts: { layer: x.layer, text: x.id },
    });
  }
  return errors;
}

/** The errors of a text at a side: a side with no fraction along it, or a fraction with no side. */
function sideErrors(x: DiagramText, field: string, index: number): OpError[] {
  const errors: OpError[] = [];
  if (x.side !== undefined && x.at === undefined) {
    errors.push({ code: "missing-field", index, field: `${field}.at`, found: "" });
  }
  if (x.side === undefined && x.at !== undefined) {
    errors.push({ code: "missing-field", index, field: `${field}.side`, found: "" });
  }
  return errors;
}

/** The error of a layer whose order does not list its nodes, in their order, and its texts, once each. */
function orderErrors(d: Diagram, l: Diagram["layers"][number], index: number): OpError[] {
  const cell = (d.texts ?? []).filter((x) => x.layer === l.id).map((x) => x.id);
  const kept = orderIn(d, l);
  if (kept === undefined && cell.length === 0) return [];
  const nodes = nodesIn(d, l).map((n) => n.id);
  const order = kept ?? [];
  const wholly =
    order.length === nodes.length + cell.length &&
    [...nodes, ...cell].every((id) => order.includes(id)) &&
    order.filter((id) => nodes.includes(id)).join("\u0000") === nodes.join("\u0000");
  if (wholly) return [];
  return [
    {
      code: "bad-value",
      index,
      field: `order ${orderId(l.id)}`,
      found: order.join(","),
      facts: { allowed: [...nodes, ...cell] },
    },
  ];
}
