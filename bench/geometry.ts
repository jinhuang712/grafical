// The separate geometry check (GOALS.md, "Mechanical defects"; specs/benchmark.md): mechanical
// defects found in a rendered SVG, from its shapes alone. It shares no code with
// grafical's checker and does not know what the shapes stand for, so it also
// catches what the renderer gets wrong. It reads flat SVG: rect, ellipse,
// circle, polygon, line, polyline, path and text, without transforms (bench/svg-read.ts).
//
// What a shape is follows from geometry and paint:
// - a box is a closed shape with an outline that holds no other such shape: a
//   node, or a lane's header; one that holds others is a container (group, lane);
// - a closed shape without an outline, such as an arrowhead or the patch behind
//   a label, is left out;
// - a line is an open path with a stroke, unless it lies inside one box, like the
//   lid of a store's cylinder;
// - a box marked class="bar" is one a line may run across, as grafical marks a
//   bar that a line may pass (DECISIONS.md, "A layer with no node as one bar"); it is a box for every other test;
// - a ring, an outlined circle that holds a text, whose centre a line runs through,
//   or turns at, rides that line, like a step's number: that line neither passes
//   through it nor crosses its text.

import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { answerText } from "../src/cli/answer.ts";
import { refused } from "../src/cli/write.ts";
import { layout } from "../src/layout/index.ts";
import { diskAt } from "../src/pipeline/disk.ts";
import { isReport, loadDiagram } from "../src/pipeline/pipeline.ts";
import { renderSvg } from "../src/render/index.ts";
import { createMeasurer } from "../src/text/index.ts";
import type { Measurer } from "../src/text/types.ts";
import { RUNS } from "./arms.ts";
import {
  at,
  type Box,
  bounds,
  crosses,
  inside,
  insideConvex,
  overlap,
  type Pt,
  shared,
  shrink,
  toSegment,
} from "./svg-math.ts";
import { type Line, readSvg, type Shape, type Text } from "./svg-read.ts";

export type GeometryCode =
  | "overflow"
  | "overlap"
  | "edge-through-node"
  | "label-collision"
  | "edge-overlap";

export interface GeometryDefect {
  code: GeometryCode;
  found: string;
}

/** A line may end this far inside a box: an arrow meets a curved outline, such as a cylinder's lid. */
const PORT = 8;
/** Two lines must share at least this much length to count as one drawn over the other. */
const SHARED = 8;
/** Boxes and texts may overlap, and a text may stick out of its box, by this many pixels before it counts. */
const SLACK = 1;
/** A line runs through a slanted outline only when it goes this many pixels past the edge. */
const SLANT_DEPTH = 2;
/** The corners of a text may lie this many pixels outside a slanted outline of its own box. */
const TEXT_OUTSIDE = 1;
/** A text box is drawn in by this many pixels before a line is said to cross it. */
const TEXT_INSET = 0.5;
/** A line rides a ring when it passes within this share of the ring's width of the centre. */
const RING_REACH = 0.25;
/** Line ends within this many pixels of each other are one point. */
const SAME_POINT = 0.5;
/** How far a line of a wrapped label's text may sit from the run it rides: three lines of 16 px. */
const ON_LINE = 20;

/** The lines and texts of a picture, besides its boxes. */
interface Picture {
  boxes: Shape[];
  /** The lines that are not part of one box's own drawing. */
  drawn: Line[];
  texts: Text[];
}

/** Does the segment a-b run inside a shape: deeper than `port` into a box, or than 2 px into a slanted outline? */
function throughShape(a: Pt, b: Pt, s: Shape, port: number): boolean {
  if (s.poly === undefined) return crosses(a, b, shrink(s, port));
  const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y)));
  for (let k = 0; k <= steps; k++) {
    const p = { x: a.x + ((b.x - a.x) * k) / steps, y: a.y + ((b.y - a.y) * k) / steps };
    if (insideConvex(p, s.poly, SLANT_DEPTH)) return true;
  }
  return false;
}

/**
 * Does the text box lie inside a shape, its outline if it has a slanted side? A text box stands taller and wider than
 * its ink, so its corners pass a curve that holds the ink, and a round shape holds a text by its box.
 */
function textInShape(t: Box, s: Shape): boolean {
  const poly = s.poly;
  if (poly === undefined || s.round) return inside(t, s, SLACK);
  const corners = [
    { x: t.x, y: t.y },
    { x: t.x + t.w, y: t.y },
    { x: t.x, y: t.y + t.h },
    { x: t.x + t.w, y: t.y + t.h },
  ];
  return corners.every((p) => insideConvex(p, poly, -TEXT_OUTSIDE));
}

