import type { Diagram } from "../../model/types.ts";
import type { Measurer } from "../../text/types.ts";

/** What a layout starts from. */
export interface StageInput {
  facts: Diagram;
  m: Measurer;
  withText: boolean;
}
