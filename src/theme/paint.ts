// Paint: every colour and stroke value of a theme, by role (DESIGNS.md, "Looks are free, while shape and dash follow the type", DECISIONS.md, "A stylesheet is a .grafical file, and the built-in ones form a library").
// The SVG writer reads roles from a scene's paint and never holds a hex code itself.
// The values of each theme live in its stylesheet in presets/ (themes.ts).

import {
  builtInType,
  type TypeDef,
  type TypeSort,
  typeOf,
  typesOf,
} from "../objects/classes/type.ts";
import { DEFAULT_EDGE_KIND, type EdgeKind } from "../objects/edges/edge.ts";
import { type Hue, hueOf, type Shade } from "../objects/file/color.ts";
import { DEFAULT_NODE_KIND, type NodeKind } from "../objects/nodes/node.ts";
import { DEFAULT_GROUP_KIND } from "../objects/regions/group.ts";
import { SHAPES, type Shape, type ShapeDef } from "../shapes/index.ts";

export interface NodePaint {
  fill: string;
  stroke: string;
  /** Dash pattern of the border, if any. */
  dash?: string;
  /** The radius of a box's corners, if the type gives one. */
  radius?: number;
}

/** A type of node a built-in stylesheet declares: the shape it draws, in its paint. */
export interface NodeType extends NodePaint {
  shape: Shape;
}

export interface EdgePaint {
  stroke: string;
  /** Dash pattern of a type of edge its stylesheet dashes (DESIGNS.md, "Looks are free, while shape and dash follow the type", DECISIONS.md, "Edges meet any side"). */
  dash?: string;
}

/** A type of edge a built-in stylesheet declares: its paint, and whether it draws an arrowhead where it says. */
export interface EdgeType extends EdgePaint {
  head?: boolean;
}

/** A type of group a built-in stylesheet declares: the dash of its frame, if it has one. */
export interface GroupType {
  dash?: string;
}

export interface BoxPaint {
  fill: string;
  stroke: string;
  strokeWidth: number;
  radius: number;
}

/** A lane: its area, its border, and its header's fill. */
export interface LanePaint extends BoxPaint {
  headFill: string;
}

export interface Paint {
  background: string;
  /** The shades of each hue a color may name, which read on this theme's ground (DECISIONS.md, "Built-in hues are color values, and each stylesheet draws them its own way"). */
  hues: Record<Hue, Record<Shade, string>>;
  text: {
    title: string;
    subtitle: string;
    note: string;
    /** The words of a text of the picture's own (DECISIONS.md, "A text is the picture's own words, and a note is words about one object"). */
    text: string;
    legend: string;
    groupLabel: string;
    /** The lighter part of a group label, such as "write side", and a band's label. */
    groupLabelMuted: string;
    laneLabel: string;
    nodeLabel: string;
    nodeSublabel: string;
    edgeLabel: string;
  };
  /** The frame a legend may be drawn in (DECISIONS.md, "A legend is a grid beside the title unless the agent states otherwise"). */
  legend: { fill: string; stroke: string };
  /**
   * A system box behind its nodes (DECISIONS.md, "Layers unseen, groups as systems"). Layers are not drawn. Its
   * types beyond the one every group has with no type of its own, in the order of their blocks: what each sets apart
   * (DECISIONS.md, "A type sets a shape and a dash, and one object cannot change them").
   */
  group: BoxPaint & { kinds: Record<string, GroupType> };
  /**
   * How a box inside a box is told apart (DECISIONS.md, "Every layered diagram type"). alternate: the fill and the
   * background take turns by depth. shade: each level a shade nearer the border
   * colour, which is darker on a light theme.
   */
  nesting: "alternate" | "shade";
  /** A layer an edge ends at, drawn behind its groups: lighter than a group (DECISIONS.md, "Edges that end at containers"). */
  band: BoxPaint;
  /** A lane, drawn behind everything else (DECISIONS.md, "Lanes run one way"). Lanes side by side share a border. */
  lane: LanePaint;
  node: {
    radius: number;
    strokeWidth: number;
    /** The types of node, in the order of their blocks. */
    kinds: Record<NodeKind, NodeType>;
  };
  edge: {
    strokeWidth: number;
    /** The types of edge, in the order of their blocks. */
    kinds: Record<EdgeKind, EdgeType>;
    arrow: { length: number; halfWidth: number };
    /** An edge on the main path: a thicker edge and a larger arrowhead (DECISIONS.md, "Edges meet any side"). */
    main: { strokeWidth: number; arrow: { length: number; halfWidth: number } };
    /**
     * More weight levels (DECISIONS.md, "Edge weights"): a name and a width. `thin` is `strokeWidth` and `thick` is
     * `main.strokeWidth`; every other level lives here.
     */
    weights: Record<string, number>;
    /** Radius of a rounded corner in a route. */
    cornerRadius: number;
    /** The patch behind an edge label, so the label stays readable over edges. */
    labelBackground: { fill: string; padX: number; padY: number; radius: number };
  };
}

