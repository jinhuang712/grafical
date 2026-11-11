import type { LabelAlign } from "./label.ts";
import type { Own } from "./style.ts";

/**
 * A lane: a labelled band that names who owns what (specs/decisions, "Lanes run one way"). Its members name
 * it: layers, when lanes run as layers, or nodes, when lanes run as columns. All
 * lanes of a diagram run one way.
 */
export interface Lane extends Own<"lane"> {
  id: string;
  label: string;
  /** Where its label sits, from 0 to 1 along its head (specs/decisions, "A region's label sits at a fraction of a side"). */
  labelAt?: number;
  /** Absent: left in a lane of layers and centred in a lane of columns. */
  labelAlign?: LabelAlign;
  /** The object of its own sort whose look it follows (specs/decisions, "`like` follows an object's look and nothing else"). */
  like?: string;
  /** The styles it marks. */
  style?: string[];
}
