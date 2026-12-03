import type { Scene, SceneGroup } from "../layout/scene.ts";
import { dashAttr, num, rectAttrs } from "../shapes/draw.ts";
import { FONT_FAMILY } from "../text/faces.ts";
import { TEXT_WEIGHT } from "../text/types.ts";
import { type OwnTypes, type Paint, typeValue } from "../theme/paint.ts";
import { texts } from "./draw.ts";

/** A channel of a `#rrggbb` colour is two hex digits. */
const HEX_PAIR = 2;

/** The base of the digits a colour is written in. */
const HEX_RADIX = 16;

/** A colour a share of the way from one #rrggbb colour to another. */
function mix(from: string, to: string, share: number): string {
  const channel = (c: string, k: number) => {
    const at = 1 + HEX_PAIR * k;
    return Number.parseInt(c.slice(at, at + HEX_PAIR), HEX_RADIX);
  };
  const hex = [0, 1, 2].map((k) => {
    const v = Math.round(channel(from, k) + (channel(to, k) - channel(from, k)) * share);
    return v.toString(HEX_RADIX).padStart(HEX_PAIR, "0");
  });
  return `#${hex.join("")}`;
}

/** The steps of shade a group's fill takes from the group fill to the border colour, as nesting goes deeper and deeper. */
const SHADE_STEPS = 3;

/**
 * A box inside a box is told apart by its fill (specs/decisions, "Every layered diagram type"): the group fill and the
 * background take turns by depth, or each level is a third of the way nearer the
 * border colour.
 */
export function groupFill(g: SceneGroup, P: Paint): string {
  const depth = g.depth ?? 1;
  if (P.nesting === "shade") return mix(P.group.fill, P.group.stroke, (depth - 1) / SHADE_STEPS);
  return depth % 2 === 0 ? P.background : P.group.fill;
}

/** A group's frame: its box in its fill and border, dashed when its type is. */
function groupFrame(g: SceneGroup, types: OwnTypes, P: Paint): string {
  const p = P.group;
  // A frame is dashed by its type, as an edge's line is (specs/decisions, "A type sets a shape and a
  // dash, and one object cannot change them").
  const dash = dashAttr(g.type === undefined ? undefined : typeValue(P, types, g.type, "dash"));
  return `<rect ${rectAttrs(g.rect)} rx="${num(p.radius)}" fill="${g.look?.fill ?? groupFill(g, P)}" stroke="${g.look?.border ?? p.stroke}" stroke-width="${num(g.look?.borderWidth ?? p.strokeWidth)}"${dash}/>`;
}

/** The texts of a group's title and its quieter second part. */
function groupTexts(g: SceneGroup, P: Paint): string[] {
  const out: string[] = [];
  // A group's ink, where it has one, is every text of its title (specs/decisions, "Every attribute of a style may be
  // set on the object itself"); the quieter parts stay quieter by their face.
  const ink = g.look?.color;
  for (const r of g.label.runs) {
    const light = FONT_FAMILY[r.face].weight < TEXT_WEIGHT.semibold;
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

/** The groups' frames, outer first. */
export function drawGroups(scene: Scene, P: Paint): string[] {
  return (scene.groups ?? []).map((g) => groupFrame(g, scene.types, P));
}

/** The groups' titles, over every frame, outer first. */
export function drawGroupTitles(scene: Scene, P: Paint): string[] {
  return (scene.groups ?? []).flatMap((g) => groupTexts(g, P));
}
