// A style: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in apply/style.ts and its difference in diff/style.ts.

import { z } from "zod";
import { nodeId } from "../fields.ts";
import { type Block, type Read, take } from "../file/read.ts";
import { type Attr, block, kebab, num } from "../file/write.ts";
import { ID, many, resettable, type Words } from "../words.ts";
import type { Diagram } from "./diagram.ts";

/**
 * A named look that objects mark (specs/decisions, "An object names the styles it uses", "Styles set spacing as CSS
 * does, and a later style wins"). Spacing is in pixels on the 4 px grid. An attribute that does not apply to the
 * object marking it is left out, as in CSS.
 */
export interface Style {
  id: string;
  fill?: string;
  border?: string;
  borderWidth?: number;
  color?: string;
  marginTop?: number;
  marginRight?: number;
  marginBottom?: number;
  marginLeft?: number;
  /** The diagram's space between two layers. */
  rowGap?: number;
  /** The diagram's space between two neighbouring nodes of a layer. */
  columnGap?: number;
  /** A node's size step (specs/decisions, "A node's width and height take a multiple of its size"). */
  size?: SizeStep;
  /** A multiple of a node's width. */
  width?: SizeMultiple;
  /** A multiple of a node's height. */
  height?: SizeMultiple;
}

/** A style's spacing attributes, as the file and the command line write them. */
export const SPACING_KEYS = [
  "marginTop",
  "marginRight",
  "marginBottom",
  "marginLeft",
  "rowGap",
  "columnGap",
] as const;
export type SpacingKey = (typeof SPACING_KEYS)[number];

/** What a style sets. */
export type Look = Omit<Style, "id">;

/** A style's attributes, in the order of the file's `<style>` table. */
export const STYLE_KEYS = [
  "fill",
  "border",
  "borderWidth",
  "color",
  "marginTop",
  "marginRight",
  "marginBottom",
  "marginLeft",
  "rowGap",
  "columnGap",
  "size",
  "width",
  "height",
] as const;
export type StyleKey = (typeof STYLE_KEYS)[number];

/** A node's size attributes, which a node writes at its own place in its block and a style after its gaps. */
export const SIZE_KEYS = ["size", "width", "height"] as const;

/**
 * The attributes of a style each sort also holds itself, over the styles it marks, in the order of the `<style>`
 * table (specs/decisions, "Every attribute of a style may be set on the object itself"). Each means one thing on every
 * sort it fits: `fill`, `border` and `border-width` the inside and the outline, `color` the ink (the text, or an
 * edge's line), and a margin the room outside the object's own box on that side. `label` is an edge's label, which
 * holds its own under the edge's `labelLook`.
 */
export const OWN_KEYS = {
  diagram: ["marginTop", "marginRight", "marginBottom", "marginLeft", "rowGap", "columnGap"],
  layer: [
    "fill",
    "border",
    "borderWidth",
    "color",
    "marginTop",
    "marginRight",
    "marginBottom",
    "marginLeft",
  ],
  node: [
    "fill",
    "border",
    "borderWidth",
    "color",
    "marginTop",
    "marginRight",
    "marginBottom",
    "marginLeft",
  ],
  edge: ["color"],
  group: [
    "fill",
    "border",
    "borderWidth",
    "color",
    "marginTop",
    "marginRight",
    "marginBottom",
    "marginLeft",
  ],
  lane: [
    "fill",
    "border",
    "borderWidth",
    "color",
    "marginTop",
    "marginRight",
    "marginBottom",
    "marginLeft",
  ],
  column: ["marginTop", "marginRight", "marginBottom", "marginLeft"],
  label: ["fill", "border", "borderWidth", "color"],
  text: ["fill", "border", "borderWidth", "color"],
} as const satisfies Record<string, readonly StyleKey[]>;
export type OwnSort = keyof typeof OWN_KEYS;

/** What an object of a sort holds of a style's attributes itself. */
export type Own<S extends OwnSort> = Pick<Look, (typeof OWN_KEYS)[S][number]>;

export const SIZE_STEPS = ["s", "m", "l"] as const;
export type SizeStep = (typeof SIZE_STEPS)[number];

/** The multiples a node's width or height may take of the size it would otherwise have (specs/decisions, "A node's width and height take a multiple of its size"). */
export const SIZE_MULTIPLES = [0.75, 1.25, 1.5, 2] as const;
export type SizeMultiple = (typeof SIZE_MULTIPLES)[number];

const COLOR = /^#[0-9a-fA-F]{3,8}$/;

/** A style's values (specs/decisions, "An object names the styles it uses"). */
export const lookFields = {
  fill: z.string().regex(COLOR).optional(),
  border: z.string().regex(COLOR).optional(),
  borderWidth: z.number().min(0).max(8).optional(),
  color: z.string().regex(COLOR).optional(),
};

/** A margin or a gap: pixels on the 4 px grid, never negative (specs/decisions, "Styles set spacing as CSS does, and a later style wins"). */
export const space = z.number().int().min(0).max(400).multipleOf(4);

export const spaceFields = {
  marginTop: space.optional(),
  marginRight: space.optional(),
  marginBottom: space.optional(),
  marginLeft: space.optional(),
  rowGap: space.optional(),
  columnGap: space.optional(),
};

/** A multiple of a node's width or height (specs/decisions, "A node's width and height take a multiple of its size"). */
export const sizeMultiple = z.literal(SIZE_MULTIPLES);

