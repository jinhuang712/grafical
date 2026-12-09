// Node sizes (DECISIONS.md, "Nodes sized to their text"). A node with no size takes a medium box, or a large
// one when its text does not fit the medium box. A diagram whose sizing is fixed
// gives every such node a medium box, as before DECISIONS.md, "Nodes sized to their text". The fit test is the checker's
// overflow rule (DECISIONS.md, "Defects owned by who can fix them"), so a node the engine sizes overflows only when its text
// does not fit the large box either.

import type { Rect } from "../../core/geometry.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { type Marks, marksByNode } from "../../objects/marks.ts";
import {
  DEFAULT_MARK_SIZE,
  isEmoji,
  MARK_SLOTS,
  type Mark,
  markStyle,
  markText,
} from "../../objects/nodes/mark.ts";
import type { DiagramNode } from "../../objects/nodes/node.ts";
import { nodesIn, withLayers } from "../../objects/places.ts";
import { SHAPE, type ShapeDef } from "../../shapes/index.ts";
import type { SizeStep } from "../../shapes/sizes.ts";
import type { Line, Measurer } from "../../text/types.ts";
import { markedLook } from "../../theme/look.ts";
import { shapeOf } from "../../theme/paint.ts";
import { PAINT, TYPE_RAMP, type TypeRamp, themeOf } from "../../theme/themes.ts";
import { lineHeight } from "../base/lines.ts";
import { FRAME, MARK, MARK_STEP, markTextSize } from "../base/sizes.ts";
import { ceil4, ceil8 } from "../base/snap.ts";
import type { Box, Occupant, Rows } from "../grid/cells.ts";
import type { SceneMark } from "../scene/scene.ts";

/**
 * How wide a mark is (DECISIONS.md, "Marks of any kind"). A picture is a square. A text sits on a badge that is as
 * wide as the text and its padding, and at least a square, so that `NEW` fits.
 */
export function markWidth(mark: Mark, m: Measurer): number {
  const step = MARK_STEP[markStyle(mark).size ?? DEFAULT_MARK_SIZE];
  const text = markText(mark);
  if (text === undefined || isEmoji(text)) return step.h;
  const size = markTextSize(text, markStyle(mark).size);
  return Math.max(step.h, Math.ceil(m.measure(text, { size, weight: 600 }).width + 2 * step.padX));
}

/** How high a mark is (DECISIONS.md, "Marks of any kind"). */
export function markHeight(mark: Mark): number {
  return MARK_STEP[markStyle(mark).size ?? DEFAULT_MARK_SIZE].h;
}

/** The width a node's text gives up for its left mark `mark` (DECISIONS.md, "Marks of any kind"). A diamond, a circle and a dot have no left slot. */
export function leftInset(mark: Mark | undefined, m: Measurer, shape: ShapeDef): number {
  if (mark === undefined || !shape.leftSlot) return 0;
  return markWidth(mark, m) + MARK.leftGap;
}

/**
 * Where a node's marks go (DECISIONS.md, "Marks of any kind"). A corner mark is centred on the corner of its node's
 * shape, on the height of the mark: half of it lies outside the node on each axis, so a large mark covers the
 * corner as a small one does. A wide badge grows inward along the edge. The left mark is
 * inside the box, where the room for text starts. A diamond, a circle and a dot have corner marks only.
 */
export function markRects(
  marks: Marks | undefined,
  r: Rect,
  m: Measurer,
  shape: ShapeDef,
): SceneMark[] {
  const out: SceneMark[] = [];
  for (const slot of MARK_SLOTS) {
    const mark = marks?.[slot];
    if (mark === undefined) continue;
    const w = markWidth(mark, m);
    const h = markHeight(mark);
    const overhang = h / 2;
    let rect: Rect;
    if (slot === "left") {
      if (leftInset(mark, m, shape) === 0) continue;
      rect = { x: r.x + (r.w - shape.lineRoom(r.w, r.h, 0)) / 2, y: r.y + (r.h - h) / 2, w, h };
    } else {
      // A corner mark grows away from its corner, so it stays over the same corner.
      const at = shape.corner(r, slot);
      const x = slot.endsWith("left") ? at.x - overhang : at.x - w + overhang;
      const y = at.y - overhang;
      rect = { x, y, w, h };
    }
    out.push({ slot, rect, mark });
  }
  return out;
}

