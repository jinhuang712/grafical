import type { Point, Rect } from "../../core/geometry.ts";
import type { DiagramText } from "../../objects/texts/text.ts";
import type { Line } from "../../text/types.ts";
import type { TypeRamp } from "../../theme/themes.ts";
import { empty, placeLine, placeLines } from "../base/lines.ts";
import { FRAME, TEXT } from "../base/sizes.ts";
import { ceil4, ceil8 } from "../base/snap.ts";
import { legendEntries, type Named } from "../labels/legend.ts";
import { type LegendGrid, legendGrid, placeLegend, widestEntry } from "../labels/legend-grid.ts";
import { measureText } from "../labels/text.ts";
import { outsideOf } from "../place/group-frames.ts";
import type { PlacedText, SceneLegendItem } from "../scene/scene.ts";
import type { across } from "./across.ts";

/** The least half width of a picture, so that one with little in it is still wide enough to read as a picture. */
const MIN_HALF_WIDTH = 80;
/** The grid the picture's centre line keeps to, as every x of the layout does. */
const CENTRE_GRID = 4;

/** The legend as the frame holds it: its grid, the room its frame adds inside, and the size it counts as. */
export interface LegendPlan {
  grid: LegendGrid;
  /** The room inside the legend's frame, 0 with no frame. */
  pad: number;
  w: number;
  h: number;
  /** Whether the legend names anything, and so is drawn. */
  has: boolean;
  /** Where the agent put it. */
  place: string;
  /** Whether it sits beside the title. */
  beside: boolean;
}

/** A legend seated: its items, the frame drawn around them if any, and its bottom. */
export interface SeatedLegend {
  legend: SceneLegendItem[];
  legendFrame?: Rect;
  bottom: number;
}

/**
 * Texts at the left and the right side of the picture sit between the drawing and the margin (DECISIONS.md, "A
 * text is the picture's own words, and a note is words about one object"): the picture grows by the widest of each
 * side and a gap. The title, the subtitle and the legend take the top, and the drawing starts below them.
 */
export function head(c: ReturnType<typeof across>) {
  const t = titling(c);
  return { ...t, ...top(t) };
}

/** Everything the frame knows before it seats the title and the legend: the texts at the sides, the width and the centre. */
function titling(c: ReturnType<typeof across>) {
  const texts = sideTexts(c);
  const { shift, half } = centring(c, texts.textEdge("left"), texts.textEdge("right"));
  const words = headWords(c, half);
  const plan = legendPlan(c, half, words);
  const sides = c.sp.margin.left + c.sp.margin.right;
  const besideW = plan.beside ? FRAME.legendGap + plan.w : 0;
  const width = pictureWidth({ half, sides, besideW, words, plan, ...texts });
  const centre = (width + c.sp.margin.left - c.sp.margin.right) / 2 - shift;
  const stated = c.d.titleAt;
  return {
    ...c,
    ...texts,
    ...words,
    half,
    plan,
    sides,
    width,
    centre,
    stated,
    along: stated ?? 0,
    titleRoom: width - sides - besideW,
    below: c.d.titleSide === "bottom",
  };
}

/** Each text's box, and the texts at each side in the order they were made. */
function sideTexts(c: ReturnType<typeof across>) {
  const { facts, placed, m, T } = c;
  const diagramTexts = facts.texts ?? [];
  const textBoxes = new Map(diagramTexts.map((t) => [t.id, measureText(placed, t, m, T)]));
  const textsBySide = new Map<string, DiagramText[]>();
  for (const t of diagramTexts) {
    if (t.side !== undefined) textsBySide.set(t.side, [...(textsBySide.get(t.side) ?? []), t]);
  }
  const textsAt = (side: string): readonly DiagramText[] => textsBySide.get(side) ?? [];
  /** How far the texts at a side reach past the drawing: the widest of them and a gap, or 0 for none. */
  const textEdge = (side: string) => {
    const ws = textsAt(side).map((t) => textBoxes.get(t.id)?.w ?? 0);
    return ws.length === 0 ? 0 : Math.max(...ws) + TEXT.gap;
  };
  const footTexts = diagramTexts.filter((t) => t.foot === true);
  return { diagramTexts, textBoxes, textsAt, textEdge, footTexts };
}

