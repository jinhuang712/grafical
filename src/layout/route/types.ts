import type { TypeDef } from "../../objects/classes/type.ts";
import type { Edge } from "../../objects/edges/edge.ts";
import type { Paint } from "../../theme/paint.ts";
import { PAINT } from "../../theme/themes.ts";
import type { PNode } from "../place/across.ts";
import type { SideSlot } from "../place/sideways.ts";

/** What the router must keep clear of, from placement. */
export interface RouteExtra {
  /** Edges that run straight sideways between neighbours, and their edges. */
  sideways: Map<string, SideSlot>;
  /**
   * x spans, by layer, no vertical track may take where it enters the layer from above: a text in the head above it,
   * a wall's space, and the side of each frame that runs through the whole gutter above, which no track runs along.
   */
  forbidTop: Map<number, [number, number][]>;
  /** x spans, by layer, no vertical track may take where it leaves the layer downward: a text in its feet or a mark at its nodes' bottoms, and the side of each frame that runs through the gutter below. */
  forbidBottom: Map<number, [number, number][]>;
  /** x spans, by layer, no vertical track may take where it runs through the layer: those of forbidTop, and each frame's side through its row. */
  forbidThrough: Map<number, [number, number][]>;
  /** x spans no track may take in a gap, by `${layer}:${k}`: labels of sideways edges. */
  forbidGap: Map<string, [number, number][]>;
  /** Left end of the label of each sideways edge that has one. */
  sideLabelX: Map<string, number>;
  /** Edges routed to a stand-in for a container (specs/decisions, "Edges that end at containers"): they never share a port or trunk. */
  alone: Set<string>;
  /**
   * The ends, by edge id, that meet a band across layers: the band spans the content, so
   * such an end takes a corridor as if it lay straight past the other end.
   */
  bandEnds: Map<string, { from: boolean; to: boolean }>;
  /**
   * Edges that never leave by a side: those to a column lane (specs/decisions, "Lanes run one way"), whose border
   * runs the whole height and would leave a side exit only a stub.
   */
  noSideExit: Set<string>;
  /** Group nodes across, with the layers they span and the nodes inside them (specs/decisions, "Layers unseen, groups as systems", "Every layered diagram type"). */
  boxes: Box[];
  /**
   * x spans, by layer, where an edge between two nodes of the layer may not run through the
   * gutter above it: a wall's space lies in it, or a lane's border runs below its tracks.
   */
  closedAbove: Map<number, [number, number][]>;
  /** The x of each frame's side that runs through the whole of a gutter, by gutter: no label lies across one. */
  gutterSides: number[][];
  /** Where a text lies in a gutter, by gutter: no run along the gutter crosses one. */
  gutterTexts: [number, number][][];
  /** Each wall across, whose space only the edges it lets through may cross. */
  walls: WallRoom[];
  /** The paint of the diagram's theme and its own types, which say which edges draw one line and may share a trunk. */
  paint: Paint;
  types: readonly TypeDef[] | undefined;
}

/** A wall across as the router keeps edges out of it: its space across, the gutter it lies in, and the edges it lets through. */
export interface WallRoom {
  x0: number;
  x1: number;
  gutter: number;
  lets: ReadonlySet<string>;
}

/** A group's border, as the router keeps edges out of it. */
export interface Box {
  /** The group's ID. */
  id: string;
  x0: number;
  x1: number;
  top: number;
  bottom: number;
  members: Set<string>;
}

export const NO_EXTRA: RouteExtra = {
  sideways: new Map(),
  forbidTop: new Map(),
  forbidBottom: new Map(),
  forbidThrough: new Map(),
  forbidGap: new Map(),
  sideLabelX: new Map(),
  alone: new Set(),
  bandEnds: new Map(),
  noSideExit: new Set(),
  boxes: [],
  closedAbove: new Map(),
  gutterSides: [],
  gutterTexts: [],
  walls: [],
  paint: PAINT,
  types: undefined,
};

export type Side = "top" | "bottom" | "left" | "right";

/**
 * down: to a lower layer. up: to a higher layer. uturn: within one layer through the
 * gutter below it or above it, and every self-loop. neighbour: straight across the gap
 * between two neighbours.
 */
export type PlanKind = "down" | "up" | "uturn" | "neighbour";

export interface LabelBox {
  w: number;
  h: number;
  /**
   * A step's badge rides the edge at one end of the node, which must lie over a straight
   * part (specs/decisions, "Step badges ride the edge"): how far the edge's arrowheads reach, at its start and end.
   */
  badge?: { start: number; end: number };
  /** The label wrapped onto more lines, narrower: asked for only when it does not fit on one. */
  narrower?: () => LabelForm[];
  /** The agent took the label off its edge (specs/decisions, "An edge's label sits on its edge"). */
  beside?: boolean;
}

/** One way to set a label: its box, its lines, and the width it wraps at. */
export interface LabelForm {
  w: number;
  h: number;
  lines: number;
  maxWidth: number;
}

