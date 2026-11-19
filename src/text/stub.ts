// A deterministic approximation of text measurement, for tests that do not
// need real fonts. Latin characters are 0.58 em wide, Chinese characters 1 em.

import {
  type Line,
  type Measurer,
  TEXT_WEIGHT,
  type TextMetrics,
  type TextStyle,
} from "./types.ts";

const WIDE = /[⺀-鿿豈-﫿＀-￯]/u;

/** The width of a Latin character, as a part of the font size: an approximation of the average width of a letter. */
const LATIN_EM = 0.58;

/** What a line's box holds above and below the baseline and in all, as parts of the font size; the height leaves air between lines. */
const LINE_EM = { ascent: 0.8, descent: 0.2, height: 1.3 };

/** The width of one character at the style's size. */
function charWidth(ch: string, style: TextStyle): number {
  return WIDE.test(ch) ? style.size : style.size * LATIN_EM;
}

/** One line of text as a single run, in the stub's widths. */
function line(text: string, style: TextStyle): Line {
  let width = 0;
  for (const ch of text) width += charWidth(ch, style);
  const face = style.weight === TEXT_WEIGHT.semibold ? "inter-600" : "inter-400";
  return { runs: text ? [{ text, face, dx: 0, width }] : [], width };
}

/** A measurer that needs no font files: every character has a fixed width, so that a test gets the same sizes on every machine. */
export function createStubMeasurer(): Measurer {
  return {
    measure: line,
    wrap(text, style, maxWidth) {
      const lines: string[] = [];
      for (const para of text.split("\n")) {
        let current = "";
        for (const word of para.split(" ")) {
          const next = current ? `${current} ${word}` : word;
          if (current && line(next, style).width > maxWidth) {
            lines.push(current);
            current = word;
          } else {
            current = next;
          }
        }
        if (current) lines.push(current);
      }
      return lines.map((l) => line(l, style));
    },
    metrics(style): TextMetrics {
      return {
        ascent: style.size * LINE_EM.ascent,
        descent: style.size * LINE_EM.descent,
        lineHeight: style.size * LINE_EM.height,
      };
    },
    missingGlyphs() {
      return [];
    },
  };
}
