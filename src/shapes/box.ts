// A box: a rectangle whose corners take the radius its type states, or the theme's node radius.
// A pill is a box with other corners, so this file also holds what the two share.

import { corner, lineRoom, meetAtEnd, textInside, textTop } from "./common.ts";
import { rectOutline } from "./draw.ts";
import { BOX } from "./sizes.ts";
import type { DrawnNode, SampleOf, ShapeDef } from "./types.ts";

/**
 * A shape that is a rectangle with rounded corners, which a box and a pill are. They share their size,
 * their room for text and where an edge meets them, and differ only in the radius of their corners. A sample in the
 * legend takes the legend's radius unless the shape says otherwise.
 */
export function roundedBox(
  name: ShapeDef["name"],
  radii: { node: (n: DrawnNode) => number; sample?: (s: SampleOf) => number },
): ShapeDef {
  const sampleRadius = radii.sample ?? ((s: SampleOf) => s.radius);
  return {
    name,
    dot: false,
    dashes: true,
    leftSlot: true,
    narrowsWithText: false,
    ownHeight: false,
    roomBeside: 0,
    box: (step) => BOX[step],
    lineRoom,
    textInside,
    textTop,
    corner,
    meet: meetAtEnd,
    draw: (n) => rectOutline(n.rect, radii.node(n), n),
    sample: (s) => rectOutline(s.rect, sampleRadius(s), s),
  };
}

export const box = roundedBox("box", { node: (n) => n.radius });
