import type { LabelAlign } from "./label.ts";

/**
 * A wall (specs/decisions, "Walls as space"): empty space between two sides, each a list of nodes and groups. An edge
 * from one side to the other crosses it only where `allow` names the edge, or a node or
 * group at one of its ends.
 */
export interface Wall {
  id: string;
  between: string[];
  and: string[];
  /** Edges, nodes and groups the wall lets through. */
  allow?: string[];
  /** Drawn as a dashed edge through the wall's middle, with these words at its start. Absent: invisible. */
  label?: string;
  /** Absent: centred. */
  labelAlign?: LabelAlign;
}
