// A pill: an actor or a terminal, its ends half as round as it is high.

import { BOX } from "../geometry.ts";
import { lineRoom, meetAtEnd, textInside, textTop } from "./common.ts";
import { rectOutline } from "./draw.ts";
import type { ShapeDef } from "./types.ts";

export const pill: ShapeDef = {
  name: "pill",
  dot: false,
  leftSlot: true,
  narrowsWithText: false,
  ownHeight: false,
  roomBeside: 0,
  box: (step) => BOX[step],
  lineRoom,
  textInside,
  textTop,
  meet: meetAtEnd,
  draw: (n) => rectOutline(n.rect, n.rect.h / 2, n.fill, n.stroke, n.sw, n.dash),
  sample: (s) => rectOutline(s.rect, s.rect.h / 2, s.fill, s.stroke, s.sw, s.dash),
};
