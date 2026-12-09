// A small diamond: one size, as wide as it is high, and no label drawn (FEATURES.md, "Types and shapes").

import { corner, lineRoom, textInside, textTop } from "./common.ts";
import { diamondDraw, diamondMeet, diamondSample } from "./diamond.ts";
import type { ShapeDef } from "./types.ts";

/** The one size of a small diamond, which has no label (FEATURES.md, "Types and shapes"). */
export const SMALL_DIAMOND = 28;

export const smallDiamond: ShapeDef = {
  name: "small-diamond",
  dot: true,
  dashes: true,
  leftSlot: false,
  narrowsWithText: false,
  ownHeight: true,
  roomBeside: 0,
  box: () => ({ w: SMALL_DIAMOND, h: SMALL_DIAMOND }),
  lineRoom,
  textInside,
  textTop,
  corner,
  meet: diamondMeet,
  draw: diamondDraw,
  // A small diamond is as wide as it is high.
  sample: (s) => diamondSample(s, s.rect.h / 2),
};