/** Does the box hold the point strictly inside it? */
const holdsPoint = (b: Box, p: Pt) => p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h;

/** The segments of a line, each as its two ends. */
function segments(l: Line): [Pt, Pt][] {
  const out: [Pt, Pt][] = [];
  for (let k = 1; k < l.points.length; k++) out.push([l.points[k - 1] as Pt, l.points[k] as Pt]);
  return out;
}

/** The boxes of a picture: outlined shapes that are no canvas, and that hold no other outlined shape. */
function boxesOf(shapes: Shape[], size: Box): Shape[] {
  const outlined = shapes.filter((s) => s.outlined && !(s.w >= size.w - 1 && s.h >= size.h - 1));
  return outlined.filter((s) => !outlined.some((o) => o !== s && inside(o, s) && !inside(s, o)));
}

/** The rings that hold a text and that a line runs through the middle of: within a quarter of the ring's width of its centre, as a line through it does, or round a corner there. */
function ridesRing(p: Picture, l: Line, b: Shape): boolean {
  if (b.tag !== "circle" || !p.texts.some((t) => holdsPoint(b, t.anchor))) return false;
  const centre = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  return segments(l).some(([from, to]) => toSegment(centre, from, to) < b.w * RING_REACH);
}

/** Boxes that overlap one another. Two circles overlap by their own shape, not by their squares. */
function overlappingBoxes(boxes: Shape[]): GeometryDefect[] {
  const out: GeometryDefect[] = [];
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i] as Shape;
      const b = boxes[j] as Shape;
      const round = a.tag === "circle" && b.tag === "circle";
      const apart = Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2);
      if (round ? apart < (a.w + b.w) / 2 - SLACK : overlap(a, b, SLACK))
        out.push({ code: "overlap", found: `boxes at ${at(a)} and ${at(b)} overlap` });
    }
  }
  return out;
}

/** Lines that run through a box, a bar and a ring ridden by the line apart. */
function linesThroughBoxes(p: Picture): GeometryDefect[] {
  const out: GeometryDefect[] = [];
  for (const l of p.drawn) {
    for (const [from, to] of segments(l)) {
      for (const b of p.boxes) {
        if (ridesRing(p, l, b)) continue;
        if (b.bar !== true && throughShape(from, to, b, PORT)) {
          out.push({
            code: "edge-through-node",
            found: `line ${l.index} passes through the box at ${at(b)}`,
          });
        }
      }
    }
  }
  return out;
}

/** The smallest box that holds the text's anchor, which is the box the text belongs to. */
function homeOf(t: Text, boxes: Shape[]): Shape | undefined {
  return boxes.filter((b) => holdsPoint(b, t.anchor)).sort((a, b) => a.w * a.h - b.w * b.h)[0];
}

/** Does a line cut through the text, except the line the text is the label of? */
function lineCutsText(l: Line, t: Text): boolean {
  for (const [from, to] of segments(l)) {
    // A label on its own line: the patch drawn after the line breaks it (DECISIONS.md, "An edge's label sits on its edge").
    const across = from.x === to.x && Math.abs(from.x - (t.x + t.w / 2)) <= SLACK;
    const along = from.y === to.y && Math.abs(from.y - (t.y + t.h / 2)) <= ON_LINE;
    if (l.index === t.after - 1 && (across || along)) continue;
    if (crosses(from, to, shrink(t, TEXT_INSET))) return true;
  }
  return false;
}

/** What is wrong with one text: it runs out of its box, or it meets a box or a line that is not its own. */
function textDefects(p: Picture, t: Text): GeometryDefect[] {
  const out: GeometryDefect[] = [];
  const home = homeOf(t, p.boxes);
  if (home !== undefined && !textInShape(t, home)) {
    out.push({
      code: "overflow",
      found: `text "${t.text}" at ${at(t)} runs out of its box at ${at(home)}`,
    });
  }
  for (const b of p.boxes) {
    if (b !== home && overlap(t, b, SLACK))
      out.push({
        code: "label-collision",
        found: `text "${t.text}" at ${at(t)} overlaps the box at ${at(b)}`,
      });
  }
  for (const l of p.drawn) {
    if (home !== undefined && ridesRing(p, l, home)) continue;
    if (lineCutsText(l, t)) {
      out.push({
        code: "label-collision",
        found: `line ${l.index} crosses text "${t.text}" at ${at(t)}`,
      });
    }
  }
  return out;
}

/** Texts that overlap one another. */
function overlappingTexts(texts: Text[]): GeometryDefect[] {
  const out: GeometryDefect[] = [];
  for (let i = 0; i < texts.length; i++) {
    for (let j = i + 1; j < texts.length; j++) {
      const a = texts[i] as Text;
      const b = texts[j] as Text;
      if (overlap(a, b, SLACK))
        out.push({ code: "label-collision", found: `texts "${a.text}" and "${b.text}" overlap` });
    }
  }
  return out;
}