/** The space beside node k of a layer, where vertical tracks may run. */
export interface Gap {
  layer: number;
  /** The gap left of node k. k equal to the node count is the gap after the last node. */
  k: number;
  /** Usable range for tracks. Outer gaps are open on their outer side. */
  lo: number;
  hi: number;
  /** Spans inside the range that no track may take. */
  forbid: [number, number][];
}

export interface Plan {
  edge: Edge;
  u: PNode;
  v: PNode;
  kind: PlanKind;
  srcSide: Side;
  dstSide: Side;
  /** Gutters in path order. Gutter i lies below layer i. */
  gutters: number[];
  /** Layers the path crosses between its ends, in path order. */
  between: number[];
  /** gaps[j] lies in between[j], between gutters[j] and gutters[j + 1]. */
  gaps: Gap[];
  /** Placement-only x of every waypoint: the source, each gap, the target. */
  ideal: number[];
  /** x of a port on a top or bottom side, or the y offset from the layer's middle on a left or right side. */
  srcPort: number;
  dstPort: number;
  gapX: number[];
  /** The visit of each gutter in path order. */
  visits: Visit[];
  label: LabelBox | undefined;
  /** Index into gutters of the gutter that carries the label. */
  labelAt: number;
  /** The fan-out this edge leaves by: one port and one trunk. */
  bundle: Bundle | undefined;
  /** The fan-in this edge arrives by: one port, each edge joining it on its own row. */
  fanIn: Bundle | undefined;
  /** Where a sideways edge runs. */
  side: SideSlot | undefined;
  /** The label of a sideways edge, in its layer beside its edge. */
  sideLabel: { x0: number; w: number; h: number } | undefined;
  /**
   * A side exit: the edge leaves its source's left or right side at the middle of
   * the layer, and turns at this x into its target. Undefined for every other edge.
   */
  turn: number | undefined;
  /**
   * A side entry (specs/decisions, "Edges meet any side"): the edge leaves its source's top or bottom at this x, runs
   * straight to the target's layer, and turns into its left or right side at the
   * middle of the layer. Undefined for every other edge.
   */
  turnIn: number | undefined;
  /**
   * A stated side that faces away from the other end: the turn stands beside its own node and
   * the gutter's run takes the edge on, so no port sits at the turn.
   */
  away?: true;
}

export interface Bundle {
  id: string;
  members: Plan[];
  port: number;
}

export interface Stub {
  x: number;
  /** Enters the gutter from its top boundary, or from its bottom one. */
  top: boolean;
}

/** One horizontal run in one gutter, shared by the members of a bundle. */
export interface Visit {
  id: string;
  gutter: number;
  members: { plan: Plan; j: number }[];
  stubs: Stub[];
  lo: number;
  hi: number;
  label: VisitLabel | undefined;
  /** Row in the gutter, top first. -1 for a straight edge, which needs none. */
  row: number;
  /** Runs of one fan-out or fan-in share their trunk's stub: their stubs at one x are one line. */
  bundle?: string | undefined;
}

export interface VisitLabel {
  edgeId: string;
  /** above or below the run, on it, or on or beside a straight vertical edge. */
  mode: "above" | "below" | "beside" | "on";
  x0: number;
  /** The x of the label's own edge through it, when it sits above or below the run on that edge. */
  through?: number;
  /** The agent took the label off its edge. */
  beside?: boolean;
  w: number;
  h: number;
  /** Lines the label takes, and the width it wraps at when that is more than one. */
  lines: number;
  maxWidth: number;
  narrower: (() => LabelForm[]) | undefined;
  /**
   * A step's badge rides the edge at one end of the label (specs/decisions, "Step badges ride the edge"): how far the edge's
   * arrowheads reach into the gutter from its top and from its bottom, where the edge meets a node.
   */
  badge?: { top: number; bottom: number };
}

export interface Routing {
  plans: Plan[];
  /** Visits per gutter. */
  gutters: Visit[][];
  /** Layers per gutter. */
  rows: number[];
  /**
   * The edges whose label no gutter of their path could hold clear of the other edges, each
   * with those gutters (specs/decisions, "A text the engine seats moves no node and no edge"). The label sits in the slot
   * that costs least, and the write is refused.
   */
  blocked: Map<string, number[]>;
  /** Horizontal extent of all routes and labels, relative to the centre line. */
  minX: number;
  maxX: number;
}

export const EPS = 1e-6;
/** Every x the router picks lies on this grid, in px, so that the same placement always gives the same routes. */
export const GRID = 4;
/** Least distance between two vertical tracks in one gap. */
export const TRACK_MIN = 8;
/** Least distance between a port and an edge on the far boundary of its gutter. */
export const CLEAR = 8;
/** What a jog costs a corridor, in px of travel. */
export const JOG = 96;
/** What a crossing costs a corridor, in px of travel. */
export const CROSS = 2 * JOG;
/** The weight of a port or gap track that keeps its edge straight. */
export const STRAIGHT = 16;