/** Whether something reaches out on one side only, so that the picture centres on what it holds. */
function offCentre(c: ReturnType<typeof across>, textLeft: number, textRight: number): boolean {
  if (c.layerLanes.length > 0 || c.indented || c.colLaneSides) return true;
  if (textLeft > 0 || textRight > 0) return true;
  return c.groups.some((g) => outsideOf(g, "left") || outsideOf(g, "right"));
}

/** How far the picture's centre lies off the centre line, and the half width the drawing then spans. */
function centring(c: ReturnType<typeof across>, textLeft: number, textRight: number) {
  if (!offCentre(c, textLeft, textRight)) {
    return { shift: 0, half: ceil4(Math.max(c.half, MIN_HALF_WIDTH)) };
  }
  const [lo, hi] = [c.drawLo - textLeft, c.drawHi + textRight];
  const shift = Math.round((lo + hi) / (2 * CENTRE_GRID)) * CENTRE_GRID;
  return { shift, half: ceil4(Math.max(Math.max(shift - lo, hi - shift), MIN_HALF_WIDTH)) };
}

/** A text's lines at a width, or none when it is empty or words are not drawn. */
function wrapped(
  c: ReturnType<typeof across>,
  text: string | undefined,
  style: TypeRamp[keyof TypeRamp],
  width: number,
): Line[] {
  if (!c.withText || text === undefined || text === "") return [];
  return c.m.wrap(text, style, width);
}

/** The title at the top left margin, the width the frame's words wrap at, and the subtitle's and caption's lines. */
function headWords(c: ReturnType<typeof across>, half: number) {
  const { d, sp, m, T } = c;
  const title = c.withText
    ? placeLine("title", d.title, { x: sp.margin.left, top: sp.margin.top }, m, T)
    : empty("title", sp.margin.left, sp.margin.top);
  const textW = Math.max(2 * half, FRAME.minTextWidth);
  const subLines = wrapped(c, d.subtitle, T.subtitle, textW);
  const noteLines = wrapped(c, d.caption, T.note, textW);
  return { title, textW, subLines, noteLines };
}

/** The width of the widest line, 0 for none. */
const widest = (lines: { width: number }[]) => Math.max(0, ...lines.map((l) => l.width));

/**
 * The legend's grid and the room it takes. It draws only what the agent named (DECISIONS.md, "The legend says only
 * what the agent named"), where the agent put it, as it runs and with a frame or none (DECISIONS.md, "A legend is a
 * grid beside the title unless the agent states otherwise"). A legend that names nothing draws nothing, whatever its
 * settings.
 */
function legendPlan(
  c: ReturnType<typeof across>,
  half: number,
  words: ReturnType<typeof headWords>,
): LegendPlan {
  const { d, m, T } = c;
  const entries = c.withText
    ? legendEntries(d, c.theme.paint).filter((it): it is Named => it.text !== undefined)
    : [];
  const has = entries.length > 0;
  const place = d.legendPlace ?? "beside-title";
  const beside = has && place === "beside-title";
  const pad = has && d.legendFrame === true ? FRAME.legendPad : 0;
  // An across legend wraps at the room its place gives: beside the title, what the content leaves beside the title and
  // the subtitle; under it, the content's width. The frame's room inside it comes off. It is never less than its widest entry.
  const room = beside
    ? words.textW - Math.max(words.title.bbox.w, widest(words.subLines)) - FRAME.legendGap
    : 2 * half;
  const run = d.legendRun ?? "grid";
  const grid = legendGrid(entries, m, T, run, Math.max(widestEntry(entries, m, T), room - 2 * pad));
  if (!has) return { grid, pad, w: 0, h: 0, has, place, beside };
  return { grid, pad, w: grid.width + 2 * pad, h: grid.height + 2 * pad, has, place, beside };
}