/** A node's size: its step and the multiples of its width and height. */
export const sizeFields = {
  size: z.enum(SIZE_STEPS).optional(),
  width: sizeMultiple.optional(),
  height: sizeMultiple.optional(),
};

/** Every attribute of a style, checked as `style --set` checks it. */
export const styleFields = { ...lookFields, ...spaceFields, ...sizeFields };

/** The schema of what a sort holds of a style's attributes itself (specs/decisions, "Every attribute of a style may be set on the object itself"). */
export function ownFields<S extends OwnSort>(
  sort: S,
): { [K in (typeof OWN_KEYS)[S][number]]: (typeof styleFields)[K] } {
  return Object.fromEntries(OWN_KEYS[sort].map((k) => [k, styleFields[k]])) as {
    [K in (typeof OWN_KEYS)[S][number]]: (typeof styleFields)[K];
  };
}

/** Copies what an object holds of a style's attributes itself, in the table's order. */
export function copyOwn(sort: OwnSort, from: object, to: object): void {
  const src = from as Record<string, unknown>;
  const dst = to as Record<string, unknown>;
  for (const k of OWN_KEYS[sort]) if (src[k] !== undefined) dst[k] = src[k];
}

export const styleSchema = z.strictObject({
  id: nodeId,
  ...lookFields,
  ...spaceFields,
  ...sizeFields,
});

/** A style of a parsed file, as the model holds it. */
export function buildStyle(s: z.output<typeof styleSchema>): Style {
  return Object.fromEntries(
    Object.entries(s).filter(([, v]) => v !== undefined),
  ) as unknown as Style;
}

export const STYLE_ATTRS = [
  "fill",
  "border",
  "border-width",
  "color",
  "margin-top",
  "margin-right",
  "margin-bottom",
  "margin-left",
  "row-gap",
  "column-gap",
  "size",
  "width",
  "height",
];

export function writeStyles(d: Diagram): string[] {
  return (d.styles ?? []).map((s) =>
    block("style", s.id, [
      ["fill", s.fill],
      ["border", s.border],
      ["border-width", num(s.borderWidth)],
      ["color", s.color],
      ["margin-top", num(s.marginTop)],
      ["margin-right", num(s.marginRight)],
      ["margin-bottom", num(s.marginBottom)],
      ["margin-left", num(s.marginLeft)],
      ["row-gap", num(s.rowGap)],
      ["column-gap", num(s.columnGap)],
      ["size", s.size],
      ["width", num(s.width)],
      ["height", num(s.height)],
    ]),
  );
}

export function readStyles(r: Read): Record<string, unknown>[] {
  return r.of("style").map((b) => {
    const o: Record<string, unknown> = { id: b.id };
    take(
      b,
      {
        fill: "fill",
        border: "border",
        "border-width": "borderWidth",
        color: "color",
        "margin-top": "marginTop",
        "margin-right": "marginRight",
        "margin-bottom": "marginBottom",
        "margin-left": "marginLeft",
        "row-gap": "rowGap",
        "column-gap": "columnGap",
        size: "size",
        width: "width",
        height: "height",
      },
      o,
    );
    return o;
  });
}

/**
 * What an object holds of a style's attributes itself, in the order of the `<style>` table (specs/decisions, "Every
 * attribute of a style may be set on the object itself"). It comes right before the object's `like` and `style`.
 */
export function own(sort: OwnSort, o: object | undefined): Attr[] {
  const v = (o ?? {}) as Record<string, unknown>;
  return OWN_KEYS[sort].map((k): Attr => [kebab(k), v[k] === undefined ? undefined : String(v[k])]);
}

/** The file's names of what a sort holds of a style's attributes itself. */
export const ownAttrs = (sort: OwnSort): string[] => OWN_KEYS[sort].map(kebab);

/** What a block holds of a style's attributes itself, as the model names them. */
export function takeOwn(b: Block, sort: OwnSort, o: Record<string, unknown>): void {
  take(b, Object.fromEntries(OWN_KEYS[sort].map((k) => [kebab(k), k])), o);
}

/** A style's attributes as flags, checked as the file's are; `-` takes one away. */
export const STYLE_WORDS: Record<StyleKey, Words> = {
  fill: resettable(lookFields.fill),
  border: resettable(lookFields.border),
  borderWidth: resettable(lookFields.borderWidth, true),
  color: resettable(lookFields.color),
  marginTop: resettable(space, true),
  marginRight: resettable(space, true),
  marginBottom: resettable(space, true),
  marginLeft: resettable(space, true),
  rowGap: resettable(space, true),
  columnGap: resettable(space, true),
  size: resettable(z.enum(SIZE_STEPS)),
  width: resettable(sizeMultiple, true),
  height: resettable(sizeMultiple, true),
};

/**
 * The flags of a style's attributes that a sort holds itself (specs/decisions, "Every attribute of a style may be set
 * on the object itself"); `-` gives one back to its styles.
 */
export const ownWords = <S extends OwnSort>(sort: S) =>
  Object.fromEntries(OWN_KEYS[sort].map((k) => [k, STYLE_WORDS[k]])) as {
    [K in (typeof OWN_KEYS)[S][number]]: Words;
  };

/** The operations on a style, by name, as the command line takes them. */
export const STYLE_OPS = {
  "style.set": many(ID, STYLE_WORDS),
  "style.move": many(ID, { before: ID, after: ID }),
  "style.remove": many(ID, {}),
};
