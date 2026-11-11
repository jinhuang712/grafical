import type { Scene } from "../scene.ts";
import type { Paint } from "../theme/paint.ts";
import { texts } from "./draw.ts";

/** A column's heading is text alone, in a lane's label colour (specs/decisions, "A column may carry a heading"). */
export function drawHeadings(scene: Scene, P: Paint): string[] {
  return (scene.headings ?? []).flatMap((h) => texts(h.label, P.text.laneLabel));
}
