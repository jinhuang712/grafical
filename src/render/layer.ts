import type { Scene, SceneBand } from "../scene.ts";
import type { Paint } from "../theme/paint.ts";
import { num, rectAttrs } from "../theme/shapes/draw.ts";
import { texts } from "./draw.ts";

/**
 * A layer in the box look takes a service node's paint and a node's label colour (specs/decisions, "A layer with no node as one bar").
 * A band with nodes lies behind the groups. A bar runs over them, with its name, so that it is whole across the picture
 * and a group's frame shows above and below it (specs/decisions, "A layer with no node as one bar"). What the layer's
 * styles set and what it holds itself lies over either paint (specs/decisions, "An attribute means the same on every
 * object it fits").
 */
export function drawBands(scene: Scene, P: Paint, bars: boolean): string[] {
  const bp = P.band;
  const bandShapes = (b: SceneBand): string[] => {
    const box = b.box === true ? P.node.kinds.service : undefined;
    const fill = b.look?.fill ?? box?.fill ?? bp.fill;
    const stroke = b.look?.border ?? box?.stroke ?? bp.stroke;
    const width = b.look?.borderWidth ?? (box ? P.node.strokeWidth : bp.strokeWidth);
    return [
      `<rect${b.bar === true ? ' class="bar"' : ""} ${rectAttrs(b.rect)} rx="${num(box ? P.node.radius : bp.radius)}" fill="${fill}" stroke="${stroke}" stroke-width="${num(width)}"/>`,
      ...(b.label === undefined
        ? []
        : texts(b.label, b.look?.color ?? (box ? P.text.nodeLabel : P.text.groupLabelMuted))),
    ];
  };
  return (scene.bands ?? []).filter((b) => (b.bar === true) === bars).flatMap(bandShapes);
}
