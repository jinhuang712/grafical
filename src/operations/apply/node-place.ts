// Where a node goes: a new node takes its place in a layer, and a node that exists moves to another.

import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { among } from "../../objects/members.ts";
import {
  DEFAULT_NODE_KIND,
  type DiagramNode,
  NODE_ATTRIBUTES,
  type NodeKind,
} from "../../objects/nodes/node.ts";
import {
  dropMember,
  type Found,
  findNode,
  membersIn,
  nodesIn,
  putNode,
  takeNode,
} from "../../objects/places.ts";
import type { Layer } from "../../objects/regions/layer.ts";
import { isNodeType, type Paint } from "../../theme/paint.ts";
import { paintOf, unknownLayer, unknownNode } from "./find.ts";
import {
  missingPlace,
  type Place,
  POSITION_FIELDS,
  placed,
  resolveSlot,
  type Slot,
} from "./place.ts";
import { dupError, type State, touch } from "./shared.ts";

/** Where a node goes: a layer and a place in it. */
export interface NodePlace extends Place {
  id: string;
  layer?: string | undefined;
}

/** A new node's facts. */
export interface NewNode extends NodePlace {
  label: string;
  type?: string | undefined;
  sublabel?: string | undefined;
  align?: string | undefined;
}

/** A type's built-in kind, when it names a type of node of the theme's paint `P`. */
export function nodeKindOf(P: Paint, type: string | undefined): NodeKind | undefined {
  return isNodeType(P, type) ? type : undefined;
}

/** The refusal of aligning a node of the layer `nodeLayer` to `target`: a node the diagram lacks, or one of the same layer. */
function checkAlign(d: Diagram, nodeLayer: string, target: string, i: number): OpError | undefined {
  return (
    NODE_ATTRIBUTES.unknown({ align: target }, among(d), i)[0] ?? sameLayer(d, nodeLayer, target, i)
  );
}

/** The refusal of aligning a node of the layer `nodeLayer` to the node `target`, which lies in the same layer. */
export function sameLayer(
  d: Diagram,
  nodeLayer: string,
  target: string,
  i: number,
): OpError | undefined {
  const at = findNode(d, target) as Found;
  if (at.layer.id === nodeLayer) {
    return {
      code: "align-same-layer",
      index: i,
      field: "align",
      found: target,
      facts: { layer: nodeLayer },
    };
  }
  return undefined;
}

/** A node with a new node's own facts, of `layer` and in no place in it yet. */
function newNode(s: State, n: NewNode, layer: Layer): DiagramNode {
  const node: DiagramNode = {
    id: n.id,
    text: n.label,
    type: nodeKindOf(paintOf(s), n.type) ?? DEFAULT_NODE_KIND,
    layer: layer.id,
  };
  if (n.sublabel !== undefined) node.sublabel = n.sublabel;
  return node;
}

/** Adds a new node at its place in a layer, or returns why it cannot be added. */
export function addNode(s: State, n: NewNode, i: number): OpError[] {
  const errors: OpError[] = [];
  const dup = dupError(s.d, n.id, i);
  if (dup) errors.push(dup);
  if (n.layer === undefined) return [...errors, missingPlace(i, { allowed: ["layer"] }, "layer")];
  const layer = s.d.layers.find((l) => l.id === n.layer);
  if (!layer) return [...errors, unknownLayer(s.d, n.layer, i, "layer")];
  return addToLayer(s, n, layer, errors, i);
}

/** Adds a new node at its place in `layer`, unless `errors`, its alignment or its place refuse it. */
function addToLayer(s: State, n: NewNode, layer: Layer, errors: OpError[], i: number): OpError[] {
  const d = s.d;
  if (n.align !== undefined) {
    const e = checkAlign(d, layer.id, n.align, i);
    if (e) errors.push(e);
  }
  const list = membersIn(d, layer).map((id) => ({ id }));
  const slot = resolveSlot(d, { list, layer: layer.id, pos: n, self: n.id, noun: "node" }, i);
  if ("error" in slot) errors.push(slot.error);
  if (errors.length > 0) return errors;
  if ("at" in slot) putNode(d, newNode(s, n, layer), layer, slot.at);
  touch(s, n.id);
  return [];
}

/** Moves a node to a place in a layer, or returns why it cannot move there. */
export function moveNode(s: State, p: NodePlace, i: number): OpError[] {
  const d = s.d;
  const at = findNode(d, p.id);
  if (!at) return [unknownNode(d, p.id, i, "id")];
  const target = targetLayer(d, at, p, i);
  if ("error" in target) return [target.error];
  const layer = target.layer;
  const errors = layer.id === at.layer.id ? [] : alignClashes(d, at, layer, i);
  const slot = slotIn(d, layer, at, p, i);
  if ("error" in slot) errors.push(slot.error);
  if (errors.length > 0) return errors;
  takeSlot(s, at, layer, slot);
  return [];
}

/** The layer a move puts a node in: the one it names, or the node's own when it names a place and no layer. */
function targetLayer(
  d: Diagram,
  at: Found,
  p: NodePlace,
  i: number,
): { layer: Layer } | { error: OpError } {
  if (p.layer === undefined && !placed(p)) {
    return { error: missingPlace(i, { allowed: ["layer", ...POSITION_FIELDS] }) };
  }
  const layer = p.layer === undefined ? at.layer : d.layers.find((l) => l.id === p.layer);
  if (!layer) return { error: unknownLayer(d, p.layer as string, i, "layer") };
  return { layer };
}

/** The node leaves the members it stood among, then takes its slot in `layer` among the rest. */
function takeSlot(s: State, at: Found, layer: Layer, slot: Slot) {
  const id = at.node.id;
  dropMember(s.d, at.layer, id);
  takeNode(s.d, id);
  if ("at" in slot) putNode(s.d, at.node, layer, slot.at);
  touch(s, id);
}

/**
 * The refusals of moving a node into the other layer `target`. An alignment holds only between layers: the one that
 * would join the node to a node of its new layer goes first, then a node of that layer aligned to it.
 */
function alignClashes(d: Diagram, at: Found, target: Layer, i: number): OpError[] {
  const errors: OpError[] = [];
  const own = at.node.align;
  const ownLayer = own === undefined ? undefined : findNode(d, own)?.layer.id;
  if (ownLayer === target.id) {
    errors.push({
      code: "align-same-layer",
      index: i,
      field: "layer",
      found: target.id,
      facts: { node: own as string },
    });
  }
  const clash = nodesIn(d, target).find((n) => n.align === at.node.id);
  if (clash) {
    errors.push({
      code: "align-same-layer",
      index: i,
      field: "layer",
      found: target.id,
      facts: { node: clash.id },
    });
  }
  return errors;
}

/** Where a moved node goes among the other members of `target`; a node already there, with no place given, stays. */
function slotIn(d: Diagram, target: Layer, at: Found, p: NodePlace, i: number): Slot {
  if (target.id === at.layer.id && !placed(p)) return { at: membersIn(d, target).indexOf(p.id) };
  const rest = membersIn(d, target)
    .filter((id) => id !== p.id)
    .map((id) => ({ id }));
  return resolveSlot(d, { list: rest, layer: target.id, pos: p, self: p.id, noun: "node" }, i);
}
