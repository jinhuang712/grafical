// Paint: every colour and stroke value of a theme, by role (DESIGNS.md, "Looks are free, while shape and dash follow the type", specs/decisions, "A stylesheet is a .grafical file, and the built-in ones form a library").
// The SVG writer reads roles from a scene's paint and never holds a hex code itself.
// The values of each theme live in its stylesheet in presets/ (themes.ts).

import type { Diagram } from "../objects/diagram.ts";
import { DEFAULT_EDGE_KIND, type EdgeKind } from "../objects/edge.ts";
import { DEFAULT_GROUP_KIND } from "../objects/group.ts";
import { DEFAULT_NODE_KIND, type NodeKind } from "../objects/node.ts";
import { builtInType, ownShape, type TypeSort } from "../objects/type.ts";
import { SHAPES, type Shape, type ShapeDef } from "../shapes/index.ts";

export interface NodePaint {
  fill: string;
  stroke: string;
  /** Dash pattern of the border, if any. */
  dash?: string;
  /** The corner radius a round shape takes, if the type gives one. */
  radius?: number;
}

/** A type of node a built-in stylesheet declares: the shape it draws, in its paint. */
export interface NodeType extends NodePaint {
  shape: Shape;
}

export interface EdgePaint {
  stroke: string;
  /** Dash pattern of a type of edge its stylesheet dashes (DESIGNS.md, "Looks are free, while shape and dash follow the type", specs/decisions, "Edges meet any side"). */
  dash?: string;
}

/** A type of edge a built-in stylesheet declares: its paint, and false where it draws no arrowhead. */
export interface EdgeType extends EdgePaint {
  head?: false;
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
  text: {
    title: string;
    subtitle: string;
    note: string;
    /** The words of a text of the picture's own (specs/decisions, "A text is the picture's own words, and a note is words about one object"). */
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
  /** The frame a legend may be drawn in (specs/decisions, "A legend is a grid beside the title unless the agent states otherwise"). */
  legend: { fill: string; stroke: string };
  /**
   * A system box behind its nodes (specs/decisions, "Layers unseen, groups as systems"). Layers are not drawn. Its
   * types beyond the one every group has with no type of its own, in the order of their blocks: what each sets apart
   * (specs/decisions, "A type sets a shape and a dash, and one object cannot change them").
   */
  group: BoxPaint & { kinds: Record<string, GroupType> };
  /**
   * How a box inside a box is told apart (specs/decisions, "Every layered diagram type"). alternate: the fill and the
   * background take turns by depth. shade: each level a shade nearer the border
   * colour, which is darker on a light theme.
   */
  nesting: "alternate" | "shade";
  /** A layer an edge ends at, drawn behind its groups: lighter than a group (specs/decisions, "Edges that end at containers"). */
  band: BoxPaint;
  /** A lane, drawn behind everything else (specs/decisions, "Lanes run one way"). Lanes side by side share a border. */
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
    /** An edge on the main path: a thicker edge and a larger arrowhead (specs/decisions, "Edges meet any side"). */
    main: { strokeWidth: number; arrow: { length: number; halfWidth: number } };
    /**
     * More weight levels (specs/decisions, "Edge weights"): a name and a width. `thin` is `strokeWidth` and `thick` is
     * `main.strokeWidth`; every other level lives here.
     */
    weights: Record<string, number>;
    /** Radius of a rounded corner in a route. */
    cornerRadius: number;
    /** The patch behind an edge label, so the label stays readable over edges. */
    labelBackground: { fill: string; padX: number; padY: number; radius: number };
  };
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

/** The shape a type of node of the theme draws. */
export function nodeShape(P: Paint, kind: NodeKind): ShapeDef {
  return SHAPES[(P.node.kinds[kind] as NodeType).shape];
}

/** What the theme reads of a diagram and of one of its nodes: the diagram's own types, and the node's type. */
type Types = Pick<Diagram, "types">;
type Typed = { type: string };

/**
 * What a node is drawn with: the shape its own type chooses, or else its built-in kind's, and the paint of that kind
 * (specs/decisions, "A type sets a shape and a dash, and one object cannot change them"). A shape its kind does not
 * draw takes the radius of the theme's first type that draws it, since a type of the diagram's own states none.
 */
export function drawnNode(P: Paint, d: Types, n: Typed): { shape: Shape; paint: NodePaint } {
  const {
    shape: built,
    radius: own,
    ...paint
  } = P.node.kinds[builtInType(d.types, n.type)] as NodeType;
  const shape = ownShape(d.types, n.type) ?? built;
  const radius =
    shape === built ? own : Object.values(P.node.kinds).find((k) => k.shape === shape)?.radius;
  return { shape, paint: radius === undefined ? paint : { ...paint, radius } };
}

/** The shape a node draws: the one its own type chooses, or else its built-in kind's. */
export function shapeOf(P: Paint, d: Types, n: Typed): ShapeDef {
  return SHAPES[
    ownShape(d.types, n.type) ?? (P.node.kinds[builtInType(d.types, n.type)] as NodeType).shape
  ];
}

/** The paint of a type of edge the theme has. */
export function edgePaint(P: Paint, kind: EdgeKind): EdgeType {
  return P.edge.kinds[kind] as EdgeType;
}

/** The paint of an edge of the default type, which a sample of a width or a style takes. */
export function defaultEdgePaint(P: Paint): EdgePaint {
  return edgePaint(P, DEFAULT_EDGE_KIND);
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
 * Whether a type of edge draws an arrowhead at its end: unless its stylesheet says `head: off`, as a link says two
 * things are related with no direction (specs/decisions, "Edges meet any side").
 */
export function hasHead(P: Paint, kind: EdgeKind): boolean {
  return P.edge.kinds[kind]?.head !== false;
}

/**
 * What tells the line of a type of edge from another's, so that edges of one line may share a trunk and a reader still
 * tells them apart (DESIGNS.md, "Looks are free, while shape and dash follow the type", specs/decisions, "Edges meet
 * any side"): a dashed type's line is its own, since its dash is, and every solid type draws the same line, with an
 * arrowhead or with none.
 */
export function lineOf(P: Paint, kind: EdgeKind): string {
  if (P.edge.kinds[kind]?.dash !== undefined) return `dashed ${kind}`;
  return hasHead(P, kind) ? "solid" : "plain";
}

/** The types of group a theme has: the one every group has with no type of its own, then those of their blocks. */
export function groupTypes(P: Paint): string[] {
  return [DEFAULT_GROUP_KIND, ...Object.keys(P.group.kinds ?? {})];
}

/** The dash a type of group draws its frame in, if it has one. */
export function groupDash(P: Paint, kind: string | undefined): string | undefined {
  return kind === undefined ? undefined : P.group.kinds?.[kind]?.dash;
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

/** The longest arrowhead a heavy edge grows to, unless the thick one is longer (specs/decisions, "Edge weights"). */
const ARROW_MAX = 12;

/** The width of an edge in pixels, or undefined for a level the paint lacks (specs/decisions, "Edge weights"). */
export function edgeWidth(e: { weight?: string | number }, P: Paint): number | undefined {
  const w = e.weight ?? "thin";
  if (typeof w === "number") return w;
  if (w === "thin") return P.edge.strokeWidth;
  if (w === "thick") return P.edge.main.strokeWidth;
  // A level is a name the stylesheet gives, and never a word every object answers to, such as constructor.
  return Object.hasOwn(P.edge.weights, w) ? P.edge.weights[w] : undefined;
}

/**
 * The width and arrowhead of an edge (specs/decisions, "Edge weights"). At the thin width the arrowhead is the thin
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
