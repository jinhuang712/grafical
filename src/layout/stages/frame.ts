import type { across } from "./across.ts";
import { down } from "./down.ts";
import { foot } from "./foot.ts";
import { head } from "./head.ts";

/**
 * The frame around the drawing and the drawing's layers down the page: the texts at the sides, the title, the
 * subtitle and the legend at the top, then the layers and gutters from top to bottom with the texts around them, then
 * the footnotes, the caption and a title at the bottom.
 */
export function frame(c: ReturnType<typeof across>) {
  return foot(down(head(c)));
}
