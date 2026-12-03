// A text: its fields, its schema, its form in the .grafical file and the table of its operations.
// Its operations run in operations/apply/text.ts, its difference in operations/diff/text.ts
// and its rules over the whole diagram in operations/checks/texts.ts.

import { z } from "zod";
import { attribute, type Held, table } from "../file/attribute.ts";
import { EDGE_SIDES, nodeId, text } from "../file/fields.ts";
import type { Read } from "../file/read.ts";
import { OWN_LOOK } from "../file/style-attributes.ts";
import { ID, many, ON_OFF, PLACE } from "../file/words.ts";
import { block, quote, ref } from "../file/write.ts";

/** The text's attributes after its id, in the order of its block (specs/decisions, "An attribute is declared once, and its order is its block's"). */
const TEXT_FIELDS = {
  /** Its words, which the head of its line in `show` says. */
  text: {
    ...attribute({
      value: text,
      reset: false,
      write: quote,
      head: "quoted",
      help: { words: "text", about: "its words; \\n breaks a line" },
    }),
    required: true as const,
  },
  /** The layer whose order lists it, and whose line in `show` lists it too. */
  layer: attribute({
    value: nodeId,
    reset: false,
    write: ref,
    head: "listed",
    help: {
      words: "layer",
      about: "a cell of this layer, with --first, --last, --before or --after",
    },
  }),
  /** The side of the picture it sits at, and from 0 to 1 along it where its own point meets the side's. */
  side: attribute({
    value: z.enum(EDGE_SIDES),
    reset: false,
    help: { words: "side", about: "top, bottom, left or right of the picture, with --at" },
  }),
  at: attribute({
    value: z.number().min(0).max(1),
    number: true,
    reset: false,
    help: { words: "at", about: "from 0 to 1 along the side" },
  }),
  /** true: a line below the picture, in the order the texts were made. */
  foot: attribute({
    value: z.literal(true),
    words: ON_OFF,
    write: () => "true",
    help: { words: "on|off", about: "a line below the picture, in the order the texts were made" },
  }),
  ...OWN_LOOK,
};

export const TEXT_ATTRIBUTES = table(TEXT_FIELDS);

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
  ...TEXT_ATTRIBUTES.schema,
});

/** A text of a parsed file, as the model holds it. */
export function buildText(x: z.output<typeof textSchema>): DiagramText {
  const t: DiagramText = { id: x.id, text: x.text };
  TEXT_ATTRIBUTES.copy(x, t);
  return t;
}

// Texts (specs/decisions, "A text is the picture's own words, and a note is words about one object"): words of the
// picture's own with an ID of their own. A text in a cell is a member of its layer's order, which lists it with the
// nodes (specs/grafical-file.md, "A place as a relation"); a text at a side or at the foot belongs to no layer.

/** The texts that sit in a layer's cells, in creation order. */
export function cellTexts(texts: readonly DiagramText[] | undefined, layer: string): DiagramText[] {
  return (texts ?? []).filter((t) => t.layer === layer);
}

/** The attribute names a text block takes in the file. */
export const TEXT_ATTRS = TEXT_ATTRIBUTES.names;

/** The file blocks of the diagram's texts. */
export function writeTexts(texts: readonly DiagramText[] | undefined): string[] {
  return (texts ?? []).map((t) => block("text", t.id, TEXT_ATTRIBUTES.write(t)));
}

/** The texts of a file, as raw objects for the schema to check. */
export function readTexts(r: Read): Record<string, unknown>[] {
  return r.of("text").map((b) => {
    const o: Record<string, unknown> = { id: b.id };
    TEXT_ATTRIBUTES.take(b, o);
    return o;
  });
}

const { text: words, layer, side, at, foot, ...own } = TEXT_ATTRIBUTES.words;

/** The operations on a text, by name, as the command line takes them. */
export const TEXT_OPS = {
  "text.set": many(ID, { text: words, layer, ...PLACE, side, at, foot, ...own }),
  "text.move": many(ID, { layer, ...PLACE, side, at, foot }),
  "text.remove": many(ID, {}),
};
