// A small diamond: a choice, one size, as wide as it is high, and no label drawn (specs/decisions, "A choice is a small
// diamond").

import { lineRoom, textInside, textTop } from "./common.ts";
import { diamondDraw, diamondMeet, diamondSample } from "./diamond.ts";
import type { ShapeDef } from "./types.ts";

/** The one size of a choice, a small diamond with no label (specs/decisions, "A choice is a small diamond"). */
export const CHOICE = 28;

export const smallDiamond: ShapeDef = {
  name: "small-diamond",
  dot: true,
  leftSlot: false,
  narrowsWithText: false,
  ownHeight: true,
  roomBeside: 0,
  box: () => ({ w: CHOICE, h: CHOICE }),
  lineRoom,
  textInside,
  textTop,
  meet: diamondMeet,
  draw: diamondDraw,
  // A choice is a small diamond: as wide as it is high.
  sample: (s) => diamondSample(s, s.rect.h / 2),
};
