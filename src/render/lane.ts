import type { Scene, SceneLane } from "../layout/scene.ts";
import type { Paint } from "../style/paint.ts";
import { num, rectAttrs } from "../style/shapes/draw.ts";
import { texts } from "./draw.ts";

/** One lane: its box, its header and its label. Its border is one for the box and the header. */
function laneShapes(x: SceneLane, P: Paint): string[] {
  const lp = P.lane;
  const lane = `stroke="${x.look?.border ?? lp.stroke}" stroke-width="${num(x.look?.borderWidth ?? lp.strokeWidth)}"`;
  return [
    `<rect ${rectAttrs(x.rect)} rx="${num(lp.radius)}" fill="${x.look?.fill ?? lp.fill}" ${lane}/>`,
    `<rect ${rectAttrs(x.head)} rx="${num(lp.radius)}" fill="${lp.headFill}" ${lane}/>`,
    ...texts(x.label, x.look?.color ?? P.text.laneLabel),
  ];
}

/** The lanes, which lie behind everything else (specs/decisions, "Lanes run one way"); lanes side by side share a border. */
export function drawLanes(scene: Scene, P: Paint): string[] {
  return (scene.lanes ?? []).flatMap((x) => laneShapes(x, P));
}
