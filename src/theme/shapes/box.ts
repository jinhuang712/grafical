// A box: a node, a queue or an external system. The corners take the theme's node radius.

import { BOX, FRAME } from "../geometry.ts";
import { lineRoom, meetAtEnd, textInside, textTop } from "./common.ts";
import { rectOutline } from "./draw.ts";
import type { ShapeDef } from "./types.ts";

export const box: ShapeDef = {
  name: "box",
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
  draw: (n) => rectOutline(n.rect, n.radius, n.fill, n.stroke, n.sw, n.dash),
  sample: (s) => rectOutline(s.rect, FRAME.legendRadius, s.fill, s.stroke, s.sw, s.dash),
};