/** Lines of one style that leave one point, or reach one point, share a trunk on purpose. */
function sharesTrunk(a: Line, b: Line): boolean {
  const same = (p: Pt, q: Pt) =>
    Math.abs(p.x - q.x) < SAME_POINT && Math.abs(p.y - q.y) < SAME_POINT;
  return (
    a.dash === b.dash &&
    (same(a.points[0] as Pt, b.points[0] as Pt) ||
      same(a.points[a.points.length - 1] as Pt, b.points[b.points.length - 1] as Pt))
  );
}

/** The longest run that two lines share. */
function mostShared(a: Line, b: Line): number {
  let most = 0;
  for (const [a1, a2] of segments(a)) {
    for (const [b1, b2] of segments(b)) most = Math.max(most, shared(a1, a2, b1, b2));
  }
  return most;
}

/** Two lines drawn over each other, except a bundle or a fan-in. */
function overlappingLines(drawn: Line[]): GeometryDefect[] {
  const out: GeometryDefect[] = [];
  for (let i = 0; i < drawn.length; i++) {
    for (let j = i + 1; j < drawn.length; j++) {
      const a = drawn[i] as Line;
      const b = drawn[j] as Line;
      if (sharesTrunk(a, b)) continue;
      const most = mostShared(a, b);
      if (most >= SHARED)
        out.push({
          code: "edge-overlap",
          found: `lines ${a.index} and ${b.index} share ${Math.round(most)} px`,
        });
    }
  }
  return out;
}

/** The mechanical defects of a rendered SVG. */
export function checkSvg(svg: string, m: Measurer): GeometryDefect[] {
  const { shapes, lines, texts, size } = readSvg(svg, m);
  const boxes = boxesOf(shapes, size);
  // A line inside one box draws part of it.
  const drawn = lines.filter((l) => !boxes.some((b) => inside(bounds(l.points), b, SLACK)));
  const picture: Picture = { boxes, drawn, texts };
  return [
    ...overlappingBoxes(boxes),
    ...linesThroughBoxes(picture),
    ...texts.flatMap((t) => textDefects(picture, t)),
    ...overlappingTexts(texts),
    ...overlappingLines(drawn),
  ];
}

/** What the check found in one step's picture, written beside it as geometry.json. */
export interface StepGeometry {
  /** "grafical": the step's diagram file, rendered again. "svg": an SVG the agent made. */
  source: "grafical" | "svg";
  defects: GeometryDefect[];
  /** Why the picture could not be checked. */
  error?: string;
}

/** The diagram file of a step: `diagram.grafical`, or else the first `.grafical` file the agent named. */
function diagramFile(dir: string): string {
  const own = readdirSync(dir)
    .filter((f) => f.endsWith(".grafical"))
    .sort();
  return join(
    dir,
    own.includes("diagram.grafical") ? "diagram.grafical" : (own[0] ?? "diagram.grafical"),
  );
}

/** Checks one step's picture, or returns undefined when the step left neither a diagram file nor an SVG. */
function checkStep(dir: string, m: Measurer): StepGeometry | undefined {
  const file = diagramFile(dir);
  const drawn = join(dir, "diagram.svg");
  if (existsSync(file)) {
    const d = loadDiagram(diskAt(process.cwd()), file);
    return isReport(d)
      ? { source: "grafical", defects: [], error: answerText(refused(d)).trim() }
      : { source: "grafical", defects: checkSvg(renderSvg(layout(d, m)), m) };
  }
  if (existsSync(drawn)) {
    return { source: "svg", defects: checkSvg(readFileSync(drawn, "utf8"), m) };
  }
  return undefined;
}

/**
 * GOALS.md, "Mechanical defects" for a round: checks every step's picture and writes geometry.json
 * beside it. A grafical step's diagram file is rendered again; another arm's
 * step is checked only if the agent made an SVG.
 */
export async function checkRound(round: string): Promise<Map<string, StepGeometry>> {
  const m = await createMeasurer();
  const out = new Map<string, StepGeometry>();
  const top = join(RUNS, round);
  for (const chain of readdirSync(top).sort()) {
    const steps = join(top, chain, "steps");
    if (!existsSync(steps)) continue;
    for (const step of readdirSync(steps).sort()) {
      const dir = join(steps, step);
      const result = checkStep(dir, m);
      if (result === undefined) continue;
      writeFileSync(join(dir, "geometry.json"), `${JSON.stringify(result, null, 2)}\n`);
      out.set(`${chain}/${step}`, result);
    }
  }
  return out;
}
