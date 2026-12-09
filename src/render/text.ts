import { TEXT } from "../layout/base/sizes.ts";
import type { Scene, SceneText } from "../layout/scene/scene.ts";
import { num, rectAttrs } from "../shapes/draw.ts";
import type { Paint } from "../theme/paint.ts";
import { texts } from "./draw.ts";

/** The border width of a boxed text that names a border colour and no width, in px. */
const DEFAULT_BORDER_WIDTH = 1;

/** The stroke attributes of a boxed text's border, or nothing when it has none: a colour or a width draws one, and a width of 0 takes it away. */
function borderAttrs(look: SceneText["look"], P: Paint): string {
  const { border, borderWidth } = look ?? {};
  if (borderWidth === 0 || (border === undefined && (borderWidth ?? 0) <= 0)) return "";
  return ` stroke="${border ?? P.band.stroke}" stroke-width="${num(borderWidth ?? DEFAULT_BORDER_WIDTH)}"`;
}

/** One text: the box around it when it has one, then its words. */
function textShapes(x: SceneText, P: Paint): string[] {
  const out: string[] = [];
  if (x.boxed === true) {
    out.push(
      `<rect ${rectAttrs(x.rect)} rx="${num(TEXT.radius)}" fill="${x.look?.fill ?? "none"}"${borderAttrs(x.look, P)}/>`,
    );
  }
  out.push(...texts(x.text, x.look?.color ?? P.text.text));
  return out;
}

/**
 * Texts (DECISIONS.md, "A text is the picture's own words, and a note is words about one object"): words alone, or in a box when a fill or a border of
 * their own draws one.
 */
export function drawTexts(scene: Scene, P: Paint): string[] {
  return (scene.texts ?? []).flatMap((x) => textShapes(x, P));
}
