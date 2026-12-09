import { NOTE } from "../layout/base/sizes.ts";
import type { Scene, SceneBadge } from "../layout/scene/scene.ts";
import { num, rectAttrs } from "../shapes/draw.ts";
import type { Paint } from "../theme/paint.ts";
import { texts } from "./draw.ts";

/**
 * Notes (DECISIONS.md, "Notes as callouts or footnotes"): a card and its dotted line, or a footnote's numbers; over the nodes,
 * so that a number on a node's corner shows.
 */
export function drawNotes(scene: Scene, P: Paint): string[] {
  const out: string[] = [];
  const muted = P.text.groupLabelMuted;
  const circle = (b: SceneBadge) => [
    `<circle cx="${num(b.x)}" cy="${num(b.y)}" r="${num(b.r)}" fill="${muted}"/>`,
    ...texts(b.label, P.background),
  ];
  for (const x of scene.notes ?? []) {
    if (x.link !== undefined) {
      const { a, b } = x.link;
      out.push(
        `<line x1="${num(a.x)}" y1="${num(a.y)}" x2="${num(b.x)}" y2="${num(b.y)}" stroke="${muted}" stroke-width="1" stroke-dasharray="2 3"/>`,
      );
    }
    if (x.card !== undefined) {
      out.push(
        `<rect ${rectAttrs(x.card)} rx="${NOTE.corner}" fill="${P.background}" stroke="${P.band.stroke}" stroke-width="1"/>`,
      );
    }
    if (x.mark !== undefined) out.push(...circle(x.mark));
    if (x.key !== undefined) out.push(...circle(x.key));
    out.push(...texts(x.text, P.text.note));
  }
  return out;
}
