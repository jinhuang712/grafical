import type { DiagramNode } from "./node.ts";
import type { Own } from "./style.ts";

/**
 * How a layer is drawn once an edge ends at it (specs/decisions, "A layer with no node as one bar"): as a node, with a node's
 * paint and a dark label, or as a band, with the band's light fill and muted label.
 */
export const LAYER_LOOKS = ["box", "band"] as const;
export type LayerLook = (typeof LAYER_LOOKS)[number];

export interface Layer extends Own<"layer"> {
  id: string;
  /** Where its label sits, from 0 to 1 along its head (specs/decisions, "A region's label sits at a fraction of a side"). */
  labelAt?: number;
  /** Its name, drawn only when the layer is drawn (specs/decisions, "A layer with a look is drawn"). */
  label?: string;
  /** The lane this layer lies in, when lanes run as layers (specs/decisions, "Lanes run one way"). */
  lane?: string;
  /** How the layer is drawn; a layer with a look is drawn though no edge ends at it. Absent: the layer is drawn only once an edge ends at it, a node with no node in it and a band with nodes (specs/decisions, "A layer with no node as one bar", "A layer with a look is drawn"). */
  look?: LayerLook;
  /** The styles it marks (specs/decisions, "Styles set spacing as CSS does, and a later style wins"). */
  style?: string[];
  /** Ordered: list order is the order within the layer. */
  nodes: DiagramNode[];
  /**
   * The ids of its members in order across, nodes and texts both, kept only while a text sits in the layer (specs/decisions, "A text sits in a cell, at a side of the picture or at its foot",
   * specs/grafical-file.md, "Position as a relation"). Its nodes run in the order of `nodes`.
   */
  order?: string[];
}
