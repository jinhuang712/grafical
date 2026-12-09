// Which look wins (DECISIONS.md, "Every attribute of a style may be set on the object itself"): the theme gives an
// object its final look from what it holds itself, the styles it marks, what it follows and its type. Pure. It says too
// which weight an edge follows.

import { typeOf } from "../objects/classes/type.ts";
import type { Diagram } from "../objects/diagram.ts";
import type { Look } from "../objects/file/style-attributes.ts";
import { type Mark, markStyle } from "../objects/nodes/mark.ts";
import { drawnColor, type Paint } from "./paint.ts";
import { stylesOf, themeOf } from "./themes.ts";

/** What the styles an object marks set, a style defined later over an earlier one. */
export function markedLook(d: Diagram, names: readonly string[] | undefined): Look {
  const look: Look = {};
  if (names === undefined || names.length === 0) return look;
  for (const st of stylesOf(d)) {
    if (!names.includes(st.id)) continue;
    const { id: _id, ...values } = st;
    Object.assign(look, values);
  }
  return look;
}

/** What an object's look is made from: what it holds itself, the styles it marks, what it follows and its type. */
export interface Looking extends Pick<Look, "fill" | "border" | "borderWidth" | "color"> {
  id: string;
  like?: string;
  style?: string[];
  type?: string;
}

/** The paint an object holds, only what it sets, with each hue in the shade it is drawn in. */
function paintOf(P: Paint, from: Pick<Look, "fill" | "border" | "borderWidth" | "color">): Look {
  const { fill, border, borderWidth, color } = from;
  return {
    ...(fill === undefined ? {} : { fill: drawnColor(P, "fill", fill) }),
    ...(border === undefined ? {} : { border: drawnColor(P, "border", border) }),
    ...(borderWidth === undefined ? {} : { borderWidth }),
    ...(color === undefined ? {} : { color: drawnColor(P, "color", color) }),
  };
}

/** A mark as it is drawn: its plate, its outline and its text with each hue in the shade it is drawn in. */
export function drawnMark(P: Paint, mark: Mark): Mark {
  if (typeof mark === "string" || "file" in mark) return mark;
  const { bg, border, fg } = markStyle(mark);
  return {
    ...mark,
    ...(bg === undefined ? {} : { bg: drawnColor(P, "fill", bg) }),
    ...(border === undefined ? {} : { border: drawnColor(P, "border", border) }),
    ...(fg === undefined ? {} : { fg: drawnColor(P, "color", fg) }),
  };
}

/** The paint of a type, over the paint of the types it is based on. */
function typeLook(d: Diagram, type: string | undefined): Look {
  const look: Look = {};
  const chain: string[] = [];
  for (let at = type; at !== undefined; at = typeOf(d.types, at)?.base) chain.unshift(at);
  for (const id of chain) {
    Object.assign(look, paintOf(themeOf(d).paint, typeOf(d.types, id) ?? {}));
  }
  return look;
}

/**
 * What an object's look is: its type's, under what it follows, under the styles it marks, of which the one defined
 * later wins, under what it holds itself (DECISIONS.md, "An object names the styles it uses", "Styles set spacing
 * as CSS does, and a later style wins", "Every attribute of a style may be set on the object itself").
 */
export function lookOf(
  d: Diagram,
  o: Looking | undefined,
  among: readonly Looking[] = [],
): Look | undefined {
  const look = typeLook(d, o?.type);
  // A followed look sits over the type and under the object's own styles (DECISIONS.md, "`like` follows an object's look and nothing else").
  const followed = among.find((x) => x.id === o?.like);
  if (followed !== undefined) Object.assign(look, lookOf(d, followed, among));
  // Spacing is placement's: only the paint of a style is a look.
  for (const from of [markedLook(d, o?.style), o ?? {}]) {
    Object.assign(look, paintOf(themeOf(d).paint, from));
  }
  return Object.keys(look).length > 0 ? look : undefined;
}

/** An object's look as a part to spread into what is drawn of it: none where it has no look. */
export function lookPart(
  d: Diagram,
  o: Looking | undefined,
  among: readonly Looking[] = [],
): { look?: Look } {
  const look = lookOf(d, o, among);
  return look === undefined ? {} : { look };
}

/** Each edge with the weight it follows, where it states none of its own. */
export function withFollowedWeights(d: Diagram): Diagram {
  if (!d.edges.some((e) => e.like !== undefined && e.weight === undefined)) return d;
  const byId = new Map(d.edges.map((e) => [e.id, e]));
  const weightOf = (start: (typeof d.edges)[number]) => {
    const seen = new Set<string>();
    let at: (typeof d.edges)[number] | undefined = start;
    while (at !== undefined && !seen.has(at.id)) {
      if (at.weight !== undefined) return at.weight;
      seen.add(at.id);
      at = at.like === undefined ? undefined : byId.get(at.like);
    }
    return undefined;
  };
  return {
    ...d,
    edges: d.edges.map((e) => {
      const weight = weightOf(e);
      return weight === undefined ? e : { ...e, weight };
    }),
  };
}
