import type { Scene, SceneBand } from "../scene.ts";
import type { Paint } from "../theme/paint.ts";
import { num, rectAttrs } from "../theme/shapes/draw.ts";
import { texts } from "./draw.ts";

/**
 * A layer in a node's look takes a service node's paint and a node's label colour (specs/decisions, "A layer with no node as one bar").
 * A band with nodes lies behind the groups. A bar runs over them, with its name, so that it is whole across the picture
 * and a group's frame shows above and below it (specs/decisions, "A layer with no node as one bar").
 */
export function drawBands(scene: Scene, P: Paint, bars: boolean): string[] {
  const bp = P.band;
  const bandShapes = (b: SceneBand): string[] => {
    const box = b.box === true ? P.node.kinds.service : undefined;
    return [
      `<rect${b.bar === true ? ' class="bar"' : ""} ${rectAttrs(b.rect)} rx="${num(box ? P.node.radius : bp.radius)}" fill="${box?.fill ?? bp.fill}" stroke="${box?.stroke ?? bp.stroke}" stroke-width="${num(box ? P.node.strokeWidth : bp.strokeWidth)}"/>`,
      ...(b.label === undefined
        ? []
        : texts(b.label, box ? P.text.nodeLabel : P.text.groupLabelMuted)),
    ];
  };
  return (scene.bands ?? []).filter((b) => (b.bar === true) === bars).flatMap(bandShapes);
}
