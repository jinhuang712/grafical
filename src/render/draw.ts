// The drawing primitives every drawn object shares: XML-safe text and the text elements of a placed text.

import type { PlacedText } from "../layout/scene.ts";
import { num } from "../style/shapes/draw.ts";
import { FONT_FAMILY } from "../text/faces.ts";

// biome-ignore lint/suspicious/noControlCharactersInRegex: strips characters XML cannot hold
const XML_ILLEGAL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g;

/** A text with the characters XML cannot hold dropped and the five it reserves written as entities. */
export function escapeXml(s: string): string {
  return s
    .replace(XML_ILLEGAL, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

/** The words of a placed text, its runs joined into one string. */
export function plain(t: PlacedText): string {
  return t.runs.map((r) => r.text).join("");
}

/** The `<text>` elements of a placed text, one for each run, in a fill. */
export function texts(t: PlacedText, fill: string): string[] {
  return t.runs.map((r) => {
    const f = FONT_FAMILY[r.face];
    return (
      `<text x="${num(r.x)}" y="${num(r.y)}" font-family="${f.family}" font-size="${num(r.size)}" ` +
      `font-weight="${f.weight}" fill="${fill}" xml:space="preserve">${escapeXml(r.text)}</text>`
    );
  });
}
