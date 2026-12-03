// The attributes a style holds, which an object may also hold itself: each declared once, with the attributes each
// sort holds of them, the references to another object's look and styles, and the words their flags take.
// A style, which is a look with an id, is in ../style.ts.

import { z } from "zod";
import { SIZE_STEPS } from "../../shapes/sizes.ts";
import { attribute, type Held, type Help, type Target, table } from "./attribute.ts";
import { nodeId } from "./fields.ts";
import { STYLE, type Words } from "./words.ts";
import { ref } from "./write.ts";

/** Three quarters: the one multiple below 1, since a smaller node would seldom fit its text (refused as `overflow`). */
const SIZE_THREE_QUARTERS = 0.75;
/** A quarter more: the first of the steps decision 080 sets between the size and twice it. */
const SIZE_A_QUARTER_MORE = 1.25;
/** Half again: the step decision 080 sets between a quarter more and twice the size. */
const SIZE_A_HALF_MORE = 1.5;

/** The multiples a node's width or height may take of the size it would otherwise have (specs/decisions, "A node's width and height take a multiple of its size"). */
export const SIZE_MULTIPLES = [
  SIZE_THREE_QUARTERS,
  SIZE_A_QUARTER_MORE,
  SIZE_A_HALF_MORE,
  2,
] as const;
export type SizeMultiple = (typeof SIZE_MULTIPLES)[number];

