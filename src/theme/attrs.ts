// What a stylesheet's attributes are: for each block a stylesheet may hold, the attributes it may set, the place each lands
// in a theme and the kind of value it takes (specs/decisions, "A stylesheet is a .grafical file, and the built-in ones form a library").

import { WEIGHT_LEVEL, WEIGHT_MAX, WEIGHT_MIN } from "../objects/edge.ts";
import { SHAPES, type Shape } from "../shapes/index.ts";

/** What a value must be. */
export type Kind =
  | "color"
  | "size"
  | "width"
  | "dash"
  | "text-size"
  | "text-weight"
  | "nesting"
  | "space"
  | "shape"
  | "head";

/** The most a margin or a gap may be, in pixels. */
export const SPACE_MAX = 400;

/**
 * The spacing attributes as the file writes them, with the field each sets (specs/decisions, "Styles set spacing as
 * CSS does, and a later style wins"). The diagram's type gives every one; a style may give any.
 */
export const SPACE_ATTRS = {
  "margin-top": "marginTop",
  "margin-right": "marginRight",
  "margin-bottom": "marginBottom",
  "margin-left": "marginLeft",
  "row-gap": "rowGap",
  "column-gap": "columnGap",
} as const;

/** A node's size, which a style may give the nodes that mark it (specs/decisions, "A node's width and height take a multiple of its size"). */
export const SIZE_ATTRS = { size: "size", width: "width", height: "height" } as const;

/** What a style may say beside its spacing. */
export const STYLE_LOOKS = {
  fill: "fill",
  border: "border",
  "border-width": "borderWidth",
  color: "color",
} as const;

export interface Attr {
  /** Where it lands in a theme: under `paint` or `type`. */
  path: string[];
  kind: Kind;
  /** A factor from the written value to the stored one: an arrowhead is written whole and stored by half. */
  scale?: number;
}

const a = (kind: Kind, ...path: string[]): Attr => ({ path, kind });

/** A text role's size and weight under two attribute names. */
function text(role: string, prefix = "text"): Record<string, Attr> {
  return {
    [`${prefix}-size`]: a("text-size", "type", role, "size"),
    [`${prefix}-weight`]: a("text-weight", "type", role, "weight"),
  };
}

function box(key: string): Record<string, Attr> {
  return {
    fill: a("color", "paint", key, "fill"),
    border: a("color", "paint", key, "stroke"),
    "border-width": a("size", "paint", key, "strokeWidth"),
    radius: a("size", "paint", key, "radius"),
  };
}

/** Text that stands alone: the title, the subtitle, notes, a text of the picture's own and the legend. */
export const WORDS = {
  title: "title",
  subtitle: "subtitle",
  note: "note",
  text: "text",
  legend: "legend",
} as const;

/** The attributes of the diagram's own type: its background, its muted text and its spacing. */
function diagramAttrs(): Record<string, Attr> {
  return {
    fill: a("color", "paint", "background"),
    muted: a("color", "paint", "text", "groupLabelMuted"),
    ...Object.fromEntries(
      Object.entries(SPACE_ATTRS).map(([name, key]) => [name, a("space", "space", key)]),
    ),
  };
}

/** The legend's text, and the frame of its own (specs/decisions, "A legend is a grid beside the title unless the agent states otherwise"). */
function legendAttrs(): Record<string, Attr> {
  const id = "legend";
  return {
    color: a("color", "paint", "text", id),
    fill: a("color", "paint", "legend", "fill"),
    border: a("color", "paint", "legend", "stroke"),
    ...text(id),
  };
}

/** A group's frame, its label and its nesting. */
function groupAttrs(): Record<string, Attr> {
  return {
    ...box("group"),
    color: a("color", "paint", "text", "groupLabel"),
    nesting: a("nesting", "paint", "nesting"),
    ...text("group-label"),
    ...text("group-sublabel", "sublabel"),
  };
}

/** A band's box and its layer label. */
function bandAttrs(): Record<string, Attr> {
  return { ...box("band"), ...text("layer-label") };
}

/** A lane's box, its header and its label. */
function laneAttrs(): Record<string, Attr> {
  return {
    ...box("lane"),
    "head-fill": a("color", "paint", "lane", "headFill"),
    color: a("color", "paint", "text", "laneLabel"),
    ...text("lane-label"),
  };
}

/** What every node shares, whatever its kind. */
function nodeAttrs(): Record<string, Attr> {
  return {
    radius: a("size", "paint", "node", "radius"),
    "border-width": a("size", "paint", "node", "strokeWidth"),
    color: a("color", "paint", "text", "nodeLabel"),
    "sublabel-color": a("color", "paint", "text", "nodeSublabel"),
    ...text("node-label"),
    ...text("node-sublabel", "sublabel"),
  };
}

/**
 * What sets one type of node apart: its paint, and the radius of its corners when it draws the round shape. Only a
 * built-in stylesheet declares a type of node, by the shape it draws, and `shape` is "declared" for its block.
 */
export function nodeKindAttrs(id: string, shape: Shape | "declared"): Record<string, Attr> {
  const declares = shape === "declared";
  return {
    ...(declares ? { shape: a("shape", "paint", "node", "kinds", id, "shape") } : {}),
    fill: a("color", "paint", "node", "kinds", id, "fill"),
    border: a("color", "paint", "node", "kinds", id, "stroke"),
    dash: a("dash", "paint", "node", "kinds", id, "dash"),
    ...(declares || shape === "round"
      ? { radius: a("size", "paint", "node", "kinds", id, "radius") }
      : {}),
  };
}

