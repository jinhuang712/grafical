import type { Scene } from "../scene.ts";
import type { Paint } from "../theme/paint.ts";
import { num, rectAttrs } from "../theme/shapes/draw.ts";
import { texts } from "./draw.ts";

/** The lanes, which lie behind everything else (specs/decisions, "Lanes run one way"); lanes side by side share a border. */
export function drawLanes(scene: Scene, P: Paint): string[] {
  const out: string[] = [];
  const lp = P.lane;
  for (const x of scene.lanes ?? []) {
    const lane = `stroke="${x.look?.border ?? lp.stroke}" stroke-width="${num(x.look?.borderWidth ?? lp.strokeWidth)}"`;
    out.push(
      `<rect ${rectAttrs(x.rect)} rx="${num(lp.radius)}" fill="${x.look?.fill ?? lp.fill}" ${lane}/>`,
      `<rect ${rectAttrs(x.head)} rx="${num(lp.radius)}" fill="${lp.headFill}" ${lane}/>`,
      ...texts(x.label, x.look?.color ?? P.text.laneLabel),
    );
  }
  return out;
}
