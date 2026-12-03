// The scene: everything the engine computes from a diagram (specs/decisions, "Layout computed again on every change", "Our own gap router").
// The layout produces it, the checker inspects it, the renderer draws it.
// Coordinates are px, origin top left, y down.

import type { Point, Rect } from "../core/geometry.ts";
import type { TypeDef } from "../objects/classes/type.ts";
import type { EdgeKind } from "../objects/edges/edge.ts";
import type { Look } from "../objects/file/style-attributes.ts";
import type { Mark, MarkSlot } from "../objects/nodes/mark.ts";
import type { NodeKind } from "../objects/nodes/node.ts";
import type { TextPlace } from "../objects/texts/text.ts";
import type { Shape } from "../shapes/index.ts";
import type { FontFace } from "../text/types.ts";
import type { NodePaint, Paint } from "../theme/paint.ts";
import type { TextRole } from "../theme/themes.ts";

/** A fact stated to steer an edge that could not hold, by what stood in its way. */
export type SteerCode =
  | "via-blocked"
  | "not-straight"
  | "no-trunk"
  | "bend-blocked"
  | "stretch-blocked";

export interface PlacedRun {
  text: string;
  face: FontFace;
  size: number;
  /** Left end of the run. */
  x: number;
  /** Baseline. */
  y: number;
}

export interface PlacedText {
  role: TextRole;
  runs: PlacedRun[];
  /** The line boxes' union: what the checker tests for overflow and collisions. */
  bbox: Rect;
}

/**
 * A layer as it is laid out. Layers are not drawn (specs/decisions, "Layers unseen, groups as systems"): the band and label stay in the scene
 * for the checker and for debugging, and the renderer skips them.
 */
export interface SceneLayer {
  id: string;
  band: Rect;
  label: PlacedText;
}

/** A system box around its member nodes (specs/decisions, "Layers unseen, groups as systems"). */
export interface SceneGroup {
  id: string;
  rect: Rect;
  /** What its styles set. */
  look?: Look;
  /**
   * Its type, a built-in one or one of the diagram's own, whose chain says the dash of its frame (specs/decisions, "A
   * type sets a shape and a dash, and one object cannot change them"). Absent: a solid frame.
   */
  type?: string;
  label: PlacedText;
  /** Ids of the member nodes, the nodes of its inner groups included. */
  members: string[];
  /** The label's second, quieter part, such as "write side", after the label. */
  sublabel?: PlacedText;
  /** How many nodes it sits in, itself counted, when it sits in another (specs/decisions, "Every layered diagram type"). Absent: 1. */
  depth?: number;
  /** true: its label sits at the place the agent stated, so the facts fix it; absent: the engine seated it. */
  stated?: true;
}

/** A layer drawn as a band across the content, because an edge ends at it (specs/decisions, "Edges that end at containers"). */
export interface SceneBand {
  /** The layer's id. */
  id: string;
  rect: Rect;
  /** Absent for a layer with no label (specs/decisions, "Layers unseen, groups as systems"). */
  label?: PlacedText;
  /** A layer with no node, drawn as one bar that edges meet and may pass (specs/decisions, "A layer with no node as one bar"). */
  bar?: true;
  /** Drawn with a box's paint and a dark label, not the band's (specs/decisions, "A layer with no node as one bar"). */
  box?: true;
  /** What the layer holds itself and what its styles set. Absent: the paint of its box or band alone. */
  look?: Look;
  /** true: an edge runs through the place the agent stated for the bar's label, and the write is refused. */
  blocked?: true;
  /** true: the bar's label sits at the fraction the agent stated, so the facts fix it; absent: the engine seated it. */
  stated?: true;
}

/** A lane (specs/decisions, "Lanes run one way"): its whole area, the header that holds its label, and the label. */
export interface SceneLane {
  id: string;
  /** What its styles set. */
  look?: Look;
  /** Layers: the header is on the left. Columns: on top. */
  run: "layers" | "columns";
  /** Ids of the member nodes in this lane. */
  members: string[];
  rect: Rect;
  head: Rect;
  label: PlacedText;
}