/** A color as it is drawn: a hue in the shade the attribute takes of it, and any other color as written. */
export function drawnColor(P: Paint, shade: Shade, color: string): string {
  const hue = hueOf(color);
  return hue === undefined ? color : P.hues[hue][shade];
}

/** The paint of a node of the default type, which a box that stands for a node takes too. */
export function defaultNodePaint(P: Paint): NodePaint {
  return P.node.kinds[DEFAULT_NODE_KIND] as NodeType;
}

/** The types of node a theme has, in the order of their blocks. */
export function nodeTypes(P: Paint): string[] {
  return Object.keys(P.node.kinds);
}

/** Whether a name is a type of node the theme has. */
export function isNodeType(P: Paint, name: string | undefined): name is NodeKind {
  return name !== undefined && Object.hasOwn(P.node.kinds, name);
}

/** The diagram's own types, which a type's chain reads before the built-in type at its end. */
export type OwnTypes = readonly TypeDef[] | undefined;

/**
 * The attributes a type of the diagram's own shares with the built-in types of its sort, by the file's words, with the
 * values each takes: a node's shape and radius, a node's, an edge's or a group's dash, and whether an edge has a head.
 */
export interface Stated {
  shape: Shape;
  radius: number;
  dash: string;
  head: "on" | "off";
}

/** What a built-in type of the theme states of those attributes: nothing for a name that is no type of it. */
function builtInStates(P: Paint, id: string): { [W in keyof Stated]?: Stated[W] | undefined } {
  if (Object.hasOwn(P.node.kinds, id)) {
    const { shape, radius, dash } = P.node.kinds[id] as NodeType;
    return { shape, radius, dash };
  }
  if (Object.hasOwn(P.edge.kinds, id)) {
    const { dash, head } = P.edge.kinds[id] as EdgeType;
    return { dash, head: head === false ? "off" : "on" };
  }
  const groups = P.group.kinds ?? {};
  return Object.hasOwn(groups, id) ? { dash: groups[id]?.dash } : {};
}

/**
 * The nearest type of a type's chain that states an attribute, with the value it states: the diagram's own types from
 * `type` on, and then the built-in type of the theme at its end (DECISIONS.md, "The file and the model in the code
 * are one thing in two forms"). Undefined: no type of the chain states it.
 */
export function stated<W extends keyof Stated>(
  P: Paint,
  types: OwnTypes,
  type: string,
  word: W,
): { by: string; value: Stated[W] } | undefined {
  for (const at of typesOf(types, { type })) {
    const own = typeOf(types, at);
    const value = (own === undefined ? builtInStates(P, at) : (own as Partial<Stated>))[word];
    if (value !== undefined) return { by: at, value };
  }
  return undefined;
}

/** The value of an attribute from the nearest type of a type's chain that states it, or undefined where none does. */
export function typeValue<W extends keyof Stated>(
  P: Paint,
  types: OwnTypes,
  type: string,
  word: W,
): Stated[W] | undefined {
  return stated(P, types, type, word)?.value;
}

/**
 * What a node of a type is drawn with: the shape, the dash and the radius its type's chain states, in the paint of the
 * built-in type it starts from (DECISIONS.md, "A type sets a shape and a dash, and one object cannot change them").
 */
export function drawnNode(
  P: Paint,
  types: OwnTypes,
  type: string,
): { shape: Shape; paint: NodePaint } {
  const { fill, stroke } = P.node.kinds[builtInType(types, type)] as NodeType;
  const dash = typeValue(P, types, type, "dash");
  const radius = typeValue(P, types, type, "radius");
  return {
    shape: typeValue(P, types, type, "shape") as Shape,
    paint: {
      fill,
      stroke,
      ...(dash === undefined ? {} : { dash }),
      ...(radius === undefined ? {} : { radius }),
    },
  };
}

/** The shape a node of a type draws, as its type's chain states it. */
export function shapeOf(P: Paint, types: OwnTypes, type: string): ShapeDef {
  return SHAPES[typeValue(P, types, type, "shape") as Shape];
}

/** What an edge of a type is drawn with: the color of the built-in type it starts from, and the dash its chain states. */
export function edgePaint(P: Paint, types: OwnTypes, type: string): EdgePaint {
  const { stroke } = P.edge.kinds[builtInType(types, type)] as EdgeType;
  const dash = typeValue(P, types, type, "dash");
  return dash === undefined ? { stroke } : { stroke, dash };
}

