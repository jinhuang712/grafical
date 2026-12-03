import type { Scene, SceneBand } from "../layout/scene.ts";
import { num, rectAttrs } from "../shapes/draw.ts";
import { defaultNodePaint, type Paint } from "../theme/paint.ts";
import { texts } from "./draw.ts";

/** What a band's box is drawn in. */
interface BandBox {
  fill: string;
  stroke: string;
  width: number;
  radius: number;
}

/** The paint of a layer in the box look, which is a node's of the default type: undefined for any other band. */
function boxPaint(b: SceneBand, P: Paint) {
  return b.box === true ? defaultNodePaint(P) : undefined;
}

/** The fill, border and corner a band has before any style: the box look's, which is a node's of the default type, or the band paint. */
function bandPaint(b: SceneBand, P: Paint): BandBox {
  const box = boxPaint(b, P);
  if (box)
    return { fill: box.fill, stroke: box.stroke, width: P.node.strokeWidth, radius: P.node.radius };
  const bp = P.band;
  return { fill: bp.fill, stroke: bp.stroke, width: bp.strokeWidth, radius: bp.radius };
}

/** The fill, border and corner of a band's box: what its styles and the band set, over its paint. */
function bandBox(b: SceneBand, P: Paint): BandBox {
  const base = bandPaint(b, P);
  return {
    fill: b.look?.fill ?? base.fill,
    stroke: b.look?.border ?? base.stroke,
    width: b.look?.borderWidth ?? base.width,
    radius: base.radius,
  };
}

/** The colour of a band's label: its own, or a node's label colour in the box look, or the muted group colour. */
function bandInk(b: SceneBand, P: Paint): string {
  return b.look?.color ?? (boxPaint(b, P) ? P.text.nodeLabel : P.text.groupLabelMuted);
}

/** A band's or bar's box. */
function bandFrame(b: SceneBand, P: Paint): string {
  const { fill, stroke, width, radius } = bandBox(b, P);
  return `<rect${b.bar === true ? ' class="bar"' : ""} ${rectAttrs(b.rect)} rx="${num(radius)}" fill="${fill}" stroke="${stroke}" stroke-width="${num(width)}"/>`;
}

/** A band's or bar's label, if it has one. */
const bandLabel = (b: SceneBand, P: Paint): string[] =>
  b.label === undefined ? [] : texts(b.label, bandInk(b, P));

/**
 * A layer in the box look takes the paint of a node of the default type and a node's label colour (specs/decisions, "A layer with no node as one bar").
 * A band with nodes lies behind the groups. What the layer's styles set and what it holds itself lies over either paint
 * (specs/decisions, "An attribute means the same on every object it fits").
 */
export function drawBands(scene: Scene, P: Paint): string[] {
  return (scene.bands ?? []).filter((b) => b.bar !== true).map((b) => bandFrame(b, P));
}

/** The bands' labels, over every frame. */
export function drawBandLabels(scene: Scene, P: Paint): string[] {
  return (scene.bands ?? []).flatMap((b) => (b.bar === true ? [] : bandLabel(b, P)));
}

/**
 * A bar runs over the groups, with its name, so that it is whole across the picture and a group's frame shows above
 * and below it (specs/decisions, "A layer with no node as one bar").
 */
export function drawBars(scene: Scene, P: Paint): string[] {
  return (scene.bands ?? [])
    .filter((b) => b.bar === true)
    .flatMap((b) => [bandFrame(b, P), ...bandLabel(b, P)]);
}