/** What every edge shares, whatever its kind. */
function edgeAttrs(): Record<string, Attr> {
  return {
    radius: a("size", "paint", "edge", "cornerRadius"),
    "label-color": a("color", "paint", "text", "edgeLabel"),
    "label-fill": a("color", "paint", "edge", "labelBackground", "fill"),
    "label-pad-x": a("size", "paint", "edge", "labelBackground", "padX"),
    "label-pad-y": a("size", "paint", "edge", "labelBackground", "padY"),
    "label-radius": a("size", "paint", "edge", "labelBackground", "radius"),
    ...text("edge-label"),
  };
}

/**
 * What sets one type of edge apart: its color, its dash when it is dashed, and whether it draws an arrowhead. Only a
 * built-in stylesheet declares a type of edge, its dash and its head, and `dashed` is "declared" for its block: a dashed
 * type keeps its dash, and a solid one never takes one (DESIGNS.md, "Looks are free, while shape and dash follow the type").
 */
export function edgeKindAttrs(id: string, dashed: boolean | "declared"): Record<string, Attr> {
  const declares = dashed === "declared";
  return {
    color: a("color", "paint", "edge", "kinds", id, "stroke"),
    ...(dashed === false ? {} : { dash: a("dash", "paint", "edge", "kinds", id, "dash") }),
    ...(declares ? { head: a("head", "paint", "edge", "kinds", id, "head") } : {}),
  };
}

/**
 * What sets one type of group apart from the look every group starts from: the dash of its frame, which only a dashed
 * type has. Only a built-in stylesheet declares a type of group and its dash, and `dashed` is "declared" for its block.
 */
export function groupKindAttrs(id: string, dashed: boolean | "declared"): Record<string, Attr> {
  return dashed === false ? {} : { dash: a("dash", "paint", "group", "kinds", id, "dash") };
}

/** The types that have a fixed set of attributes of their own. */
const TYPE_ATTRS = new Map<string, () => Record<string, Attr>>([
  ["diagram", diagramAttrs],
  ["legend", legendAttrs],
  ["group", groupAttrs],
  ["band", bandAttrs],
  ["lane", laneAttrs],
  ["node", nodeAttrs],
  ["edge", edgeAttrs],
]);

/** The attributes of a type that is not a kind of node, edge or group, by its ID. Undefined: no such type. */
export function ownTypeAttrs(id: string): Record<string, Attr> | undefined {
  const own = TYPE_ATTRS.get(id);
  if (own !== undefined) return own();
  if (id in WORDS) return { color: a("color", "paint", "text", id), ...text(id) };
  return undefined;
}

/** Half: an arrowhead is written whole and stored by half. */
const ARROW_HALF = 0.5;

/** The attributes of a `<weight>` block by its ID. Undefined: no such weight. */
export function weightAttrs(id: string): Record<string, Attr> | undefined {
  if (id === "thin" || id === "thick") {
    const at = id === "thin" ? ["paint", "edge"] : ["paint", "edge", "main"];
    return {
      width: { path: [...at, "strokeWidth"], kind: "width" },
      "arrow-length": { path: [...at, "arrow", "length"], kind: "size" },
      "arrow-width": { path: [...at, "arrow", "halfWidth"], kind: "size", scale: ARROW_HALF },
    };
  }
  if (WEIGHT_LEVEL.test(id)) return { width: a("width", "paint", "edge", "weights", id) };
  return undefined;
}

const COLOR = /^#[0-9a-fA-F]{6}$/;
const DASH = /^\d+(\.\d+)?( \d+(\.\d+)?)*$/;

/** The most a size may be, in pixels. */
const SIZE_MAX = 64;

/** The least and the most a text's size may be, in pixels: from a caption that can still be read to a heading. */
const TEXT_SIZE_RANGE = { min: 6, max: 48 };

/** The weight of regular text in the bundled fonts, in the CSS scale. */
const REGULAR_WEIGHT = 400;

/** The weight of semibold text in the bundled fonts, in the CSS scale. */
const SEMIBOLD_WEIGHT = 600;

/** The two weights a text may take: regular and semibold, which the bundled fonts carry. */
const TEXT_WEIGHTS: readonly unknown[] = [REGULAR_WEIGHT, SEMIBOLD_WEIGHT];

/** A spacing is a multiple of this many pixels, so that it keeps the 4 px grid. */
const SPACE_GRID = 4;

/** Whether a raw value is a number from `min` to `max`. */
function within(raw: unknown, min: number, max: number): raw is number {
  return typeof raw === "number" && raw >= min && raw <= max;
}

/** What makes a raw value one of each kind. */
const IS_KIND: Record<Kind, (raw: unknown) => boolean> = {
  color: (raw) => typeof raw === "string" && COLOR.test(raw),
  dash: (raw) => typeof raw === "string" && DASH.test(raw),
  size: (raw) => within(raw, 0, SIZE_MAX),
  width: (raw) => within(raw, WEIGHT_MIN, WEIGHT_MAX),
  "text-size": (raw) => within(raw, TEXT_SIZE_RANGE.min, TEXT_SIZE_RANGE.max),
  "text-weight": (raw) => TEXT_WEIGHTS.includes(raw),
  nesting: (raw) => raw === "alternate" || raw === "shade",
  space: (raw) => within(raw, 0, SPACE_MAX) && raw % SPACE_GRID === 0,
  shape: (raw) => typeof raw === "string" && Object.hasOwn(SHAPES, raw),
  // An arrowhead is the default and is not written, so a type says only that it draws none.
  head: (raw) => raw === "off",
};

/** The value as stored, or undefined when it is not one of its kind: a type that draws no arrowhead holds false. */
export function check(kind: Kind, raw: unknown): unknown {
  if (!IS_KIND[kind](raw)) return undefined;
  return kind === "head" ? false : raw;
}
