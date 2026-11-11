import type { LabelAlign } from "./label.ts";

/** A note (specs/decisions, "Notes as callouts or footnotes"): a short text about a node, a group or an edge, drawn as a callout or a footnote. */
export interface Note {
  /** The id of the node, group or edge it is about. */
  on: string;
  text: string;
  /**
   * true: a footnote, a number on its target and its text in a list at the bottom. Absent: a card
   * beside its target, refused where there is no room for one (specs/decisions, "A note is what the agent states").
   */
  footnote?: true;
  /** How a card's edges edge up. Absent: left. */
  labelAlign?: LabelAlign;
}
