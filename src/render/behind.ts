// What lies behind a point, for a label's patch and a badge's fill.

import type { Rect } from "../core/geometry.ts";
import type { Scene, SceneBand } from "../layout/scene/scene.ts";
import { defaultNodePaint, type Paint } from "../theme/paint.ts";
import { groupFill } from "./group.ts";

/** The fill of what lies behind a point: the innermost group, band or lane it sits in, or the page. */
export type Behind = (cx: number, cy: number) => string;

/** Whether a point lies inside a rectangle, its edges included. */
function holds(r: Rect, cx: number, cy: number): boolean {
  return cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h;
}

/** The fill of a band: a box band reads as a node of the default type, any other band as the band fill. */
function bandFill(band: SceneBand, P: Paint): string {
  return band.box === true ? defaultNodePaint(P).fill : P.band.fill;
}

/** The band a point lies on, a bar first, since a bar is drawn over the groups and so lies behind a point on it. */
function bandAt(
  bands: SceneBand[],
  cx: number,
  cy: number,
): { band: SceneBand | undefined; bar: boolean } {
  const onBand = (b: SceneBand) => holds(b.rect, cx, cy);
  const onBar = bands.find((b) => b.bar === true && onBand(b));
  return { band: onBar ?? bands.find(onBand), bar: onBar !== undefined };
}

/**
 * The innermost node a point sits in, as nodes come outer first, or the page, each in the fill it is drawn with.
 */
export function behindOf(scene: Scene, P: Paint): Behind {
  const groups = scene.groups ?? [];
  const lanes = scene.lanes ?? [];
  const bands = scene.bands ?? [];
  return (cx, cy) => {
    const inGroup = groups.findLast((g) => holds(g.rect, cx, cy));
    const { band, bar } = bandAt(bands, cx, cy);
    if (inGroup && !bar) return inGroup.look?.fill ?? groupFill(inGroup, P);
    if (band) return bandFill(band, P);
    const inLane = lanes.findLast((x) => holds(x.rect, cx, cy));
    if (inLane) return inLane.look?.fill ?? P.lane.fill;
    return P.edge.labelBackground.fill;
  };
}
