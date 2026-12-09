import type { Scene } from "../layout/scene/scene.ts";
import { num } from "../shapes/draw.ts";
import { edgePaint, type Paint } from "../theme/paint.ts";
import type { Behind } from "./behind.ts";
import { texts } from "./draw.ts";

/**
 * Steps (DECISIONS.md, "Step badges ride the edge"): a ring in the edge's colour, centred on the edge, that hides
 * the edge inside it, and the number in the labels' colour.
 */
export function drawSteps(scene: Scene, P: Paint, behindAt: Behind): string[] {
  const out: string[] = [];
  for (const e of scene.edges) {
    if (e.step === undefined) continue;
    const b = e.step;
    out.push(
      `<circle cx="${num(b.x)}" cy="${num(b.y)}" r="${num(b.r)}" fill="${behindAt(b.x, b.y)}" stroke="${edgePaint(P, scene.types, e.type).stroke}" stroke-width="${num(P.edge.strokeWidth)}"/>`,
      ...texts(b.label, P.text.edgeLabel),
    );
  }
  return out;
}
