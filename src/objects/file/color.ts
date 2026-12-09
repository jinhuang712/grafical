// What a color is, on every object that takes one: `#rrggbb`, drawn as written, or one of six hues, which each
// stylesheet draws in shades that read on its own ground (DECISIONS.md, "Built-in hues are color values, and each
// stylesheet draws them its own way"). The shades themselves are the theme's.

import { z } from "zod";

/** The hues a color may name, in the order the help lists them. */
export const HUES = ["red", "amber", "green", "blue", "purple", "gray"] as const;
export type Hue = (typeof HUES)[number];

/** The attributes a hue has a shade for: a soft one inside, a middle one for an outline, a strong one for a text or a line. */
export const SHADES = ["fill", "border", "color"] as const;
export type Shade = (typeof SHADES)[number];

/** A color drawn as written. */
export const HEX = /^#[0-9a-fA-F]{6}$/;

/** The hue a color names, or nothing for a color drawn as written. */
export const hueOf = (v: string): Hue | undefined => HUES.find((hue) => v === `#${hue}`);

/** Whether a value is a color. */
export const isColor = (v: unknown): v is string =>
  typeof v === "string" && (HEX.test(v) || hueOf(v) !== undefined);

/** What a color may be, as a refusal lists it. */
export const COLORS = [...HUES.map((hue) => `#${hue}`), "#rrggbb"];

/** The message of the issue of a value that is no color. */
export const BAD_COLOR = "bad-color";

export const color = z.string().refine(isColor, { message: BAD_COLOR });
