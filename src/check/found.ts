// A defect as a check finds it, before check() fills in its owner. Pure.

import type { Defect } from "../errors.ts";

/** A defect before its owner is filled in from its code. */
export type Found = Omit<Defect, "owner">;
