import type { NodeKind } from "../model/objects/node.ts";
import type { Rect, Scene, SceneLegendItem } from "../scene.ts";
import { FRAME } from "../theme/geometry.ts";
import { type Paint, strokeLook } from "../theme/paint.ts";
import { dashAttr, num, rectAttrs } from "../theme/shapes/draw.ts";
import { shapeOf } from "../theme/shapes/index.ts";
import { texts } from "./draw.ts";
import { arrowHead } from "./edge.ts";
import { markShape } from "./mark.ts";

/**
 * The outline of a node's shape in the small room of a legend sample (specs/decisions, "A legend is a grid beside
 * the title unless the agent states otherwise"): the shape the kind draws on a node, as a box, a rounder box, a pill, a cylinder,
 * a diamond, a small diamond, a dot or a ring.
 */
function shapeSample(
  kind: NodeKind,
  r: Rect,
  fill: string,
  stroke: string,
  sw: number,
  dash: string | undefined,
): string[] {
  return shapeOf(kind).sample({ rect: r, fill, stroke, sw, dash });
}

function legendSample(item: SceneLegendItem, P: Paint): string[] {
  const { sample, rect } = item;
  if (sample.kind === "mark") return markShape({ mark: sample.mark, rect });
  if (sample.kind === "shape") {
    return shapeSample(
      sample.shape,
      rect,
      sample.fill,
      sample.stroke,
      sample.strokeWidth,
      sample.dash,
    );
  }
  if (sample.kind === "edge") {
    const y = rect.y + rect.h / 2;
    const x1 = rect.x;
    const x2 = rect.x + rect.w;
    const look = strokeLook(sample.width, P);
    const head = sample.head
      ? arrowHead({ x: x2, y }, { x: x1, y }, sample.stroke, look.arrow)
      : undefined;
    const end = head ? head.base.x : x2;
    const out = [
      `<path d="M${num(x1)} ${num(y)}L${num(end)} ${num(y)}" fill="none" stroke="${sample.stroke}" stroke-width="${num(look.strokeWidth)}"${dashAttr(sample.dash)}/>`,
    ];
    if (head) out.push(head.d);
    return out;
  }
  const dash = sample.kind === "frame" ? dashAttr(sample.dash) : "";
  return [
    `<rect ${rectAttrs(rect)} rx="${num(FRAME.legendRadius)}" fill="${sample.fill}" stroke="${sample.stroke}" stroke-width="${num(sample.strokeWidth)}"${dash}/>`,
  ];
}

export function legendShapes(scene: Scene, P: Paint): string[] {
  const out: string[] = [];
  const f = scene.legendFrame;
  if (f !== undefined) {
    out.push(
      `<rect ${rectAttrs(f)} rx="${num(FRAME.legendFrameRadius)}" fill="${P.legend.fill}" stroke="${P.legend.stroke}" stroke-width="1"/>`,
    );
  }
  for (const item of scene.legend ?? []) {
    out.push(...legendSample(item, P), ...texts(item.label, P.text.legend));
  }
  return out;
}
