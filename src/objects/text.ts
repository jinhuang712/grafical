// A text: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in operations/apply/text.ts and its difference in operations/diff/text.ts.

import { z } from "zod";
import type { OpError } from "../core/errors.ts";
import type { Diagram } from "./diagram.ts";
import { barLayers } from "./ends.ts";
import {
  attribute,
  attributeFields,
  attributeNames,
  attributeWords,
  copyAttributes,
  type Held,
  takeAttributes,
  writeAttributes,
} from "./file/attribute.ts";
import { EDGE_SIDES, nodeId, text } from "./file/fields.ts";
import { type Read, take } from "./file/read.ts";
import { closest } from "./file/suggest.ts";
import { ID, many, ON_OFF, PLACE, TEXT } from "./file/words.ts";
import { block, quote, ref } from "./file/write.ts";
import { ownTable } from "./style.ts";

/** The text's attributes after its id and its words, in the order of its block (specs/decisions, "An attribute is declared once, and its order is its block's"). */
const TEXT_FIELDS = {
  /** The layer whose order lists it. */
  layer: attribute({ value: nodeId, reset: false, write: ref }),
  /** The side of the picture it sits at, and from 0 to 1 along it where its own point meets the side's. */
  side: attribute({ value: z.enum(EDGE_SIDES), reset: false }),
  at: attribute({ value: z.number().min(0).max(1), number: true, reset: false }),
  /** true: a line below the picture, in the order the texts were made. */
  foot: attribute({ value: z.literal(true), words: ON_OFF, write: () => "true" }),
  ...ownTable("text"),
};

/**
 * A text (specs/decisions, "A text is the picture's own words, and a note is words about one object"): words of the picture's own about
 * no single object, with an ID of its own. It sits where the agent states (specs/decisions, "A text is the picture's own words, and
 * a note is words about one object"): in a cell of a layer, at a side of the picture or at its foot. A text has one place: `layer` (the layer's `order`
 * says where), `side` with `at`, or `foot`.
 */
export interface DiagramText extends Held<typeof TEXT_FIELDS> {
  id: string;
  text: string;
}

export const TEXT_PLACES = ["cell", "side", "foot"] as const;
export type TextPlace = (typeof TEXT_PLACES)[number];

/** Where a text sits. */
export function textPlace(t: DiagramText): TextPlace {
  if (t.layer !== undefined) return "cell";
  if (t.side !== undefined) return "side";
  return "foot";
}

/** A text: words of the picture's own, in one place (specs/decisions, "A text is the picture's own words, and a note is words about one object"). */
export const textSchema = z.strictObject({
  id: nodeId,
  text,
  ...attributeFields(TEXT_FIELDS),
});

/**
 * Text rules (specs/decisions, "A text is the picture's own words, and a note is words about one object"): a text has one place, a cell of a layer that
 * exists, a side with a fraction, or the foot, and its layer's order lists its members in the order of its nodes. No edge ends at a text.
 */
export function checkTexts(d: Diagram, index: number): OpError[] {
  return [
    ...(d.texts ?? []).flatMap((x, i) => [
      ...placeErrors(d, x, `texts[${i}]`, index),
      ...sideErrors(x, `texts[${i}]`, index),
    ]),
    ...d.layers.flatMap((l, li) => orderErrors(d, l, li, index)),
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
function orderErrors(
  d: Diagram,
  l: Diagram["layers"][number],
  li: number,
  index: number,
): OpError[] {
  const cell = (d.texts ?? []).filter((x) => x.layer === l.id).map((x) => x.id);
  if (l.order === undefined && cell.length === 0) return [];
  const nodes = l.nodes.map((n) => n.id);
  const order = l.order ?? [];
  const wholly =
    order.length === nodes.length + cell.length &&
    [...nodes, ...cell].every((id) => order.includes(id)) &&
    order.filter((id) => nodes.includes(id)).join("\u0000") === nodes.join("\u0000");
  if (wholly) return [];
  return [
    {
      code: "bad-value",
      index,
      field: `layers[${li}].order`,
      found: order.join(","),
      facts: { allowed: [...nodes, ...cell] },
    },
  ];
}

/** A text of a parsed file, as the model holds it. */
export function buildText(x: z.output<typeof textSchema>): DiagramText {
  const t: DiagramText = { id: x.id, text: x.text };
  copyAttributes(TEXT_FIELDS, x, t);
  return t;
}

// Texts (specs/decisions, "A text is the picture's own words, and a note is words about one object"): words of the
// picture's own with an ID of their own. A text in a cell is a member of its layer's order, which lists it with the
// nodes (specs/grafical-file.md, "A place as a relation"); a text at a side or at the foot belongs to no layer.

/** The texts that sit in a layer's cells, in creation order. */
export function cellTexts(d: Diagram, layer: string): DiagramText[] {
  return (d.texts ?? []).filter((t) => t.layer === layer);
}

/** The attribute names a text block takes in the file. */
export const TEXT_ATTRS = ["text", ...attributeNames(TEXT_FIELDS)];

/** The file blocks of the diagram's texts. */
export function writeTexts(d: Diagram): string[] {
  return (d.texts ?? []).map((t) =>
    block("text", t.id, [["text", quote(t.text)], ...writeAttributes(TEXT_FIELDS, t)]),
  );
}

/** The texts of a file, as raw objects for the schema to check. */
export function readTexts(r: Read): Record<string, unknown>[] {
  return r.of("text").map((b) => {
    const o: Record<string, unknown> = { id: b.id };
    take(b, { text: "text" }, o);
    takeAttributes(b, TEXT_FIELDS, o);
    return o;
  });
}

const { layer, side, at, foot, ...own } = attributeWords(TEXT_FIELDS);

/** The operations on a text, by name, as the command line takes them. */
export const TEXT_OPS = {
  "text.set": many(ID, { text: TEXT, layer, ...PLACE, side, at, foot, ...own }),
  "text.move": many(ID, { layer, ...PLACE, side, at, foot }),
  "text.remove": many(ID, {}),
};