/** The paint of an edge of the default type, which a sample of a width or a style takes. */
export function defaultEdgePaint(P: Paint): EdgePaint {
  return edgePaint(P, undefined, DEFAULT_EDGE_KIND);
}

/** The types of edge a theme has, in the order of their blocks. */
export function edgeTypes(P: Paint): string[] {
  return Object.keys(P.edge.kinds);
}

/** Whether a name is a type of edge the theme has. */
export function isEdgeType(P: Paint, name: string | undefined): name is EdgeKind {
  return name !== undefined && Object.hasOwn(P.edge.kinds, name);
}

/**
 * Whether an edge of a type draws an arrowhead at its end: unless the nearest type of its chain that says so says
 * `head: off`, as a link says two things are related with no direction (DECISIONS.md, "Edges meet any side").
 */
export function hasHead(P: Paint, types: OwnTypes, type: string): boolean {
  return typeValue(P, types, type, "head") !== "off";
}

/**
 * What tells the line of a type of edge from another's, so that edges of one line may share a trunk and a reader still
 * tells them apart (DESIGNS.md, "Looks are free, while shape and dash follow the type", DECISIONS.md, "Edges meet
 * any side"): a dashed line is that of the type that states its dash, and every solid type draws the same line, with an
 * arrowhead or with none.
 */
export function lineOf(P: Paint, types: OwnTypes, type: string): string {
  const dash = stated(P, types, type, "dash");
  if (dash !== undefined) return `dashed ${dash.by}`;
  return hasHead(P, types, type) ? "solid" : "plain";
}

/** The types of group a theme has: the one every group has with no type of its own, then those of their blocks. */
export function groupTypes(P: Paint): string[] {
  return [DEFAULT_GROUP_KIND, ...Object.keys(P.group.kinds ?? {})];
}

/** The types a theme declares by sort, with what a stylesheet over it must keep of each. */
export function declaredOf(P: Paint): {
  node: Record<string, NodeType>;
  edge: Record<string, EdgeType>;
  group: Record<string, GroupType>;
} {
  return { node: P.node.kinds, edge: P.edge.kinds, group: P.group.kinds ?? {} };
}

/** The types of each sort of object a theme has, in the order of their blocks. */
export function typeKinds(P: Paint): Record<TypeSort, string[]> {
  return { node: nodeTypes(P), edge: edgeTypes(P), group: groupTypes(P) };
}

/** Every type a theme has: its types of node, then of edge, then of group. */
export function builtInTypes(P: Paint): string[] {
  return [...nodeTypes(P), ...edgeTypes(P), ...groupTypes(P)];
}

/** The longest arrowhead a heavy edge grows to, unless the thick one is longer (DECISIONS.md, "Edge weights"). */
const ARROW_MAX = 12;

/** The width of an edge in pixels, or undefined for a level the paint lacks (DECISIONS.md, "Edge weights"). */
export function edgeWidth(e: { weight?: string | number }, P: Paint): number | undefined {
  const w = e.weight ?? "thin";
  if (typeof w === "number") return w;
  if (w === "thin") return P.edge.strokeWidth;
  if (w === "thick") return P.edge.main.strokeWidth;
  // A level is a name the stylesheet gives, and never a word every object answers to, such as constructor.
  return Object.hasOwn(P.edge.weights, w) ? P.edge.weights[w] : undefined;
}

/**
 * The width and arrowhead of an edge (DECISIONS.md, "Edge weights"). At the thin width the arrowhead is the thin
 * one and at the thick width it is the main-path one. Between and past them it grows by
 * the same step per pixel, up to a length of ARROW_MAX. A narrower edge keeps the thin one.
 */
export function strokeLook(
  width: number | undefined,
  P: Paint,
): { strokeWidth: number; arrow: { length: number; halfWidth: number } } {
  const { arrow, main } = P.edge;
  const w = width ?? P.edge.strokeWidth;
  const span = main.strokeWidth - P.edge.strokeWidth;
  if (w <= P.edge.strokeWidth || span <= 0) return { strokeWidth: w, arrow };
  let t = (w - P.edge.strokeWidth) / span;
  const dLen = main.arrow.length - arrow.length;
  const dHalf = main.arrow.halfWidth - arrow.halfWidth;
  const cap = Math.max(ARROW_MAX, main.arrow.length);
  if (dLen > 0 && arrow.length + dLen * t > cap) t = (cap - arrow.length) / dLen;
  return {
    strokeWidth: w,
    arrow: { length: arrow.length + dLen * t, halfWidth: arrow.halfWidth + dHalf * t },
  };
}
