// What lies behind a point, for a label's patch and a badge's fill.

import type { Scene, SceneBand } from "../scene.ts";
import type { Paint } from "../theme/paint.ts";
import { groupFill } from "./group.ts";

/** The fill of what lies behind a point: the innermost group, band or lane it sits in, or the page. */
export type Behind = (cx: number, cy: number) => string;

/**
 * The innermost node a point sits in, as nodes come outer first, or the page, each in the fill it is drawn with.
 */
export function behindOf(scene: Scene, P: Paint): Behind {
  const groups = scene.groups ?? [];
  const lanes = scene.lanes ?? [];
  const lb = P.edge.labelBackground;
  return (cx, cy) => {
    const inGroup = groups.findLast(
      (g) =>
        cx >= g.rect.x && cx <= g.rect.x + g.rect.w && cy >= g.rect.y && cy <= g.rect.y + g.rect.h,
    );
    const onBand = (b: SceneBand) =>
      cx >= b.rect.x && cx <= b.rect.x + b.rect.w && cy >= b.rect.y && cy <= b.rect.y + b.rect.h;
    // A bar is drawn over the groups, so it is what lies behind a point on it.
    const onBar = (scene.bands ?? []).find((b) => b.bar === true && onBand(b));
    const inBand = onBar ?? (scene.bands ?? []).find(onBand);
    const inLane = lanes.findLast(
      (x) =>
        cx >= x.rect.x && cx <= x.rect.x + x.rect.w && cy >= x.rect.y && cy <= x.rect.y + x.rect.h,
    );
    return inGroup && onBar === undefined
      ? (inGroup.look?.fill ?? groupFill(inGroup, P))
      : inBand
        ? inBand.box === true
          ? P.node.kinds.service.fill
          : P.band.fill
        : inLane
          ? (inLane.look?.fill ?? P.lane.fill)
          : lb.fill;
  };
}
