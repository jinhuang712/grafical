import type { LabelAlign } from "./label.ts";
import type { Own } from "./style.ts";

export const EDGE_KINDS = ["call", "async", "data", "link", "optional"] as const;
export type EdgeKind = (typeof EDGE_KINDS)[number];

/**
 * The edge styles an edge is drawn in (DESIGNS.md, "Looks are free, while shape and dash follow the type", specs/decisions, "Edges meet any side"): call and data are solid, async dashed,
 * optional dotted, and a link is a plain edge with no arrowhead. The legend explains each through its edge type.
 */
export type EdgeStyleName = "solid" | "dashed" | "dotted" | "plain";

export interface Edge extends Own<"edge"> {
  id: string;
  from: string;
  to: string;
  kind: EdgeKind;
  label?: string;
  /** The styles its label marks (specs/decisions, "A label may mark a style"). */
  labelStyle?: string[];
  /** The look its label holds itself, over the styles it marks (specs/decisions, "Every attribute of a style may be set on the object itself"). */
  labelLook?: Own<"label">;
  /** Absent: centred. */
  labelAlign?: LabelAlign;
  /** true: an arrowhead at both ends. A link has none (specs/decisions, "Edges meet any side"). */
  both?: boolean;
  /** true: the edge may pass the layers with no node between its ends (specs/decisions, "A layer with no node as one bar"). */
  pass?: boolean;
  /** A weight level the stylesheet names, or a width in pixels (specs/decisions, "Edge weights"). Absent: thin. */
  weight?: string | number;
  /** The side it leaves by, where the agent states one. Absent: the router's. */
  out?: EdgeSide;
  /** The side it enters by, where the agent states one. Absent: the router's. */
  in?: EdgeSide;
  /** Its label sits beside it, where the agent took it off the edge. Absent: on the edge. */
  seat?: "beside";
  /** The type it is, when an agent defined it. */
  type?: string;
  /** The object of its own sort whose look it follows (specs/decisions, "`like` follows an object's look and nothing else"). */
  like?: string;
  /** The styles it marks. */
  style?: string[];
  /** Its number in a process, drawn as a badge on the edge (specs/decisions, "Step badges ride the edge"). Absent: none. */
  step?: number;
  /** The object it passes and on which side (specs/decisions, "An edge is steered by facts and never by coordinates"). */
  via?: EdgeVia;
  /** true: an edge with no bend, or the write is refused. */
  straight?: boolean;
  /** The edge whose trunk it runs along, which shares one of its ends. */
  with?: string;
  /** Where between its neighbours its longest inner run sits. */
  bendAt?: EdgeBend;
  /** How many times its default a detour reaches. */
  stretch?: EdgeStretch;
}

/** The highest step number: two digits fit the badge (specs/decisions, "Step badges ride the edge"). */
export const STEP_NUMBER_MAX = 99;

/** The sides an edge may pass an object by. */
export const VIA_SIDES = ["left", "right"] as const;
export type ViaSide = (typeof VIA_SIDES)[number];

export interface EdgeVia {
  object: string;
  side: ViaSide;
}

export const EDGE_BENDS = [0.25, 0.5, 0.75] as const;
export type EdgeBend = (typeof EDGE_BENDS)[number];

export const EDGE_STRETCHES = [1.25, 1.5, 2] as const;
export type EdgeStretch = (typeof EDGE_STRETCHES)[number];

/** A side of a node that an edge leaves or enters by. */
export const EDGE_SIDES = ["top", "bottom", "left", "right"] as const;
export type EdgeSide = (typeof EDGE_SIDES)[number];

export const DEFAULT_EDGE_KIND: EdgeKind = "call";
