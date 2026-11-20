// A text: its fields, its schema, its form in the .grafical file and the table of its operations.
// Its operations run in operations/apply/text.ts, its difference in operations/diff/text.ts
// and its rules over the whole diagram in operations/checks/texts.ts.

import { z } from "zod";
import type { Diagram } from "./diagram.ts";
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
