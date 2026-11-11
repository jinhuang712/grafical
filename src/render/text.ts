import type { Scene } from "../scene.ts";
import { TEXT } from "../theme/geometry.ts";
import type { Paint } from "../theme/paint.ts";
import { num, rectAttrs } from "../theme/shapes/draw.ts";
import { texts } from "./draw.ts";

/**
 * Texts (specs/decisions, "A text is the picture's own words, and a note is words about one object"): words alone, or in a box when a fill or a border of
 * their own draws one.
 */
export function drawTexts(scene: Scene, P: Paint): string[] {
  const out: string[] = [];
  for (const x of scene.texts ?? []) {
    if (x.boxed === true) {
      const l = x.look;
      const stroke =
        (l?.border !== undefined || (l?.borderWidth ?? 0) > 0) && l?.borderWidth !== 0
          ? ` stroke="${l?.border ?? P.band.stroke}" stroke-width="${num(l?.borderWidth ?? 1)}"`
          : "";
      out.push(
        `<rect ${rectAttrs(x.rect)} rx="${num(TEXT.radius)}" fill="${l?.fill ?? "none"}"${stroke}/>`,
      );
    }
    out.push(...texts(x.text, x.look?.color ?? P.text.text));
  }
  return out;
}