/** A column's heading above the first layer (specs/decisions, "Columns beside layers"): text only. */
export interface SceneHeading {
  /** The column's id. */
  id: string;
  label: PlacedText;
}

/**
 * A wall (specs/decisions, "Walls as space"): the empty space it keeps between its sides, as long as the sides
 * need. A labelled wall draws a dashed line through the middle, the label above it.
 */
export interface SceneWall {
  id: string;
  run: "across" | "beside";
  rect: Rect;
  /** From a to b; `gaps` are spans along it, in x across or y up and down, where it breaks around text. */
  line?: { a: Point; b: Point; gaps?: [number, number][] };
  label?: PlacedText;
  /**
   * true: no place along the wall keeps its label clear of the edges across it, so the label lies
   * across one, and the write is refused (specs/decisions, "A text the engine seats moves no node and no edge").
   */
  blocked?: true;
}

/**
 * A small numbered circle: a footnote's number on its target, or before its text (specs/decisions, "Notes as callouts or footnotes"); or a
 * edge's step, on the edge (specs/decisions, "Step badges ride the edge").
 */
export interface SceneBadge {
  x: number;
  y: number;
  r: number;
  label: PlacedText;
}

/**
 * A note (specs/decisions, "Notes as callouts or footnotes"), as grafical drew it: a callout card beside its target, joined to it
 * by a dotted line; or a footnote, a number on the target and its text in the list
 * at the bottom.
 */
export interface SceneNote {
  on: string;
  as: "callout" | "footnote";
  /** The words: in the card, or in the list. */
  text: PlacedText;
  card?: Rect;
  link?: { a: Point; b: Point };
  number?: number;
  /** The footnote's number on its target, and again before its text. */
  mark?: SceneBadge;
  key?: SceneBadge;
  /**
   * true: a card with no place beside its target clear of everything else, drawn at the first
   * place anyway; the write is refused (specs/decisions, "Notes as callouts or footnotes").
   */
  blocked?: true;
}

/**
 * A text (specs/decisions, "A text is the picture's own words, and a note is words about one object"): words alone, or
 * with a box of its own when it holds a fill or a border. A text in a cell takes room as a node does, but is no node of
 * the scene: no edge ends at it.
 */
export interface SceneText {
  id: string;
  place: TextPlace;
  /** Its box: the words alone, or the words and their room when it is drawn in a box. */
  rect: Rect;
  /** What the text holds of a look itself. Absent: the stylesheet's words alone. */
  look?: Look;
  /** true: a fill, a border or both draw a box around the words. */
  boxed?: true;
  text: PlacedText;
}

/**
 * What a legend entry's sample draws (specs/decisions, "A legend is a grid beside the title unless the agent states otherwise"):
 * a short edge in its line, the outline of a node's shape, a small group frame, a swatch of a style's colors, or a mark.
 */
export type LegendSample =
  | { kind: "edge"; stroke: string; width: number; dash?: string; head: boolean }
  | {
      kind: "shape";
      shape: Shape;
      fill: string;
      stroke: string;
      strokeWidth: number;
      dash?: string;
    }
  | { kind: "frame"; fill: string; stroke: string; strokeWidth: number; dash?: string }
  | { kind: "swatch"; fill: string; stroke: string; strokeWidth: number }
  | { kind: "mark"; mark: Mark };

/** One entry of the legend: its address, its sample in a rect, and the agent's words beside it (specs/decisions, "A legend is a grid beside the title unless the agent states otherwise"). */
export interface SceneLegendItem {
  /** The entry's address, such as `type:async`. */
  id: string;
  rect: Rect;
  sample: LegendSample;
  label: PlacedText;
}

/** A mark on a node, in a square the layout fixed (specs/decisions, "Marks of any kind"). */
export interface SceneMark {
  slot: MarkSlot;
  rect: Rect;
  /** The mark as the diagram holds it. The SVG writer draws it with what the provider has for it. */
  mark: Mark;
}

