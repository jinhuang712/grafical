import type { Rect } from "../core/geometry.ts";
import type { SceneEdge } from "../layout/scene.ts";
import type { Paint } from "../style/paint.ts";
import { num, rectAttrs } from "../style/shapes/draw.ts";
import type { Behind } from "./behind.ts";
import { texts } from "./draw.ts";

/** An edge's label: a patch of what lies behind it, then its words (specs/decisions, "An object names the styles it uses"). */
export function drawEdgeLabel(e: SceneEdge, P: Paint, behindAt: Behind): string[] {
  if (!e.label) return [];
  const lb = P.edge.labelBackground;
  const b = e.label.bbox;
  const bg: Rect = {
    x: b.x - lb.padX,
    y: b.y - lb.padY,
    w: b.w + 2 * lb.padX,
    h: b.h + 2 * lb.padY,
  };
  const behind = behindAt(b.x + b.w / 2, b.y + b.h / 2);
  const line = e.labelLook;
  const border =
    line?.border === undefined
      ? ""
      : ` stroke="${line.border}" stroke-width="${num(line.borderWidth ?? P.edge.strokeWidth)}"`;
  return [
    `<rect ${rectAttrs(bg)} rx="${num(lb.radius)}" fill="${e.labelLook?.fill ?? behind}"${border}/>`,
    ...texts(e.label, e.labelLook?.color ?? P.text.edgeLabel),
  ];
}
