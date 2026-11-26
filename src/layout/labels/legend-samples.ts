// What each entry of the legend shows as its sample (specs/labels.md, "The legend"): a short edge, a swatch, a shape,
// a frame or a mark, each drawn as what it explains. Pure.

import type { Diagram } from "../../objects/diagram.ts";
import type { EdgeKind } from "../../objects/edge.ts";
import type { Mark } from "../../objects/mark.ts";
import type { NodeKind } from "../../objects/node.ts";
import type { Look } from "../../objects/style.ts";
import { drawnKind } from "../../objects/type.ts";
import {
  defaultNodePaint,
  hasHead,
  type NodeType,
  type Paint,
  shapeDrawer,
} from "../../style/paint.ts";
import { markedLook } from "../base/space.ts";
import type { LegendSample } from "../scene.ts";

/** What a sample is drawn from: the diagram with its weights followed, the paint, and the look each type sets itself. */
export interface Sampling {
  d: Diagram;
  P: Paint;
  /** The look a type sets itself. */
  own: (id: string) => Look | undefined;
}

/** The kind that draws a type, by the theme's shapes. */
const drawnOf = (f: Sampling, id: string): string => drawnKind(f.d, id, shapeDrawer(f.P));

/** A type of edge's sample: a short edge with its arrowhead in the type's dash and color. */
export function edgeTypeSample(f: Sampling, id: string): LegendSample {
  const kind = drawnOf(f, id) as EdgeKind;
  const paint = f.P.edge.kinds[kind];
  return {
    kind: "edge",
    stroke: f.own(id)?.color ?? paint.stroke,
    width: f.P.edge.strokeWidth,
    ...(paint.dash === undefined ? {} : { dash: paint.dash }),
    head: hasHead(kind),
  };
}

/** A width's sample: a short edge of that width. */
export function widthSample(f: Sampling, width: number): LegendSample {
  return { kind: "edge", stroke: f.P.edge.kinds.call.stroke, width, head: true };
}

/** A style's sample where a node, a group, a lane or a region marks it: a swatch in its fill and border. */
export function swatchSample(f: Sampling, id: string): LegendSample {
  const look = markedLook(f.d, [id]);
  const node = defaultNodePaint(f.P);
  return {
    kind: "swatch",
    fill: look.fill ?? node.fill,
    stroke: look.border ?? node.stroke,
    strokeWidth: look.borderWidth ?? f.P.node.strokeWidth,
  };
}

/** A style's sample where only edges mark it: a short edge in its color. */
export function edgeStyleSample(f: Sampling, id: string): LegendSample {
  const look = markedLook(f.d, [id]);
  return {
    kind: "edge",
    stroke: look.color ?? f.P.edge.kinds.call.stroke,
    width: f.P.edge.strokeWidth,
    head: true,
  };
}

/** A type of node's sample: the type's shape in its own fill and border. */
export function nodeTypeSample(f: Sampling, id: string): LegendSample {
  const kind = drawnOf(f, id) as NodeKind;
  const paint = f.P.node.kinds[kind] as NodeType;
  const look = f.own(id);
  return {
    kind: "shape",
    shape: paint.shape,
    fill: look?.fill ?? paint.fill,
    stroke: look?.border ?? paint.stroke,
    strokeWidth: look?.borderWidth ?? f.P.node.strokeWidth,
    ...(paint.dash === undefined ? {} : { dash: paint.dash }),
  };
}

/** A type of group's sample: a small frame in the group's look with the type's dash. */
export function groupTypeSample(f: Sampling, id: string): LegendSample {
  const { P } = f;
  const look = f.own(id);
  const dash = drawnOf(f, id) === "boundary" ? P.boundary.dash : undefined;
  return {
    kind: "frame",
    fill: look?.fill ?? P.group.fill,
    stroke: look?.border ?? P.group.stroke,
    strokeWidth: look?.borderWidth ?? P.group.strokeWidth,
    ...(dash === undefined ? {} : { dash }),
  };
}

/** A mark's sample: the mark at the small size, as the legend draws it (specs/decisions, "The legend says only what the agent named"). */
export function markSample(mk: Mark): LegendSample {
  return {
    kind: "mark",
    mark: typeof mk === "string" ? { text: mk, size: "s" } : { ...mk, size: "s" },
  };
}
