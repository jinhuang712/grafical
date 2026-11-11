// A text: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in apply/text.ts and its difference in diff/text.ts.

import { z } from "zod";
import type { OpError } from "../../errors.ts";
import { barLayers } from "../ends.ts";
import { EDGE_SIDES, type EdgeSide, nodeId, text } from "../fields.ts";
import { type Read, take } from "../file/read.ts";
import { block, flag, num, opt, quote } from "../file/write.ts";
import { closest } from "../suggest.ts";
import { ID, many, ON_OFF, PLACE, TEXT, words } from "../words.ts";
import type { Diagram } from "./diagram.ts";
import type { Own } from "./style.ts";
import { copyOwn, own, ownAttrs, ownFields, ownWords, takeOwn } from "./style.ts";

/**
 * A text (specs/decisions, "A text is the picture's own words, and a note is words about one object"): words of the picture's own about
 * no single object, with an ID of its own. It sits where the agent states (specs/decisions, "A text sits in a cell, at a side of the
 * picture or at its foot"): in a cell of a layer, at a side of the picture or at its foot. A text has one place: `layer` (the layer's `order`
 * says where), `side` with `at`, or `foot`.
 */
export interface DiagramText extends Own<"text"> {
  id: string;
  text: string;
  /** The layer whose order lists it. */
  layer?: string;
  /** The side of the picture it sits at, and from 0 to 1 along it where its own point meets the side's. */
  side?: EdgeSide;
  at?: number;
  /** true: a line below the picture, in the order the texts were made. */
  foot?: true;
}

export const TEXT_PLACES = ["cell", "side", "foot"] as const;
export type TextPlace = (typeof TEXT_PLACES)[number];

/** Where a text sits. */
export function textPlace(t: DiagramText): TextPlace {
  return t.layer !== undefined ? "cell" : t.side !== undefined ? "side" : "foot";
}

/** A text: words of the picture's own, in one place (specs/decisions, "A text sits in a cell, at a side of the picture or at its foot"). */
export const textSchema = z.strictObject({
  id: nodeId,
  text,
  layer: nodeId.optional(),
  side: z.enum(EDGE_SIDES).optional(),
  at: z.number().min(0).max(1).optional(),
  foot: z.literal(true).optional(),
  ...ownFields("text"),
});

/**
 * Text rules (specs/decisions, "A text sits in a cell, at a side of the picture or at its foot"): a text has one place, a cell of a layer that
 * exists, a side with a fraction, or the foot, and its layer's order lists its members in the order of its nodes. No edge ends at a text.
 */
export function checkTexts(d: Diagram, index: number): OpError[] {
  const errors: OpError[] = [];
  (d.texts ?? []).forEach((x, i) => {
    const field = `texts[${i}]`;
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
    if (x.side !== undefined && x.at === undefined) {
      errors.push({ code: "missing-field", index, field: `${field}.at`, found: "" });
    }
    if (x.side === undefined && x.at !== undefined) {
      errors.push({ code: "missing-field", index, field: `${field}.side`, found: "" });
    }
  });
  d.layers.forEach((l, li) => {
    const cell = (d.texts ?? []).filter((x) => x.layer === l.id).map((x) => x.id);
    if (l.order === undefined && cell.length === 0) return;
    const nodes = l.nodes.map((n) => n.id);
    const order = l.order ?? [];
    const wholly =
      order.length === nodes.length + cell.length &&
      [...nodes, ...cell].every((id) => order.includes(id)) &&
      order.filter((id) => nodes.includes(id)).join("\u0000") === nodes.join("\u0000");
    if (!wholly) {
      errors.push({
        code: "bad-value",
        index,
        field: `layers[${li}].order`,
        found: order.join(","),
        facts: { allowed: [...nodes, ...cell] },
      });
    }
  });
  return errors;
}

/** A text of a parsed file, as the model holds it. */
export function buildText(x: z.output<typeof textSchema>): DiagramText {
  const t: DiagramText = { id: x.id, text: x.text };
  if (x.layer !== undefined) t.layer = x.layer;
  if (x.side !== undefined) t.side = x.side;
  if (x.at !== undefined) t.at = x.at;
  if (x.foot === true) t.foot = true;
  copyOwn("text", x, t);
  return t;
}

// Texts (specs/decisions, "A text sits in a cell, at a side of the picture or at its foot", "A text is the picture's own words, and a note is words
// about one object"): words of the picture's own with an ID of their own. A text in a cell is a member of its layer's order, which lists it
// with the nodes (specs/grafical-file.md, "Position as a relation"); a text at a side or at the foot belongs to no layer.

/** The texts that sit in a layer's cells, in creation order. */
export function cellTexts(d: Diagram, layer: string): DiagramText[] {
  return (d.texts ?? []).filter((t) => t.layer === layer);
}

/** The texts at the foot, in the order they were made. */
export function footTexts(d: Diagram): DiagramText[] {
  return (d.texts ?? []).filter((t) => t.foot === true);
}

export const TEXT_ATTRS = ["text", "layer", "side", "at", "foot", ...ownAttrs("text")];

export function writeTexts(d: Diagram): string[] {
  return (d.texts ?? []).map((t) =>
    block("text", t.id, [
      ["text", quote(t.text)],
      ["layer", opt(t.layer)],
      ["side", t.side],
      ["at", num(t.at)],
      ["foot", flag(t.foot)],
      ...own("text", t),
    ]),
  );
}

export function readTexts(r: Read): Record<string, unknown>[] {
  return r.of("text").map((b) => {
    const o: Record<string, unknown> = { id: b.id };
    take(b, { text: "text", layer: "layer", side: "side", at: "at", foot: "foot" }, o);
    takeOwn(b, "text", o);
    return o;
  });
}

/** The operations on a text, by name, as the command line takes them. */
export const TEXT_OPS = {
  "text.set": many(ID, {
    text: TEXT,
    layer: ID,
    ...PLACE,
    side: words(z.enum(EDGE_SIDES)),
    at: words(z.number().min(0).max(1), { number: true }),
    foot: ON_OFF,
    ...ownWords("text"),
  }),
  "text.move": many(ID, {
    layer: ID,
    ...PLACE,
    side: words(z.enum(EDGE_SIDES)),
    at: words(z.number().min(0).max(1), { number: true }),
    foot: ON_OFF,
  }),
  "text.remove": many(ID, {}),
};