/**
 * How many times the lines of a diamond or a circle are wrapped again at most, each for the taller block the last
 * wrap needed. The code and its history give no reason for 4.
 */
const REWRAPS = 4;
/** How far a line or a block may run past its room and still fit: float noise, never a real pixel. */
const FIT_SLACK = 1e-6;

/** A node's label and sublabel, wrapped to the room its shape gives its text (DECISIONS.md, "Every layered diagram type"). */
export function nodeLines(
  node: Pick<DiagramNode, "text" | "sublabel">,
  at: { box: { w: number; h: number }; shape: ShapeDef },
  m: Measurer,
  T: TypeRamp,
  /** Width the text gives up on the left, for a left mark (DECISIONS.md, "Marks of any kind"). */
  inset = 0,
): { label: Line[]; sub: Line[]; room: number } {
  const { text: label, sublabel } = node;
  const { shape } = at;
  const { w, h } = at.box;
  const wrap = (room: number) => ({
    label: m.wrap(label, T["node-label"], room),
    sub:
      sublabel === undefined || sublabel === "" ? [] : m.wrap(sublabel, T["node-sublabel"], room),
    room,
  });
  if (!shape.narrowsWithText) return wrap(shape.lineRoom(w, h, 0) - inset);
  // These lines narrow as the text block grows, so wrap again until the block
  // the lines were wrapped for holds them.
  const lh = lineHeight("node-label", m, T);
  const subLh = lineHeight("node-sublabel", m, T);
  let blockH = lh;
  let out = wrap(shape.lineRoom(w, h, blockH));
  for (let k = 0; k < REWRAPS; k++) {
    const need = out.label.length * lh + out.sub.length * subLh;
    if (need <= blockH) break;
    blockH = need;
    out = wrap(shape.lineRoom(w, h, blockH));
  }
  return out;
}

/**
 * Does the node's text fit a node of this step, beside its left mark `look.left`, by the checker's rule? The default
 * theme gives the type sizes and the shape unless they are handed in.
 */
export function fits(
  node: DiagramNode,
  step: SizeStep,
  m: Measurer,
  look: { left: Mark | undefined; T?: TypeRamp; shape?: ShapeDef },
): boolean {
  const { left, T = TYPE_RAMP, shape = shapeOf(PAINT, undefined, node.type) } = look;
  // A dot draws no text, so any label fits it.
  if (shape.dot) return true;
  const box = shape.box(step);
  const { label, sub, room } = nodeLines(node, { box, shape }, m, T, leftInset(left, m, shape));
  if (label.length > FRAME.labelLines || sub.length > FRAME.sublabelLines) return false;
  if ([...label, ...sub].some((l) => l.width > room + FIT_SLACK)) return false;
  const block =
    label.length * lineHeight("node-label", m, T) + sub.length * lineHeight("node-sublabel", m, T);
  return block <= box.h - 2 * SHAPE.textPadY + FIT_SLACK;
}

interface Sized {
  label: string;
  sublabel: string | undefined;
  inset: number;
  shape: ShapeDef;
  step: SizeStep;
}

// The answer depends only on the node's text, its shape, the measurer and the type sizes, so
// it is kept per node object while those are unchanged: slot choice lays out many trials.
const cache = new WeakMap<Measurer, WeakMap<DiagramNode, Sized & { ramp: TypeRamp }>>();

function autoSize(
  node: DiagramNode,
  m: Measurer,
  look: { T: TypeRamp; shape: ShapeDef; left: Mark | undefined },
): SizeStep {
  const { T, shape, left } = look;
  let byNode = cache.get(m);
  if (byNode === undefined) {
    byNode = new WeakMap();
    cache.set(m, byNode);
  }
  const hit = byNode.get(node);
  if (
    hit !== undefined &&
    hit.ramp === T &&
    hit.shape === shape &&
    hit.label === node.text &&
    hit.sublabel === node.sublabel &&
    hit.inset === leftInset(left, m, shape)
  ) {
    return hit.step;
  }
  const step: SizeStep = fits(node, "m", m, look) ? "m" : "l";
  byNode.set(node, {
    label: node.text,
    sublabel: node.sublabel,
    inset: leftInset(left, m, shape),
    shape,
    step,
    ramp: T,
  });
  return step;
}

