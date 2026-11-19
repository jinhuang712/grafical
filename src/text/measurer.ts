// The real measurer (specs/decisions, "Bundled fonts"): harfbuzzjs shapes the bundled fonts.
// It takes font bytes, so it has no file system dependency. See fonts.ts.

import * as hb from "harfbuzzjs";
import { breakPoints, isSpace } from "./breaks.ts";
import type { FontFace, Line, Measurer, Run, TextMetrics, TextStyle, TextWeight } from "./types.ts";

interface Loaded {
  font: hb.Font;
  upem: number;
}

/** Which of the two scripts' fonts hold a glyph for a character. */
interface Coverage {
  inter: boolean;
  noto: boolean;
}

/** What shaping a text with the loaded fonts can tell. */
interface Shaper {
  /** The advance of a text in one face, in font units. */
  advance(id: FontFace, text: string): number;
  /** Whether each script's regular face has a glyph for a character. */
  covers(ch: string): Coverage;
}

const FACES: FontFace[] = ["inter-400", "inter-600", "noto-400", "noto-600"];
const CACHE_LIMIT = 20000;

/** Line heights round up to a multiple of this many px, so that lines stay on the 4 px grid. */
const LINE_GRID = 4;

/** The smallest font size, in px, whose line height rounds to the grid; smaller sizes keep the natural height. */
const LINE_GRID_MIN_SIZE = 4;

/** What a natural height may lie above a grid line before it rounds up to the next one: the noise of floating point. */
const ROUND_SLACK = 1e-9;

/** Reads each bundled font's bytes into a harfbuzz font. */
function loadFonts(bytes: Record<FontFace, Uint8Array>): Record<FontFace, Loaded> {
  const fonts = {} as Record<FontFace, Loaded>;
  for (const id of FACES) {
    const face = new hb.Face(new hb.Blob(bytes[id]));
    fonts[id] = { font: new hb.Font(face), upem: face.upem };
  }
  return fonts;
}

/** Shapes texts with the loaded fonts, and remembers which characters each script's font covers. */
function createShaper(fonts: Record<FontFace, Loaded>): Shaper {
  // harfbuzzjs 1.6.3 has no destroy(): a new Buffer per call leaks (phase 0
  // text spike). One buffer is reset and reused for every shaping call.
  const buf = new hb.Buffer();

  function shapeInto(id: FontFace, text: string): void {
    buf.reset();
    buf.addText(text);
    buf.guessSegmentProperties();
    hb.shape(fonts[id].font, buf);
  }

  /** Shapes text with one face. Returns the advance in font units. */
  function advance(id: FontFace, text: string): number {
    shapeInto(id, text);
    let pen = 0;
    for (const p of buf.getGlyphPositions()) pen += p.xAdvance;
    return pen;
  }

  // Coverage per code point: does the font have a glyph (id 0 is notdef)?
  const coverage = new Map<string, Coverage>();
  const has = (id: FontFace, ch: string): boolean => {
    shapeInto(id, ch);
    const infos = buf.getGlyphInfos();
    // Default-ignorable characters shape to nothing: not missing.
    return infos.length === 0 || infos.every((i) => i.codepoint !== 0);
  };
  function covers(ch: string): Coverage {
    let c = coverage.get(ch);
    if (!c) {
      c = { inter: has("inter-400", ch), noto: has("noto-400", ch) };
      coverage.set(ch, c);
    }
    return c;
  }

  return { advance, covers };
}

/** The face that draws a character: Inter where it has a glyph, Noto Sans SC elsewhere. */
function faceFor(shaper: Shaper, ch: string, weight: TextWeight): FontFace {
  return shaper.covers(ch).inter ? (`inter-${weight}` as FontFace) : (`noto-${weight}` as FontFace);
}

/** One line of text as runs, each drawn from one face, with their offsets and widths. */
function buildLine(
  shaper: Shaper,
  fonts: Record<FontFace, Loaded>,
  text: string,
  style: TextStyle,
): Line {
  const runs: Run[] = [];
  let pen = 0;
  let curFace: FontFace | undefined;
  let curText = "";
  const flush = () => {
    if (curFace === undefined) return;
    const width = (shaper.advance(curFace, curText) * style.size) / fonts[curFace].upem;
    runs.push({ text: curText, face: curFace, dx: pen, width });
    pen += width;
  };
  for (const ch of text) {
    const face = faceFor(shaper, ch, style.weight);
    if (face !== curFace) {
      flush();
      curFace = face;
      curText = "";
    }
    curText += ch;
  }
  flush();
  return { runs, width: pen };
}

