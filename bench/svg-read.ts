// Reads the shapes, lines and texts of a flat SVG for the separate geometry check
// (bench/geometry.ts): rect, ellipse, circle, polygon, line, polyline, path and text, without
// transforms.

import type { Measurer, TextStyle } from "../src/text/types.ts";
import { type Box, bounds, type Pt, slanted } from "./svg-math.ts";

export interface Shape extends Box {
  closed: boolean;
  outlined: boolean;
  tag: string;
  /** The corners of a closed shape with a slanted side, such as a diamond: tests use the outline, not the box. */
  poly?: Pt[];
  /** An ellipse or a circle, whose corners trace its curve. */
  round?: true;
  /** A bar that lines may run across. */
  bar?: true;
}

export interface Line {
  index: number;
  points: Pt[];
  /** The dash pattern, empty for a solid line. */
  dash: string;
}

export interface Text extends Box {
  text: string;
  anchor: Pt;
  /** How many lines were drawn before this text: the last of them is the one its label belongs to. */
  after: number;
}

/** What an SVG holds: its closed shapes, open lines and texts, and its size. */
export interface Drawn {
  shapes: Shape[];
  lines: Line[];
  texts: Text[];
  size: Box;
}

/** The outline of one element: its box, its points if it has any, and whether it closes. */
interface Outline {
  box: Box;
  points: Pt[];
  closed: boolean;
  round?: true;
}

/** The font size of a text that names none, in pixels. */
const DEFAULT_FONT_SIZE = 12;
/** The weight of a text that names none: regular. */
const REGULAR_WEIGHT = 400;
/** The stroke width of an outline that names none, in pixels. */
const DEFAULT_STROKE = 1;
/** The fewest points of an outline that can have a slanted side: a triangle's three corners. */
const TRIANGLE = 3;
/** Where a path starts, and what its absolute commands are measured from. */
const ORIGIN: Pt = { x: 0, y: 0 };
/** How many numbers a path command holds before its end point: the control points of a curve. */
const CONTROL_NUMBERS: Record<string, number> = { M: 0, L: 0, T: 0, Q: 2, S: 2, C: 4, A: 5 };

const num = (s: string | undefined, d = 0) => (s === undefined ? d : Number.parseFloat(s));

function attrs(s: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of s.matchAll(/([\w:-]+)="([^"]*)"/g)) out[m[1] as string] = m[2] as string;
  return out;
}

