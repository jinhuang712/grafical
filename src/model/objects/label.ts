import type { EdgeSide } from "./edge.ts";

/**
 * Where a group's label sits, as the agent states it (specs/decisions, "The agent states where a group's label sits"):
 * in the head or the foot, at the node's left, middle or right, or centred just outside its
 * top or bottom side, or beside its layers inside or outside its left or right side. Absent:
 * in the head, where the edges into the group's first layer keep their centres.
 */
export interface GroupTitle {
  /** From 0 to 1 along the side: the label's own point at this fraction meets the side's. */
  at: number;
  side: EdgeSide;
  place: LabelPlace;
}

export const LABEL_PLACES = ["inside", "outside"] as const;
export type LabelPlace = (typeof LABEL_PLACES)[number];

/** The places a blocked title is tried at: each end and the middle of the sides it reads best on. */
export const GROUP_TITLES: readonly GroupTitle[] = [
  { at: 0, side: "top", place: "inside" },
  { at: 0.5, side: "top", place: "inside" },
  { at: 1, side: "top", place: "inside" },
  { at: 0, side: "bottom", place: "inside" },
  { at: 0.5, side: "bottom", place: "inside" },
  { at: 1, side: "bottom", place: "inside" },
  { at: 0.5, side: "top", place: "outside" },
  { at: 0.5, side: "bottom", place: "outside" },
  { at: 0.5, side: "left", place: "inside" },
  { at: 0.5, side: "right", place: "inside" },
  { at: 0.5, side: "left", place: "outside" },
  { at: 0.5, side: "right", place: "outside" },
];

/** How a text's edges edge up (specs/decisions, "An agent sets a label's breaks and its alignment"). */
export const LABEL_ALIGNS = ["left", "center", "right"] as const;
export type LabelAlign = (typeof LABEL_ALIGNS)[number];