/** The picture's width: the drawing's, the frame's words' and the legend's, each within the margins. */
function pictureWidth(
  p: {
    half: number;
    sides: number;
    besideW: number;
    words: ReturnType<typeof headWords>;
    plan: LegendPlan;
  } & ReturnType<typeof sideTexts>,
): number {
  const { sides, words } = p;
  // A text at the top or the bottom is as wide as its words need, within the picture.
  const topAndBottom = [...p.textsAt("top"), ...p.textsAt("bottom")];
  const textsW = Math.max(0, ...topAndBottom.map((t) => p.textBoxes.get(t.id)?.w ?? 0));
  // The title and the subtitle stand in one column, the legend beside them in another.
  return ceil8(
    Math.max(
      sides + 2 * p.half,
      sides + Math.max(words.title.bbox.w, widest(words.subLines)) + p.besideW,
      sides + widest(words.noteLines),
      sides + (p.plan.has ? p.plan.w : 0),
      sides + textsW,
    ),
  );
}

/** The frame's state once its width is known: what seating the title and the legend reads. */
export type Titling = ReturnType<typeof titling>;

/** The legend seated, frame included, with its top left corner at `at`. */
export function seatLegend(c: Titling, at: Point): SeatedLegend {
  const { plan } = c;
  const legend = placeLegend(plan.grid, { x: at.x + plan.pad, y: at.y + plan.pad }, c.m, c.T);
  const bottom = at.y + plan.h;
  if (plan.pad === 0) return { legend, bottom };
  return { legend, legendFrame: { x: at.x, y: at.y, w: plan.w, h: plan.h }, bottom };
}

/** The legend beside the title: its first row level with the title's middle, its right side at the right margin. */
export function seatBeside(c: Titling, title: PlacedText): SeatedLegend {
  const { plan } = c;
  return seatLegend(c, {
    x: c.width - c.sp.margin.right - plan.w,
    y: title.bbox.y + title.bbox.h / 2 - plan.grid.firstRow / 2 - plan.pad,
  });
}

/**
 * A stated title at its fraction of the picture's width, short of the legend, with its top at y (DECISIONS.md, "A
 * region's label sits at a fraction of a side").
 */
export function titleLine(c: Titling, y: number): PlacedText {
  const { d, sp, m, T } = c;
  if (!c.withText) return empty("title", sp.margin.left, y);
  return placeLine(
    "title",
    d.title,
    { x: sp.margin.left + c.along * (c.titleRoom - c.title.bbox.w), top: y },
    m,
    T,
  );
}

/** The subtitle under the title, short of the legend beside it, with its top at y; none when it is empty. */
export function subtitleAt(c: Titling, y: number): PlacedText | undefined {
  if (c.subLines.length === 0) return undefined;
  const x = c.sp.margin.left + c.along * c.titleRoom;
  return placeLines("subtitle", c.subLines, { x, top: y, align: c.along }, c.m, c.T);
}

/**
 * The title, the subtitle and the legend at the top, and the bottom of the lowest of them, where the drawing may start.
 * A title at the bottom takes its legend with it, so the top then holds neither.
 */
function top(c: Titling) {
  const { title, plan, sp } = c;
  if (c.below) {
    const headBottom = sp.margin.top - FRAME.titleGap;
    return { title, subtitle: undefined, headBottom, ...seatedParts(undefined) };
  }
  const besideTop = plan.beside ? seatBeside(c, title) : undefined;
  const titleBottom = title.bbox.y + ceil4(title.bbox.h);
  const placed = c.stated === undefined ? title : titleLine(c, sp.margin.top);
  const subtitle = subtitleAt(c, titleBottom + FRAME.subtitleGap);
  const headBottom = Math.max(
    subtitle !== undefined ? subtitle.bbox.y + subtitle.bbox.h : titleBottom,
    besideTop !== undefined && besideTop.bottom > 0 ? ceil4(besideTop.bottom) : 0,
  );
  if (!plan.has || plan.place !== "under-title") {
    return { title: placed, subtitle, headBottom, ...seatedParts(besideTop) };
  }
  const under = seatLegend(c, { x: sp.margin.left, y: ceil4(headBottom + FRAME.legendUnder) });
  return { title: placed, subtitle, headBottom: ceil4(under.bottom), ...seatedParts(under) };
}

/** The legend's items and frame as the scene takes them: none when the legend is not seated here. */
export function seatedParts(s: SeatedLegend | undefined): {
  legend: SceneLegendItem[];
  legendFrame: Rect | undefined;
} {
  return { legend: s?.legend ?? [], legendFrame: s?.legendFrame };
}
