// The drawing primitives every drawn object shares: XML-safe text and the text elements of a placed text.

import type { PlacedText } from "../scene.ts";
import { FONT_FAMILY } from "../text/faces.ts";
import { num } from "../theme/shapes/draw.ts";

// biome-ignore lint/suspicious/noControlCharactersInRegex: strips characters XML cannot hold
const XML_ILLEGAL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g;

export function escapeXml(s: string): string {
  return s
    .replace(XML_ILLEGAL, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function plain(t: PlacedText): string {
  return t.runs.map((r) => r.text).join("");
}

export function texts(t: PlacedText, fill: string): string[] {
  return t.runs.map((r) => {
    const f = FONT_FAMILY[r.face];
    return (
      `<text x="${num(r.x)}" y="${num(r.y)}" font-family="${f.family}" font-size="${num(r.size)}" ` +
      `font-weight="${f.weight}" fill="${fill}" xml:space="preserve">${escapeXml(r.text)}</text>`
    );
  });
}