/**
 * The step a node is drawn at: its own, or else the one its styles give it, or else the one its text fits beside its
 * left mark `left` (DECISIONS.md, "A node's width and height take a multiple of its size").
 */
export function sizeOf(
  node: DiagramNode,
  d: Diagram,
  m: Measurer,
  left: Mark | undefined,
): SizeStep {
  const step = node.size ?? markedLook(d, node.style).size;
  if (step !== undefined) return step;
  if (d.sizing === "fixed") return "m";
  const theme = themeOf(d);
  return autoSize(node, m, {
    T: theme.type,
    shape: shapeOf(theme.paint, d.types, node.type),
    left,
  });
}

/** The shape each node of a diagram draws, by the diagram's theme and its own types. */
export function shapesOf(d: Diagram): (n: DiagramNode) => ShapeDef {
  const P = themeOf(d).paint;
  return (n) => shapeOf(P, d.types, n.type);
}

/**
 * The box a node is laid out in: its step's, times its multiples of width and height, rounded up to 8 px across and
 * 4 px down so that its centre and sides stay on the 4 px grid (DECISIONS.md, "A node's width and height take a
 * multiple of its size"). A dot and a choice keep their one size. The node must be sized (withSizes), and `shape` is
 * the one it draws.
 */
export function boxOf(n: DiagramNode, shape: ShapeDef): { w: number; h: number } {
  const box = shape.box(n.size ?? "m");
  if (shape.dot) return box;
  return {
    w: n.width === undefined ? box.w : ceil8(box.w * n.width),
    h: n.height === undefined ? box.h : ceil4(box.h * n.height),
  };
}

/**
 * The box what takes a cell is laid out in: a node's, by the shape it draws, or the box a text's words need (DECISIONS.md,
 * "A text is the picture's own words, and a note is words about one object").
 */
export function cellBox(o: Occupant, shape: (n: DiagramNode) => ShapeDef): Box {
  return o.kind === "text" ? o.box : boxOf(o.node, shape(o.node));
}

/**
 * The height of what takes each cell, in its layer: the plain nodes of a layer take the height of the tallest of them,
 * so that their tops line up. Dots, diamonds, circles, a node with a multiple of its height and a text keep their own, and a
 * shorter one is centred in the layer. The nodes must be sized (withSizes).
 */
export function layerHeights(d: Diagram, rows: Rows): Map<string, number> {
  const shape = shapesOf(d);
  const out = new Map<string, number>();
  for (const row of rows) {
    const plain = row.filter(
      (o) => o.kind === "node" && !shape(o.node).ownHeight && o.node.height === undefined,
    );
    const tallest = Math.max(0, ...plain.map((o) => cellBox(o, shape).h));
    for (const o of row) {
      if (out.has(o.id)) continue;
      out.set(o.id, plain.includes(o) ? tallest : cellBox(o, shape).h);
    }
  }
  return out;
}

/**
 * The diagram with every node's step filled in, and the multiples its own value or its styles give it, for layout:
 * never through `like`, and never on a dot or a choice. The input is not changed.
 */
export function withSizes(d: Diagram, m: Measurer): Diagram {
  const shape = shapesOf(d);
  const marks = marksByNode(d);
  const sized = (n: DiagramNode): DiagramNode => {
    const look = markedLook(d, n.style);
    const width = n.width ?? look.width;
    const height = n.height ?? look.height;
    const out: DiagramNode = { ...n, size: sizeOf(n, d, m, marks.get(n.id)?.left) };
    delete out.width;
    delete out.height;
    if (shape(n).dot) return out;
    if (width !== undefined) out.width = width;
    if (height !== undefined) out.height = height;
    return out;
  };
  return withLayers(
    d,
    d.layers.map((l) => ({ layer: l, nodes: nodesIn(d, l).map(sized) })),
  );
}
