import type { Column } from "./column.ts";
import type { Edge } from "./edge.ts";
import type { Group } from "./group.ts";
import type { Lane } from "./lane.ts";
import type { Layer } from "./layer.ts";
import type { Legend, LegendPlace, LegendRun } from "./legend.ts";
import type { DiagramNode } from "./node.ts";
import type { Note } from "./note.ts";
import type { Own, Style } from "./style.ts";
import type { DiagramText } from "./text.ts";
import type { TypeDef } from "./type.ts";
import type { Wall } from "./wall.ts";

export const FORMAT_VERSION = 1;

export interface DiagramTitle {
  /** From 0 to 1 across the picture: the title's own point at this fraction meets the width's. */
  at: number;
  side: "top" | "bottom";
}

/** How the engine sizes a node that has no size (specs/decisions, "Nodes sized to their text"). */
export const SIZINGS = ["auto", "fixed"] as const;
export type Sizing = (typeof SIZINGS)[number];

export interface Diagram extends Own<"diagram"> {
  /** The format version (DESIGNS.md, "What grafical cannot fully read, it refuses"). */
  grafical: number;
  title: string;
  /** One sentence under the title (specs/decisions, "Curation stays with the agent"). */
  subtitle?: string;
  /** A footnote, such as "Not shown: …" (specs/decisions, "Curation stays with the agent"). */
  caption?: string;
  /** How edges are drawn. Absent: square corners, or the stylesheet's (specs/decisions, "Edges may be drawn square or round"). */
  lines?: "round";
  /** Where the title sits (specs/decisions, "A region's label sits at a fraction of a side"). Absent: top left. */
  titleAt?: DiagramTitle;
  /** "fixed": a node with no size is a medium node, whatever its text. Absent: auto (specs/decisions, "Nodes sized to their text"). */
  sizing?: "fixed";
  /** A built-in stylesheet's name, or a stylesheet's path relative to the file (specs/decisions, "Themes and stylesheets"). Absent: the default. */
  stylesheet?: string;
  /** The styles the diagram marks, such as its spacing (specs/decisions, "Styles set spacing as CSS does, and a later style wins"). */
  style?: string[];
  /** Types an agent defined, in creation order. Absent: none. */
  types?: TypeDef[];
  /** Named looks, in creation order. Absent: none. */
  styles?: Style[];
  /** The legend's words (specs/decisions, "A legend for widths and marks", "The legend says only what the agent named"). */
  legend?: Legend;
  /** How the legend runs. Absent: a grid by kind (specs/decisions, "A legend runs as a grid by kind unless the agent chooses across or down"). */
  legendRun?: Exclude<LegendRun, "grid">;
  /** Where the legend sits. Absent: beside the title (specs/decisions, "A legend sits beside the title unless the agent puts it under the title or the picture"). */
  legendPlace?: Exclude<LegendPlace, "beside-title">;
  /** The legend is drawn in a light frame. Absent: no frame. */
  legendFrame?: true;
  /** Ordered top to bottom. */
  layers: Layer[];
  /** Nodes in no layer, each placed by steps from another node, in creation order (specs/decisions, "Steps from another node"). */
  nodes?: DiagramNode[];
  /** The systems, in creation order. Absent or empty: no groups. Members name their group (specs/decisions, "Layers unseen, groups as systems"). */
  groups?: Group[];
  /** The swimlanes. Lanes that run as columns go left to right in this order (specs/decisions, "Lanes run one way"). */
  lanes?: Lane[];
  /** Columns, left to right (specs/decisions, "Columns beside layers"). */
  columns?: Column[];
  /** Empty space between two sides, in creation order (specs/decisions, "Walls as space"). */
  walls?: Wall[];
  /** One note at most per node, group or edge, in creation order (specs/decisions, "Notes as callouts or footnotes"). */
  notes?: Note[];
  /** Words of the picture's own, in creation order (specs/decisions, "A text is the picture's own words, and a note is words about one object"). Absent or empty: none. */
  texts?: DiagramText[];
  /** Ordered: list order is creation order, and decides nothing visual. */
  edges: Edge[];
}
