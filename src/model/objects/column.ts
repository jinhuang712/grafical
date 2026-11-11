import type { Own } from "./style.ts";

/** A column (specs/decisions, "Columns beside layers"): a guide that its nodes follow, left of the next column's in every layer. */
export interface Column extends Own<"column"> {
  id: string;
  /** A heading above the first layer (specs/decisions, "A column may carry a heading"). */
  label?: string;
  /** Where its heading sits, from 0 to 1 along the column's span. Absent: centred. */
  labelAt?: number;
  /** The styles it marks (specs/decisions, "Styles set spacing as CSS does, and a later style wins"). */
  style?: string[];
}
