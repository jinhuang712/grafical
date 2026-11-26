// A style: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in operations/apply/style.ts and its difference in operations/diff/style.ts.
// The attributes it holds are in file/style-attributes.ts.

import { z } from "zod";
import { nodeId } from "../file/fields.ts";
import type { Read } from "../file/read.ts";
import { type Look, STYLE_ATTRIBUTES, STYLE_WORDS, styleFields } from "../file/style-attributes.ts";
import { ID, many } from "../file/words.ts";
import { block } from "../file/write.ts";

/**
 * A named look that objects mark (specs/decisions, "An object names the styles it uses", "Styles set spacing as CSS
 * does, and a later style wins"). Spacing is in pixels on the 4 px grid. An attribute that does not apply to the
 * object marking it is left out, as in CSS.
 */
export interface Style extends Look {
  id: string;
}

export const styleSchema = z.strictObject({ id: nodeId, ...styleFields });

/** A style of a parsed file, as the model holds it. */
export function buildStyle(s: z.output<typeof styleSchema>): Style {
  return Object.fromEntries(
    Object.entries(s).filter(([, v]) => v !== undefined),
  ) as unknown as Style;
}

/** The attribute names a style block takes in the file. */
export const STYLE_ATTRS = STYLE_ATTRIBUTES.names;

/** The style blocks of the file, in the diagram's order of styles. */
export function writeStyles(styles: readonly Style[] | undefined): string[] {
  return (styles ?? []).map((s) => block("style", s.id, STYLE_ATTRIBUTES.write(s)));
}

/** The styles of a file, as raw objects for the schema to check. */
export function readStyles(r: Read): Record<string, unknown>[] {
  return r.of("style").map((b) => {
    const o: Record<string, unknown> = { id: b.id };
    STYLE_ATTRIBUTES.take(b, o);
    return o;
  });
}

/** The operations on a style, by name, as the command line takes them. */
export const STYLE_OPS = {
  "style.set": many(ID, STYLE_WORDS),
  "style.move": many(ID, { before: ID, after: ID }),
  "style.remove": many(ID, {}),
};
