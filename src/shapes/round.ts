// A round box: a rectangle whose corners take a radius of their own from the theme, rounder than a box's.

import { roundedBox } from "./box.ts";

export const round = roundedBox("round", { node: (n) => n.roundRadius });
