import type { SizeMultiple, SizeStep } from "./node.ts";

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
  layer: ["marginTop", "marginRight", "marginBottom", "marginLeft"],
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