/** Measures one line of text, remembering the lines it has built. */
function createMeasure(
  shaper: Shaper,
  fonts: Record<FontFace, Loaded>,
): (text: string, style: TextStyle) => Line {
  const cache = new Map<string, Line>();
  return (text, style) => {
    const key = `${style.weight}|${style.size}|${text}`;
    let line = cache.get(key);
    if (!line) {
      line = buildLine(shaper, fonts, text, style);
      if (cache.size >= CACHE_LIMIT) cache.clear();
      cache.set(key, line);
    }
    return { runs: line.runs.map((r) => ({ ...r })), width: line.width };
  };
}

/** The ascent, descent and line height of a style, from the faces of both scripts, remembering what it has worked out. */
function createMetrics(fonts: Record<FontFace, Loaded>): (style: TextStyle) => TextMetrics {
  const metricsCache = new Map<string, TextMetrics>();
  return (style) => {
    const key = `${style.weight}|${style.size}`;
    let m = metricsCache.get(key);
    if (!m) {
      let asc = 0;
      let desc = 0;
      for (const id of [`inter-${style.weight}`, `noto-${style.weight}`] as FontFace[]) {
        const { font, upem } = fonts[id];
        const e = font.hExtents();
        asc = Math.max(asc, (e.ascender * style.size) / upem);
        desc = Math.max(desc, (-e.descender * style.size) / upem);
      }
      // Round up to a multiple of the grid. Tiny sizes keep the natural height.
      const natural = asc + desc;
      const lineHeight =
        style.size >= LINE_GRID_MIN_SIZE
          ? Math.ceil(natural / LINE_GRID - ROUND_SLACK) * LINE_GRID
          : natural;
      m = { ascent: asc, descent: desc, lineHeight };
      metricsCache.set(key, m);
    }
    return { ...m };
  };
}

/** Breaks one paragraph into lines no wider than maxWidth where a break is possible. */
function wrapParagraph(
  measure: (text: string, style: TextStyle) => Line,
  text: string,
  style: TextStyle,
  maxWidth: number,
): Line[] {
  const chars = [...text];
  if (chars.every(isSpace)) return [];
  const cuts = [0, ...breakPoints(chars), chars.length];
  const lines: Line[] = [];
  const slice = (a: number, b: number): string => {
    let end = b;
    while (end > a && isSpace(chars[end - 1] as string)) end--;
    return chars.slice(a, end).join("");
  };
  let start = 0; // index into cuts
  let best = 0; // cut index of the longest fitting line end
  for (let k = 1; k < cuts.length; k++) {
    const a = cuts[start] as number;
    const b = cuts[k] as number;
    const fits = measure(slice(a, b), style).width <= maxWidth;
    if (fits) {
      best = k;
      continue;
    }
    if (best <= start) best = k; // unbreakable piece: keep whole
    lines.push(measure(slice(a, cuts[best] as number), style));
    start = best;
    k = best; // the loop increments to best + 1
    best = start;
  }
  if (start < cuts.length - 1) {
    lines.push(measure(slice(cuts[start] as number, chars.length), style));
  }
  return lines;
}

/** The measurer that shapes the bundled fonts, from the bytes of the four font files. */
export function createHarfbuzzMeasurer(bytes: Record<FontFace, Uint8Array>): Measurer {
  const fonts = loadFonts(bytes);
  const shaper = createShaper(fonts);
  const measure = createMeasure(shaper, fonts);
  const metrics = createMetrics(fonts);

  function wrap(text: string, style: TextStyle, maxWidth: number): Line[] {
    if (text === "") return [];
    const out: Line[] = [];
    for (const para of text.split("\n")) out.push(...wrapParagraph(measure, para, style, maxWidth));
    return out;
  }

  function missingGlyphs(text: string): string[] {
    const seen = new Set<string>();
    for (const ch of text) {
      const c = shaper.covers(ch);
      if (!c.inter && !c.noto) seen.add(ch);
    }
    return [...seen];
  }

  return { measure, wrap, metrics, missingGlyphs };
}
