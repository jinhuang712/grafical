import type { Scene, SceneLane } from "../layout/scene/scene.ts";
import { num, rectAttrs } from "../shapes/draw.ts";
import type { Paint } from "../theme/paint.ts";
import { texts } from "./draw.ts";

/** One lane's frame: its box and its header. Its border is one for the box and the header. */
function laneFrame(x: SceneLane, P: Paint): string[] {
  const lp = P.lane;
  const lane = `stroke="${x.look?.border ?? lp.stroke}" stroke-width="${num(x.look?.borderWidth ?? lp.strokeWidth)}"`;
  return [
    `<rect ${rectAttrs(x.rect)} rx="${num(lp.radius)}" fill="${x.look?.fill ?? lp.fill}" ${lane}/>`,
    `<rect ${rectAttrs(x.head)} rx="${num(lp.radius)}" fill="${lp.headFill}" ${lane}/>`,
  ];
}

/** The lanes' frames, which lie behind everything else (DECISIONS.md, "Lanes run one way"); lanes side by side share a border. */
export function drawLanes(scene: Scene, P: Paint): string[] {
  return (scene.lanes ?? []).flatMap((x) => laneFrame(x, P));
}

/** The lanes' labels, over every frame. */
export function drawLaneLabels(scene: Scene, P: Paint): string[] {
  return (scene.lanes ?? []).flatMap((x) => texts(x.label, x.look?.color ?? P.text.laneLabel));
}