function unescapeXml(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/** The numbers and command letters of a path, and where the next one is read from. */
interface Cursor {
  tokens: string[];
  i: number;
}

/**
 * The end point of the path command `cmd`, read from the cursor, with a lower-case command taken
 * from `at`. A curve's control points are skipped. undefined for a command it does not read.
 */
function endPoint(cur: Cursor, cmd: string, at: Pt): Pt | undefined {
  const base = cmd === cmd.toLowerCase() ? at : ORIGIN;
  const take = () => Number.parseFloat(cur.tokens[cur.i++] ?? "0");
  const kind = cmd.toUpperCase();
  if (kind === "H") return { x: base.x + take(), y: at.y };
  if (kind === "V") return { x: at.x, y: base.y + take() };
  const skipped = CONTROL_NUMBERS[kind];
  if (skipped === undefined) {
    cur.i++;
    return undefined;
  }
  cur.i += skipped;
  return { x: base.x + take(), y: base.y + take() };
}

/** The points of a path's outline, curves taken as their end points, and whether it closes. */
function pathPoints(d: string): { points: Pt[]; closed: boolean } {
  const cur: Cursor = { tokens: d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [], i: 0 };
  const points: Pt[] = [];
  let cmd = "";
  let at = ORIGIN;
  let start = ORIGIN;
  let closed = false;
  while (cur.i < cur.tokens.length) {
    const t = cur.tokens[cur.i] as string;
    if (/[a-zA-Z]/.test(t)) {
      cmd = t;
      cur.i++;
      if (cmd === "Z" || cmd === "z") {
        closed = true;
        points.push(start);
        at = start;
      }
      continue;
    }
    const next = endPoint(cur, cmd, at);
    if (next === undefined) continue;
    if (cmd.toUpperCase() === "M") {
      start = next;
      cmd = cmd === "m" ? "l" : "L";
    }
    points.push(next);
    at = next;
  }
  return { points, closed };
}

/** The outline of a rect, from its position and size. */
function rectOutline(a: Record<string, string>): Outline {
  return {
    box: { x: num(a.x), y: num(a.y), w: num(a.width), h: num(a.height) },
    points: [],
    closed: true,
  };
}

/** How many corners an ellipse is read with: its curve lies under 0.2 px outside them up to 240 px across. */
const ELLIPSE_CORNERS = 64;

/** The outline of an ellipse or a circle, from its centre and radii: a line meets it on its curve, not on its box. */
function ellipseOutline(a: Record<string, string>): Outline {
  const rx = num(a.rx ?? a.r);
  const ry = num(a.ry ?? a.r);
  const cx = num(a.cx);
  const cy = num(a.cy);
  const points = Array.from({ length: ELLIPSE_CORNERS }, (_, k) => {
    const turn = (2 * Math.PI * k) / ELLIPSE_CORNERS;
    return { x: cx + rx * Math.cos(turn), y: cy + ry * Math.sin(turn) };
  });
  return {
    box: { x: cx - rx, y: cy - ry, w: 2 * rx, h: 2 * ry },
    points,
    closed: true,
    round: true,
  };
}

function lineOutline(a: Record<string, string>): Outline {
  const points = [
    { x: num(a.x1), y: num(a.y1) },
    { x: num(a.x2), y: num(a.y2) },
  ];
  return { box: bounds(points), points, closed: false };
}

/** The outline of a polygon (closed) or a polyline (open), from its list of points. */
function polyOutline(a: Record<string, string>, tag: "polygon" | "polyline"): Outline {
  const ns = (a.points ?? "").match(/-?\d*\.?\d+/g)?.map(Number) ?? [];
  const points: Pt[] = [];
  for (let k = 0; k + 1 < ns.length; k += 2)
    points.push({ x: ns[k] as number, y: ns[k + 1] as number });
  return { box: bounds(points), points, closed: tag === "polygon" };
}

/** A path closes only when it ends with a Z and is painted: an unpainted one is a line. */
function pathOutline(a: Record<string, string>): Outline | undefined {
  const p = pathPoints(a.d ?? "");
  if (p.points.length === 0) return undefined;
  return { box: bounds(p.points), points: p.points, closed: p.closed && a.fill !== "none" };
}

/** The outline of a shape element, or undefined for one with no points. */
function outlineOf(tag: string, a: Record<string, string>): Outline | undefined {
  switch (tag) {
    case "rect":
      return rectOutline(a);
    case "ellipse":
    case "circle":
      return ellipseOutline(a);
    case "line":
      return lineOutline(a);
    case "polygon":
    case "polyline":
      return polyOutline(a, tag);
    default:
      return pathOutline(a);
  }
}

/** A text element: its box from its measured width and its font's height, and where it is anchored. */
function textOf(a: Record<string, string>, content: string, m: Measurer, after: number): Text {
  const style = {
    size: num(a["font-size"], DEFAULT_FONT_SIZE),
    weight: num(a["font-weight"], REGULAR_WEIGHT) as TextStyle["weight"],
  };
  const text = unescapeXml(content);
  const metrics = m.metrics(style);
  const w = m.measure(text, style).width;
  const x0 = num(a.x);
  const anchor = a["text-anchor"];
  let x = x0;
  if (anchor === "middle") x = x0 - w / 2;
  else if (anchor === "end") x = x0 - w;
  const y = num(a.y);
  return {
    text,
    x,
    y: y - metrics.ascent,
    w,
    h: metrics.ascent + metrics.descent,
    anchor: { x: x0, y },
    after,
  };
}

/** The canvas: the size the `<svg>` element names. */
function canvasOf(svg: string): Box {
  const root = attrs(svg.match(/<svg\b([^>]*)>/)?.[1] ?? "");
  return { x: 0, y: 0, w: num(root.width), h: num(root.height) };
}

/** Does the element have a stroke that can be seen? */
function isOutlined(a: Record<string, string>): boolean {
  return (
    a.stroke !== undefined && a.stroke !== "none" && num(a["stroke-width"], DEFAULT_STROKE) > 0
  );
}

/** A closed element as a shape: with its slanted outline, if it has one, and its bar mark. */
function shapeOf(tag: string, a: Record<string, string>, outline: Outline): Shape {
  const shape: Shape = { ...outline.box, closed: true, outlined: isOutlined(a), tag };
  if (a.class === "bar") shape.bar = true;
  if (outline.points.length >= TRIANGLE && slanted(outline.points)) shape.poly = outline.points;
  if (outline.round) shape.round = true;
  return shape;
}

/** Reads an SVG's shapes, lines and texts. */
export function readSvg(svg: string, m: Measurer): Drawn {
  const size = canvasOf(svg);
  const shapes: Shape[] = [];
  const lines: Line[] = [];
  const texts: Text[] = [];
  const re =
    /<(rect|ellipse|circle|polygon|polyline|line|path|text)\b([^>]*?)(?:\/>|>([^<]*)<\/\1>)/g;
  for (const match of svg.matchAll(re)) {
    const tag = match[1] as string;
    const a = attrs(match[2] ?? "");
    if (tag === "text") {
      texts.push(textOf(a, match[3] ?? "", m, lines.length));
      continue;
    }
    const outline = outlineOf(tag, a);
    if (outline === undefined) continue;
    if (outline.closed) {
      shapes.push(shapeOf(tag, a, outline));
    } else if (isOutlined(a)) {
      lines.push({
        index: lines.length,
        points: outline.points,
        dash: a["stroke-dasharray"] ?? "",
      });
    }
  }
  return { shapes, lines, texts, size };
}
