import type { Scene, SceneGroup } from "../scene.ts";
import { FONT_FAMILY } from "../text/faces.ts";
import type { Paint } from "../theme/paint.ts";
import { dashAttr, num, rectAttrs } from "../theme/shapes/draw.ts";
import { texts } from "./draw.ts";

/** A colour a share of the way from one #rrggbb colour to another. */
function mix(from: string, to: string, share: number): string {
  const channel = (c: string, k: number) => Number.parseInt(c.slice(1 + 2 * k, 3 + 2 * k), 16);
  const hex = [0, 1, 2].map((k) => {
    const v = Math.round(channel(from, k) + (channel(to, k) - channel(from, k)) * share);
    return v.toString(16).padStart(2, "0");
  });
  return `#${hex.join("")}`;
}

/**
 * A node inside a node is told apart by its fill (specs/decisions, "Every layered diagram type"): the group fill and the
 * background take turns by depth, or each level is a third of the way nearer the
 * border colour.
 */
export function groupFill(g: SceneGroup, P: Paint): string {
  const depth = g.depth ?? 1;
  if (P.nesting === "shade") return mix(P.group.fill, P.group.stroke, (depth - 1) / 3);
  return depth % 2 === 0 ? P.background : P.group.fill;
}

function groupShapes(g: SceneGroup, P: Paint): string[] {
  const p = P.group;
  // A boundary's frame is dashed by its type, as an edge's line is (specs/decisions, "A type sets a shape and a
  // dash, and one object cannot change them").
  const dash = dashAttr(g.kind === "boundary" ? P.boundary.dash : undefined);
  const out = [
    `<rect ${rectAttrs(g.rect)} rx="${num(p.radius)}" fill="${g.look?.fill ?? groupFill(g, P)}" stroke="${g.look?.border ?? p.stroke}" stroke-width="${num(g.look?.borderWidth ?? p.strokeWidth)}"${dash}/>`,
  ];
  // A group's ink, where it has one, is every text of its title (specs/decisions, "Every attribute of a style may be
  // set on the object itself"); the quieter parts stay quieter by their face.
  const ink = g.look?.color;
  for (const r of g.label.runs) {
    const light = FONT_FAMILY[r.face].weight < 600;
    out.push(
      ...texts(
        { ...g.label, runs: [r] },
        ink ?? (light ? P.text.groupLabelMuted : P.text.groupLabel),
      ),
    );
  }
  if (g.sublabel) out.push(...texts(g.sublabel, ink ?? P.text.groupLabelMuted));
  return out;
}

/** The groups, outer first. */
export function drawGroups(scene: Scene, P: Paint): string[] {
  return (scene.groups ?? []).flatMap((g) => groupShapes(g, P));
}
