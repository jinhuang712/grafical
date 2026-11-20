import type { Facts } from "../../../core/errors.ts";
import type { AlignmentProblem } from "./align.ts";

export type GroupCode = "group-split" | "group-conflict" | "wall-sides" | "column-order";

/** A group whose members cannot be boxed together (specs/decisions, "Layers unseen, groups as systems"). */
export interface GroupProblem {
  code: GroupCode;
  group: string;
  /** The node that stands in the way, if one does. */
  node?: string;
  found: string;
  facts: Facts;
}

/** A node placed by steps whose cell another fact keeps (specs/decisions, "Steps from another node"). */
export interface StepProblem {
  code: "step-blocked";
  node: string;
  found: string;
  facts: Facts;
}

export interface Grid {
  /** Column index of every node, from 0. */
  col: Map<string, number>;
  columns: number;
  /** Layers each column passes empty for a straight edge that skips layers. */
  reserved: Map<number, Set<number>>;
  alignProblems: AlignmentProblem[];
  groupProblems: GroupProblem[];
  stepProblems: StepProblem[];
  /** Nodes outside every group that two or more groups use: they sit between those groups. */
  shared: Set<string>;
}
