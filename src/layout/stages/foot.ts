import type { Rect } from "../../core/geometry.ts";
import type { PlacedText, SceneLegendItem } from "../../scene/index.ts";
import { FRAME, TEXT } from "../../style/geometry.ts";
import { placeLines } from "../base/lines.ts";
import { ceil4 } from "../base/snap.ts";
import { footnotesHeight } from "../labels/note.ts";
import { measureText, seatText, type TextBox } from "../labels/text.ts";
import type { down } from "./down.ts";
import { seatBeside, seatedParts, seatLegend, subtitleAt, titleLine } from "./head.ts";

type Drawn = ReturnType<typeof down>;

/** The texts at the bottom, right under the drawing, one row each; gives the bottom of the last. */
function bottomTexts(c: Drawn): number {
  const { sp } = c;
  let y = c.y;
  for (const [k, t] of c.textsAt("bottom").entries()) {
    const box = c.textBoxes.get(t.id) as TextBox;
    const x = sp.margin.left + (t.at ?? 0) * (c.width - c.sides - box.w);
    const top = ceil4(y + (k === 0 ? TEXT.gap : TEXT.footGap));
    c.sceneTexts.push(seatText(t, box, { place: "side", x, y: top }, c));
    y = top + box.h;
  }
  return y;
}

/** The texts at the foot, after the footnotes, in the order they were made; gives the bottom of the last. */
function footTexts(c: Drawn, from: number): number {
  const { sp, m, T } = c;
  let y = from;
  for (const [k, t] of c.footTexts.entries()) {
    const box = measureText(c.stepped, t, m, T, c.textW);
    const top = ceil4(y + (k === 0 ? FRAME.noteGap : TEXT.footGap));
    c.sceneTexts.push(seatText(t, box, { place: "foot", x: sp.margin.left, y: top }, c));
    y = top + box.h;
  }
  return y;
}

/** What the foot seats: the title, the subtitle and the legend, and the bottom of the picture's content. */
interface Seated {
  title: PlacedText;
  subtitle: PlacedText | undefined;
  legend: SceneLegendItem[];
  legendFrame: Rect | undefined;
  bottom: number;
}

/** A title at the bottom, below everything else, with its subtitle and the legend it takes with it. */
function titleBelow(c: Drawn, above: Seated): Seated {
  const title = titleLine(c, ceil4(above.bottom + FRAME.noteGap));
  let bottom = title.bbox.y + title.bbox.h;
  const subtitle = subtitleAt(c, ceil4(bottom) + FRAME.subtitleGap);
  if (subtitle !== undefined) bottom = subtitle.bbox.y + subtitle.bbox.h;
  // The legend goes with the title: beside it, or under it and its subtitle.
  if (c.plan.beside) {
    const seated = seatBeside(c, title);
    return { title, subtitle, ...seatedParts(seated), bottom: Math.max(bottom, seated.bottom) };
  }
  if (!c.plan.has || c.plan.place !== "under-title") return { ...above, title, subtitle, bottom };
  const under = seatLegend(c, { x: c.sp.margin.left, y: ceil4(bottom + FRAME.legendUnder) });
  return { title, subtitle, ...seatedParts(under), bottom: under.bottom };
}

/** The title, the subtitle and the legend as the top left them, and a legend under the picture seated below it. */
function underPicture(c: Drawn): Seated {
  const { title, subtitle, legend, legendFrame } = c;
  const bottom = bottomTexts(c);
  if (!c.plan.has || c.plan.place !== "under-picture") {
    return { title, subtitle, legend, legendFrame, bottom };
  }
  // A legend under the picture follows it by a title's gap, and comes before the footnotes and the caption.
  const under = seatLegend(c, { x: c.sp.margin.left, y: ceil4(bottom + FRAME.titleGap) });
  return { title, subtitle, ...seatedParts(under), bottom: under.bottom };
}

/**
 * Below the drawing: the texts at the bottom, a legend under the picture, the footnotes (specs/decisions, "Notes as
 * callouts or footnotes") above the caption, the texts at the foot and the caption, and a title at the bottom with
 * what it takes along.
 */
export function foot(c: Drawn) {
  const { d, sp, m, T } = c;
  const above = underPicture(c);
  const listTop = ceil4(above.bottom + FRAME.noteGap);
  // A note is a footnote where the agent says so (specs/decisions, "Notes as callouts or footnotes").
  const footnotes = new Set((d.notes ?? []).filter((x) => x.footnote === true).map((x) => x.on));
  const listH = c.withText ? footnotesHeight(d, footnotes, c.textW, m, T) : 0;
  const y = footTexts(c, listH > 0 ? listTop + listH : above.bottom);
  const note =
    c.noteLines.length > 0
      ? placeLines(
          "note",
          c.noteLines,
          { x: sp.margin.left, top: ceil4(y + FRAME.noteGap), align: "start" },
          m,
          T,
        )
      : undefined;
  const seated = { ...above, bottom: note === undefined ? y : note.bbox.y + note.bbox.h };
  return { ...c, ...(c.below ? titleBelow(c, seated) : seated), listTop, footnotes, note };
}
