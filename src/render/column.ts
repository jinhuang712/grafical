import type { Scene } from "../layout/scene/scene.ts";
import type { Paint } from "../theme/paint.ts";
import { texts } from "./draw.ts";

/** A column's heading is text alone, in a lane's label colour (DECISIONS.md, "Columns beside layers"). */
export function drawHeadings(scene: Scene, P: Paint): string[] {
  return (scene.headings ?? []).flatMap((h) => texts(h.label, P.text.laneLabel));
}