export interface SceneNode {
  id: string;
  layer: string;
  /** Its type's built-in kind, which the viewer compares to see that a node changed. */
  kind: NodeKind;
  /** The shape its type draws. */
  shape: Shape;
  /** Its type's paint, under what its styles set. */
  paint: NodePaint;
  /** What its styles set. Absent: its type's paint. */
  look?: Look;
  rect: Rect;
  /** Marks, in slot order. Absent: none. */
  marks?: SceneMark[];
  /** The label, then the sublabel if any. */
  texts: PlacedText[];
}

export interface SceneEdge {
  id: string;
  from: string;
  to: string;
  /** Its type, a built-in one or one of the diagram's own, whose chain says its dash and its head. */
  type: EdgeKind;
  /** What its styles set. */
  look?: Look;
  /** Orthogonal polyline from the source port to the target port. The arrowhead sits at the last point. */
  points: Point[];
  label?: PlacedText;
  /** What the styles its label marks set. Absent: a patch the color behind it, and the labels' color. */
  labelLook?: Look;
  /** true: a second arrowhead at the first point (specs/decisions, "Edges meet any side"). */
  both?: boolean;
  /** The edge width in pixels when it is not the thin one: a heavier edge (specs/decisions, "Edges meet any side", "Edge weights"). */
  width?: number;
  /** Its step's number in a ring centred on the edge (specs/decisions, "Step badges ride the edge"). */
  step?: SceneBadge;
  /** The stated side the edge could not take, and the side it took (specs/decisions, "An agent may state the side of an edge"). */
  unmet?: { end: "out" | "in"; stated: string; drawn: string }[];
  /** The facts stated to steer it that could not hold (specs/decisions, "An edge is steered by facts and never by coordinates"). */
  refused?: SteerCode[];
  /**
   * The gutters its label, or its step's badge, tried when none could hold it clear of the other
   * edges, each as the layers above and below it joined by a slash. No edge moves for it, so it lies
   * across another edge, and the write is refused (specs/decisions, "A text the engine seats moves no node and no edge").
   */
  blocked?: string[];
}

export interface Scene {
  /** The paint of the diagram's theme (specs/decisions, "A stylesheet is a .grafical file, and the built-in ones form a library"). Absent: the default theme. */
  paint?: Paint;
  /** The diagram's own types, which the chain of an edge's or a group's type reads first. Absent: none. */
  types?: TypeDef[];
  /** Round corners where room allows, from `diagram --lines round` (specs/decisions, "Edges may be drawn square or round"). Absent: square. */
  lines?: "round";
  width: number;
  height: number;
  title: PlacedText;
  /** One sentence under the title (specs/decisions, "Curation stays with the agent"). */
  subtitle?: PlacedText;
  /** The footnote at the bottom (specs/decisions, "Curation stays with the agent"). */
  note?: PlacedText;
  /** The edge styles the diagram uses, top right (DESIGNS.md, "Looks are free, while shape and dash follow the type"). Empty when it has no edges. */
  legend?: SceneLegendItem[];
  /** The frame the legend is drawn in, when the agent asked for one (specs/decisions, "A legend is a grid beside the title unless the agent states otherwise"). */
  legendFrame?: Rect;
  layers: SceneLayer[];
  /** System nodes, drawn behind nodes and edges (specs/decisions, "Layers unseen, groups as systems"). */
  groups?: SceneGroup[];
  /** Layers an edge ends at, drawn behind the groups. Absent when there are none. */
  bands?: SceneBand[];
  lanes?: SceneLane[];
  /** The headings of the columns that carry one, above the first layer. Absent when there are none. */
  headings?: SceneHeading[];
  /** Walls (specs/decisions, "Walls as space"), drawn over the groups and under the edges. Absent when there are none. */
  walls?: SceneWall[];
  /** Notes (specs/decisions, "Notes as callouts or footnotes"), drawn over everything but the edges' arrowheads. Absent when there are none. */
  notes?: SceneNote[];
  /** Texts (specs/decisions, "A text is the picture's own words, and a note is words about one object"), in creation order. Absent when there are none. */
  texts?: SceneText[];
  nodes: SceneNode[];
  edges: SceneEdge[];
}
