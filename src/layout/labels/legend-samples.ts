// What each entry of the legend shows as its sample (specs/labels.md, "The legend"): a short edge, a swatch, a shape,
// a frame or a mark, each drawn as what it explains. Pure.

import type { Diagram } from "../../objects/diagram.ts";
import type { Look } from "../../objects/file/style-attributes.ts";
import type { Mark } from "../../objects/nodes/mark.ts";
import { drawnMark, lookOf } from "../../theme/look.ts";
import {
  defaultEdgePaint,
  defaultNodePaint,
  drawnNode,
  edgePaint,
  hasHead,
  type Paint,
  typeValue,
} from "../../theme/paint.ts";
import type { LegendSample } from "../scene/scene.ts";

/** What a sample is drawn from: the diagram with its weights followed, the paint, and the look each type sets itself. */
export interface Sampling {
  d: Diagram;
  P: Paint;
  /** The look a type sets itself. */
  own: (id: string) => Look | undefined;
}

/** A type of edge's sample: a short edge with its arrowhead in the type's dash and color. */
export function edgeTypeSample(f: Sampling, id: string): LegendSample {
  const paint = edgePaint(f.P, f.d.types, id);
  return {
    kind: "edge",
    stroke: f.own(id)?.color ?? paint.stroke,
    width: f.P.edge.strokeWidth,
    ...(paint.dash === undefined ? {} : { dash: paint.dash }),
    head: hasHead(f.P, f.d.types, id),
  };
}

/** A width's sample: a short edge of that width. */
export function widthSample(f: Sampling, width: number): LegendSample {
  return { kind: "edge", stroke: defaultEdgePaint(f.P).stroke, width, head: true };
}

/** A style's sample where a node, a group, a lane or a region marks it: a swatch in its fill and border. */
export function swatchSample(f: Sampling, id: string): LegendSample {
  const look = lookOf(f.d, { id: "", style: [id] });
  const node = defaultNodePaint(f.P);
  return {
    kind: "swatch",
    fill: look?.fill ?? node.fill,
    stroke: look?.border ?? node.stroke,
    strokeWidth: look?.borderWidth ?? f.P.node.strokeWidth,
  };
}

/** A style's sample where only edges mark it: a short edge in its color. */
export function edgeStyleSample(f: Sampling, id: string): LegendSample {
  const look = lookOf(f.d, { id: "", style: [id] });
  return {
    kind: "edge",
    stroke: look?.color ?? defaultEdgePaint(f.P).stroke,
    width: f.P.edge.strokeWidth,
    head: true,
  };
}

/** A type of node's sample: the type's shape in its own fill and border. */
export function nodeTypeSample(f: Sampling, id: string): LegendSample {
  const { shape, paint } = drawnNode(f.P, f.d.types, id);
  const look = f.own(id);
  return {
    kind: "shape",
    shape,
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
  const dash = typeValue(P, f.d.types, id, "dash");
  return {
    kind: "frame",
    fill: look?.fill ?? P.group.fill,
    stroke: look?.border ?? P.group.stroke,
    strokeWidth: look?.borderWidth ?? P.group.strokeWidth,
    ...(dash === undefined ? {} : { dash }),
  };
}

/** A mark's sample: the mark at the small size, as the legend draws it (DECISIONS.md, "The legend says only what the agent named"). */
export function markSample(f: Sampling, mk: Mark): LegendSample {
  const mark = drawnMark(f.P, mk);
  return {
    kind: "mark",
    mark: typeof mark === "string" ? { text: mark, size: "s" } : { ...mark, size: "s" },
  };
}
