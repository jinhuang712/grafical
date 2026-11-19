// A box: a node, a queue or an external system. The corners take the theme's node radius.
// A round box and a pill are boxes with other corners, so this file also holds what the three share.

import { BOX, FRAME } from "../geometry.ts";
import { lineRoom, meetAtEnd, textInside, textTop } from "./common.ts";
import { rectOutline } from "./draw.ts";
import type { DrawnNode, SampleOf, ShapeDef } from "./types.ts";

/**
 * A shape that is a rectangle with rounded corners, which a box, a round box and a pill are. They share their size,
 * their room for text and where an edge meets them, and differ only in the radius of their corners. A sample in the
 * legend takes a small radius of its own unless the shape says otherwise.
 */
export function roundedBox(
  name: ShapeDef["name"],
  radii: { node: (n: DrawnNode) => number; sample?: (s: SampleOf) => number },
): ShapeDef {
  const sampleRadius = radii.sample ?? (() => FRAME.legendRadius);
  return {
    name,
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
    draw: (n) => rectOutline(n.rect, radii.node(n), n),
    sample: (s) => rectOutline(s.rect, sampleRadius(s), s),
  };
}

export const box = roundedBox("box", { node: (n) => n.radius });
