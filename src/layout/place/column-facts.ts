// What the room between columns is asked of (specs/placement.md, "The column grid"): what placement across
// knows before any column has an x, and the terms and borders that every fact states its distance with.

import type { Diagram } from "../../objects/diagram.ts";
import type { Grid } from "../grid/index.ts";
import type { PLayer, PlaceText, PNode } from "./across.ts";
import type { Spaces } from "./column-spaces.ts";
import type { GroupTree } from "./group-tree.ts";
import type { LaneBlocks } from "./lane-blocks.ts";

/** The room a group's label takes past its members (DECISIONS.md, "A region's label sits at a fraction of a side"). */
export interface TitleRoom {
  /** The strip a label beside a group's layers takes inside its box, clear of every member. */
  strip: (g: string) => { left: number; right: number };
  /** The room a label outside a group's left or right side takes past its box. */
  outRoom: (g: string) => { left: number; right: number };
  /** The width a label above or below the layers takes; one beside them takes none. */
  labelSpan: (g: string) => number;
  /** Whether a group, or one inside it, takes room past its members for its label. */
  grows: (g: string) => boolean;
}

/** What placement across knows before any column has an x. */
export interface Across {
  d: Diagram;
  text: PlaceText;
  grid: Grid;
  nodes: Map<string, PNode>;
  layers: PLayer[];
  tree: GroupTree;
  lanes: LaneBlocks;
  /** The nodes of each column that holds one, columns left to right. */
  columnOrder: PNode[][];
  title: TitleRoom;
  spaces: Spaces;
}

/** Asks column j to lie at least dist right of column i. */
export type Add = (i: number, j: number, dist: number) => void;

/** A side of a node or a box as the x of a column plus d. */
export interface Term {
  col: number;
  d: number;
}

/** The sides of what lies either side of a gap, and how far apart they keep. */
export interface Borders {
  /** The left side of a group's box, as terms x - d from each member. */
  leftEdge: (g: string) => Term[];
  /** The right side of a group's box, as terms x + d. */
  rightEdge: (g: string) => Term[];
  /** The right side of what lies left of a gap beside `other`: the node, or its outermost box `other` is not in. */
  rightTerms: (n: PNode, other: PNode) => Term[];
  /** The left side of what lies right of a gap beside `other`. */
  leftTerms: (n: PNode, other: PNode) => Term[];
  /** The space between two groups, or between a group and a node, with their margins. */
  room: (x: string | undefined, y: string | undefined) => number;
  /** Keeps every right side in `rights` `space` left of every left side in `lefts`. */
  keep: (rights: Term[], lefts: Term[], space: number) => void;
  /** Keeps what lies right of a, and the box it is in, `space` left of what lies left of b. */
  keepApart: (a: PNode, b: PNode, space: number) => void;
}