const color = z.string().regex(/^#[0-9a-fA-F]{3,8}$/);

/** The grid every margin and gap lies on, in pixels: the layout's 4 px grid, so that sides stay on it. */
const SPACE_GRID = 4;

/** The largest margin or gap a style may set, in pixels: a bound well past the spacing of any picture, so a slip is refused. */
const SPACE_MAX = 400;

/** The widest border a style may set, in pixels: a bound past any outline a picture draws, so a slip is refused. */
const BORDER_WIDTH_MAX = 8;

/** The most a size of a look may be, in pixels, such as a radius: a bound past any a picture draws, so a slip is refused. */
export const SIZE_MAX = 64;

/** A dash pattern as SVG writes it: the lengths of a dash and a gap, in turn, parted by spaces. */
export const DASH = /^\d+(\.\d+)?( \d+(\.\d+)?)*$/;

/** A margin or a gap: pixels on the 4 px grid, never negative (specs/decisions, "Styles set spacing as CSS does, and a later style wins"). */
export const space = z.number().int().min(0).max(SPACE_MAX).multipleOf(SPACE_GRID);

/** A multiple of a node's width or height (specs/decisions, "A node's width and height take a multiple of its size"). */
export const sizeMultiple = z.literal(SIZE_MULTIPLES);

/** The help of a look a type holds too, where `-` gives the type its base's: what it sets, and that. */
const base = (words: string, about: string): Help => ({
  words,
  about,
  by: { type: `${about}; - its base's` },
});

/**
 * A style's attributes, in the order of the file's `<style>` table: each is checked here as `style --set` checks it,
 * and its flag takes `-` to take it away.
 */
const STYLE_TABLE = {
  fill: attribute({ value: color, help: base("color", "#rrggbb") }),
  border: attribute({ value: color, help: base("color", "#rrggbb") }),
  borderWidth: attribute({
    value: z.number().min(0).max(BORDER_WIDTH_MAX),
    number: true,
    help: base("n", "0 to 8, and 0 draws none"),
  }),
  color: attribute({ value: color, help: base("color", "the text, or an edge's line") }),
  marginTop: attribute({
    value: space,
    number: true,
    help: { words: "px", about: "room above, a multiple of 4" },
  }),
  marginRight: attribute({
    value: space,
    number: true,
    help: { words: "px", about: "room on the right" },
  }),
  marginBottom: attribute({
    value: space,
    number: true,
    help: { words: "px", about: "room below" },
  }),
  marginLeft: attribute({
    value: space,
    number: true,
    help: { words: "px", about: "room on the left" },
  }),
  /** The diagram's space between two layers. */
  rowGap: attribute({
    value: space,
    number: true,
    help: { words: "px", about: "the diagram's room between two layers" },
  }),
  /** The diagram's space between two neighbouring nodes of a layer. */
  columnGap: attribute({
    value: space,
    number: true,
    help: { words: "px", about: "the diagram's room between two nodes of a layer" },
  }),
  /** A node's size step (specs/decisions, "A node's width and height take a multiple of its size"). */
  size: attribute({
    value: z.enum(SIZE_STEPS),
    help: { words: "size", about: "a node's size: s, m or l" },
  }),
  /** A multiple of a node's width. */
  width: attribute({
    value: sizeMultiple,
    number: true,
    help: { words: "n", about: "a node's width: 0.75, 1.25, 1.5 or 2 times its own" },
  }),
  /** A multiple of a node's height. */
  height: attribute({
    value: sizeMultiple,
    number: true,
    help: { words: "n", about: "a node's height: 0.75, 1.25, 1.5 or 2 times its own" },
  }),
};

export const STYLE_ATTRIBUTES = table(STYLE_TABLE);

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
export type Look = Held<typeof STYLE_TABLE>;

/** A style's attributes, in the order of the file's `<style>` table. */
export type StyleKey = keyof typeof STYLE_TABLE;
export const STYLE_KEYS = Object.keys(STYLE_TABLE) as StyleKey[];

/** A node's size attributes, which a node writes at its own place in its block and a style after its gaps. */
export const SIZE_KEYS = ["size", "width", "height"] as const;

/**
 * A style's attributes an object holds itself, over the styles it marks, as attributes of its sort's table
 * (specs/decisions, "Every attribute of a style may be set on the object itself"). Each means one thing on every sort
 * it fits: `fill`, `border` and `border-width` the inside and the outline, `color` the ink (the text, or an edge's
 * line), and a margin the room outside the object's own box on that side.
 */
export const own = <const K extends StyleKey>(...keys: K[]) =>
  Object.fromEntries(keys.map((k) => [k, { ...STYLE_TABLE[k], own: true, step: "looks" }])) as {
    [P in K]: (typeof STYLE_TABLE)[P] & { own: true; step: "looks" };
  };

/** The inside, the outline and the ink of an object, which it holds itself. */
export const OWN_LOOK = own("fill", "border", "borderWidth", "color");

/** The room outside an object's own box on each side, which it holds itself. */
export const OWN_MARGINS = own("marginTop", "marginRight", "marginBottom", "marginLeft");

/** The object of its own sort `sort` whose look an object follows (specs/decisions, "`like` follows an object's look and nothing else"). */
export const likeOf = (sort: Target) =>
  attribute({
    value: nodeId,
    write: ref,
    help: { words: sort, about: `follow another ${sort}'s look; - lets go` },
    to: [sort],
    step: "likes",
  });

/** The styles an object marks, a later one over an earlier one, which the file writes as `@a @b`. */
export const STYLE_MARKS = attribute({
  value: z.array(nodeId).min(1),
  words: STYLE,
  help: {
    words: "styles",
    about: "mark styles: a,b exactly these, +a adds one, -a takes one away, - clears them",
  },
  write: (v) => v.map(ref).join(" "),
  step: "looks",
  read: (raw) => (typeof raw === "string" ? raw.split(" ").map((x) => x.slice(1)) : undefined),
});

/** Every attribute of a style, checked as `style --set` checks it. */
export const styleFields = STYLE_ATTRIBUTES.schema;

/** A style's values (specs/decisions, "An object names the styles it uses"), which a type holds too, as attributes of a table. */
export const LOOK_TABLE = {
  fill: STYLE_TABLE.fill,
  border: STYLE_TABLE.border,
  borderWidth: STYLE_TABLE.borderWidth,
  color: STYLE_TABLE.color,
};

/** A node's size, which a style holds too, as attributes of a table: its step and the multiples of its width and height. */
export const SIZE_TABLE = {
  size: STYLE_TABLE.size,
  width: STYLE_TABLE.width,
  height: STYLE_TABLE.height,
};

/** A style's attributes as flags, checked as the file's are; `-` takes one away. */
export const STYLE_WORDS: Record<StyleKey, Words> = STYLE_ATTRIBUTES.words;
