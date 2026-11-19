// The shapes of the drawing's facts (specs/decisions, "Records over prose"): what `drawing` returns for each node,
// edge, group, wall, note, text and legend entry, and the totals. Types only, with the order of a node's sides.

import type { Composition, Gutter } from "./composition.ts";

export type Side = "top" | "bottom" | "left" | "right";
export const SIDES: Side[] = ["top", "bottom", "left", "right"];

export interface DrawnNode {
  id: string;
  layer: string;
  /** Its place in its layer, left to right, from 1, and how many nodes the layer holds. */
  place: number;
  of: number;
  width: number;
  height: number;
  /** Edge ends at the node: an edge from the node to itself counts twice. */
  edges: number;
  /** Edges that meet the node, by side; a side no edge meets is left out. */
  sides: Partial<Record<Side, number>>;
  /** The length of its edges together, each counted once. */
  reach: number;
}

export interface DrawnEdge {
  id: string;
  from: string;
  to: string;
  leaves: Side;
  enters: Side;
  bends: number;
  length: number;
  /** The shortest any edge between its two ends could be: the gap between them across and down. */
  direct: number;
  /** Its length over direct, to two decimals; null when the ends touch. */
  detour: number | null;
  /** Layers between the layers of its ends: 0 for one layer or two neighbouring layers. */
  skip: number;
  /** The edges it crosses, in id order. */
  crosses: string[];
  /** Layers between its ends that it runs through, among their nodes, without meeting a node of, and the bars it was let past. */
  passes: string[];
  /** The edges it leaves or arrives with through one port, drawn as one bundle there (specs/decisions, "Fan-outs of three bundle"), in id order. */
  bundle: string[];
  /** Its step's number, drawn on it (specs/decisions, "Step badges ride the edge"); absent for an edge with none. */
  step?: number;
}

export interface DrawnGroup {
  id: string;
  members: number;
  width: number;
  height: number;
}

/**
 * A style, a type, an edge width or a mark the picture draws, or a mark the diagram names, in the legend's grid order
 * (specs/decisions, "The legend says only what the agent named").
 */
export interface DrawnLegend {
  /** The entry's address: `style:<style>`, `type:<type>`, `weight:<level>` or `mark:<text>`. */
  id: string;
  /** An edge width's sample width in pixels; null for any other entry. */
  width: number | null;
  /** The agent's words; null for a style, type or width it has not named, which the legend leaves out. */
  text: string | null;
}

/** A wall (specs/decisions, "Walls as space"): which way it runs, how long and how thick it is, and the edges through it. */
export interface DrawnWall {
  id: string;
  run: string;
  length: number;
  space: number;
  /** The edges that cross it, in id order. */
  edges: string[];
}

/** A note (specs/decisions, "Notes as callouts or footnotes"): what it is about, and how it is drawn: a callout, or a footnote and its number. */
export interface DrawnNote {
  on: string;
  as: string;
  number: number | null;
  lines: number;
}

/**
 * A text (specs/decisions, "A text is the picture's own words, and a note is words about one object"): where it sits, the layer of its cell or the side it
 * sits at, how far along that side from 0 to 1, its size and the lines its words take.
 */
export interface DrawnText {
  id: string;
  place: string;
  in: string | null;
  at: number | null;
  width: number;
  height: number;
  lines: number;
}

export interface Counts {
  nodes: number;
  edges: number;
  /** Every point where two edges cross. */
  crossings: number;
  bends: number;
  /** Edges with more than two bends (specs/decisions, "Who chose is punished"). */
  bent: number;
  /** The length of every edge together. */
  length: number;
  width: number;
  height: number;
  /** The layer with the most nodes, the node with the most edges and the longest edge; ties go to the first. */
  fullest: { id: string; nodes: number } | null;
  busiest: { id: string; edges: number } | null;
  longest: { id: string; length: number } | null;
  /** Edges that pass at least one layer. */
  passing: number;
  /** Edges that cross a group's border holding neither of their ends. */
  across: number;
  /** Pairs of runs of two edges, not one bundle, closer than 12 px side by side for over 100 px. */
  tight: number;
  /** Edge labels with under 8 px of room on two or more sides (specs/decisions, "Composition counts"). */
  crowded: number;
}

export interface Drawing {
  counts: Counts;
  /** The places behind the three composition counts. */
  composition: Composition;
  nodes: DrawnNode[];
  /** One for each pair of neighbouring layers that hold nodes. */
  gutters: Gutter[];
  edges: DrawnEdge[];
  groups: DrawnGroup[];
  walls: DrawnWall[];
  notes: DrawnNote[];
  texts: DrawnText[];
  legend: DrawnLegend[];
  /** The nodes wholly beside every node they connect to, with those nodes. */
  aside: { node: string; users: string[] }[];
}
