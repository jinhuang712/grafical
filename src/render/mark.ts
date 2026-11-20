// Marks in the SVG (specs/decisions, "Marks of any kind"). Pure: no Node APIs. An emoji or a file is
// drawn as an image that the SVG holds as a data URI, so the output never links to
// a file (DESIGNS.md, "The same file gives the same picture on any machine"). The command line reads the files and gives their bytes in here
// before it renders, the way it gives in stylesheets (specs/decisions, "A stylesheet is a .grafical file, and the built-in ones form a library").

import type { Rect } from "../core/geometry.ts";
import {
  DEFAULT_MARK_SHAPE,
  DEFAULT_MARK_SIZE,
  isEmoji,
  type Mark,
  markStyle,
  markText,
} from "../model/objects/mark.ts";
import type { SceneMark } from "../scene/index.ts";
import { FONT_FAMILY } from "../text/faces.ts";
import { markRadius, markTextSize } from "../theme/geometry.ts";
import { num } from "../theme/shapes/draw.ts";
import { escapeXml } from "./draw.ts";

/** A mark and the rect it is drawn in: on a node, or in the legend (specs/decisions, "Marks of any kind", "The legend says only what the agent named"). */
type DrawnMark = Pick<SceneMark, "mark" | "rect">;

/** The picture a mark draws, as the bytes an SVG holds in a data URI. */
export interface MarkImage {
  mime: "image/svg+xml" | "image/png";
  base64: string;
}

const images = new Map<string, MarkImage>();

/** The emoji a mark shows, when its text is one. */
function emojiOf(m: Mark): string | undefined {
  const text = markText(m);
  return text !== undefined && isEmoji(text) ? text : undefined;
}

/**
 * What identifies the picture a mark draws: the emoji, or the file's hash. A text mark
 * has none, and its size, which the picture does not depend on, is not part of it.
 */
export function markKey(m: Mark): string {
  if (typeof m === "object" && "file" in m) return `f:${m.sha256}`;
  const emoji = emojiOf(m);
  return emoji !== undefined ? `e:${emoji}` : `t:${markText(m)}`;
}

/** Keeps the picture of a mark, which the command line has read, under the mark's key. */
export function provideMarkImage(key: string, image: MarkImage): void {
  images.set(key, image);
}

/** The picture kept for a mark, or undefined when none was given in. */
export function markImage(m: Mark): MarkImage | undefined {
  return images.get(markKey(m));
}

/** The badge of a text mark when it names no color. */
const DEFAULT_BADGE = "#1f2328";

/** The sRGB curve that turns a channel into light, as WCAG's relative luminance has it. */
const SRGB = {
  max: 255,
  linearEnd: 0.03928,
  linearDivisor: 12.92,
  offset: 0.055,
  scale: 1.055,
  gamma: 2.4,
};

/** How much each channel adds to a colour's luminance, as WCAG weighs them: the eye sees green best. */
const LUMA = { r: 0.2126, g: 0.7152, b: 0.0722 };

/** Past this luminance a badge counts as light and takes dark text. Below the middle, since white reads on more colours than black. */
const LIGHT_BADGE = 0.4;

/** The hex digits of one channel in `#rrggbb`. */
const HEX_PAIR = 2;

/** The luminance of one channel of a `#rrggbb` colour, 0 to 1, where `channel` counts 0 for red to 2 for blue. */
function channelLight(hex: string, channel: number): number {
  const at = 1 + channel * HEX_PAIR;
  const c = Number.parseInt(hex.slice(at, at + HEX_PAIR), 16) / SRGB.max;
  return c <= SRGB.linearEnd
    ? c / SRGB.linearDivisor
    : ((c + SRGB.offset) / SRGB.scale) ** SRGB.gamma;
}

/** White text on a dark badge, and dark text on a light one. */
function readableOn(bg: string): string {
  const luminance =
    LUMA.r * channelLight(bg, 0) + LUMA.g * channelLight(bg, 1) + LUMA.b * channelLight(bg, 2);
  return luminance > LIGHT_BADGE ? "#1f2328" : "#ffffff";
}

/** The width of a text mark's border, in px. */
const BORDER_WIDTH = 1.5;

/** The part of a text's size from the middle of its line down to its baseline, so that the text looks centred. */
const BASELINE_EM = 0.36;

/**
 * A text mark sits on a badge. Over a corner it would otherwise float, with the
 * box outline running through it. The layout sized the badge for this text size
 * (markWidth), so the two must agree.
 */
function textMark(m: DrawnMark, text: string): string {
  const style = markStyle(m.mark);
  const r: Rect = m.rect;
  const bg = style.bg ?? DEFAULT_BADGE;
  const size = markTextSize(text, style.size ?? DEFAULT_MARK_SIZE);
  const f = FONT_FAMILY[/[　-鿿＀-￯]/.test(text) ? "noto-600" : "inter-600"];
  // A border is drawn inside the badge's rect, so it never reaches past the space the layout gave.
  const border =
    style.border === undefined ? "" : ` stroke="${style.border}" stroke-width="${BORDER_WIDTH}"`;
  const inner =
    style.border === undefined
      ? r
      : {
          x: r.x + BORDER_WIDTH / 2,
          y: r.y + BORDER_WIDTH / 2,
          w: r.w - BORDER_WIDTH,
          h: r.h - BORDER_WIDTH,
        };
  // The radius follows the rect that is drawn, so a pill's ends stay half circles.
  const rx = markRadius(style.shape ?? DEFAULT_MARK_SHAPE, inner.h);
  return (
    `<rect x="${num(inner.x)}" y="${num(inner.y)}" width="${num(inner.w)}" height="${num(inner.h)}" rx="${num(rx)}" fill="${bg}"${border}/>\n` +
    `<text x="${num(r.x + r.w / 2)}" y="${num(r.y + r.h / 2 + size * BASELINE_EM)}" text-anchor="middle" ` +
    `font-family="${f.family}" font-size="${num(size)}" font-weight="${f.weight}" fill="${style.fg ?? readableOn(bg)}" ` +
    `xml:space="preserve">${escapeXml(text)}</text>`
  );
}

/** One mark as SVG, on a node or in the legend. A mark whose picture was not given in draws nothing. */
export function markShape(m: DrawnMark): string[] {
  const text = markText(m.mark);
  if (text !== undefined && !isEmoji(text)) return [textMark(m, text)];
  const img = markImage(m.mark);
  if (img === undefined) return [];
  return [
    `<image x="${num(m.rect.x)}" y="${num(m.rect.y)}" width="${num(m.rect.w)}" height="${num(m.rect.h)}" ` +
      `preserveAspectRatio="xMidYMid meet" href="data:${img.mime};base64,${img.base64}"/>`,
  ];
}
