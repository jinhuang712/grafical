import type { Measurer } from "../../text/types.ts";
import type { Landed } from "./land.ts";

/** What a layout starts from. */
export interface StageInput {
  landed: Landed;
  m: Measurer;
  withText: boolean;
}
