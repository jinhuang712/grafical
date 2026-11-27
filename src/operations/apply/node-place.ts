// Where a node goes: a new node takes its place in a layer, on a side of another node or by steps, and a node that
// exists moves to another.

import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { DEFAULT_NODE_KIND, type DiagramNode, type NodeKind } from "../../objects/nodes/node.ts";
import {
  dropMember,
  type Found,
  findNode,
  membersIn,
  nodesIn,
  putFree,
  putNode,
  takeNode,
} from "../../objects/places.ts";
import { groupChain } from "../../objects/regions/group.ts";
import type { Layer } from "../../objects/regions/layer.ts";
import type { SizeStep } from "../../shapes/sizes.ts";
import { isNodeType, type Paint } from "../../theme/paint.ts";
import { attachErrors, attaches, setAttach } from "./attach.ts";
import { paintOf, unknownLayer, unknownNode } from "./find.ts";
import { missingPlace, POSITION_FIELDS, placed, resolveSlot, type Slot } from "./place.ts";
import { dupError, type State, touch } from "./shared.ts";
import {
  givesSteps,
  type NodePlace,
  placeOptions,
  setSteps,
  stepErrors,
  stepsOf,
} from "./steps.ts";

/** A new node's facts. */
export interface NewNode extends NodePlace {
  label: string;
  type?: string | undefined;
  sublabel?: string | undefined;
  size?: SizeStep | undefined;
  align?: string | undefined;
}

/** A type's built-in kind, when it names a type of node of the theme's paint `P`. */
export function nodeKindOf(P: Paint, type: string | undefined): NodeKind | undefined {
  return isNodeType(P, type) ? type : undefined;
}

/** The refusal of aligning a node of the layer `nodeLayer` to `target`: a node the diagram lacks, or one of the same layer. */
export function checkAlign(
  d: Diagram,
  nodeLayer: string,
  target: string,
  i: number,
): OpError | undefined {
  const at = findNode(d, target);
  if (!at) return unknownNode(d, target, i, "align");
  // Whether a node placed by steps lands in the same layer is known once it is placed.
  if (at.layer?.id === nodeLayer) {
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

/** A node with a new node's own facts, in no place yet. */
function newNode(s: State, n: NewNode): DiagramNode {
  const node: DiagramNode = {
    id: n.id,
    text: n.label,
    type: nodeKindOf(paintOf(s), n.type) ?? DEFAULT_NODE_KIND,
  };
  if (n.size !== undefined) node.size = n.size;
  if (n.sublabel !== undefined) node.sublabel = n.sublabel;
  return node;
}

/** The ways a node takes its place: in a layer, on a side of another node, or by steps from one. */
const PLACE_WAYS = ["layer", "attach", "from"];

/** Adds a new node at its place, in a layer, on a side of another node or by steps, or returns why it cannot be added. */
export function addNode(s: State, n: NewNode, i: number): OpError[] {
  const errors: OpError[] = [];
  const dup = dupError(s.d, n.id, i);
  if (dup) errors.push(dup);
  if (attaches(n)) return addAttached(s, n, errors, i);
  if (givesSteps(n)) return addStepped(s, n, errors, i);
  if (n.layer === undefined) {
    return [...errors, missingPlace(i, { allowed: PLACE_WAYS }, "layer")];
  }
  const layer = s.d.layers.find((l) => l.id === n.layer);
  if (!layer) return [...errors, unknownLayer(s.d, n.layer, i, "layer")];
  return addToLayer(s, n, layer, errors, i);
}

/** The options besides an attachment that say where a node is. */
const besideAttach = (p: NodePlace & { align?: string | undefined }): string[] => [
  ...placeOptions(p),
  ...(givesSteps(p) ? ["from"] : []),
];

/** Adds a new node attached to a side of another, unless `errors` or the attachment refuse it. */
function addAttached(s: State, n: NewNode, errors: OpError[], i: number): OpError[] {
  errors.push(...attachErrors(s.d, n.id, n, besideAttach(n), i));
  if (errors.length > 0) return errors;
  const node = newNode(s, n);
  setAttach(node, n);
  putFree(s.d, node);
  touch(s, n.id);
  return [];
}

/** Adds a new node placed by steps, unless `errors` or the steps refuse it. */
function addStepped(s: State, n: NewNode, errors: OpError[], i: number): OpError[] {
  const d = s.d;
  const steps = stepsOf(n, {});
  errors.push(...stepErrors(d, { id: n.id, from: n.from, steps }, placeOptions(n), i));
  if (errors.length > 0) return errors;
  const node = newNode(s, n);
  setSteps(node, n.from, steps);
  putFree(d, node);
  touch(s, n.id);
  return [];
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
  const node = newNode(s, n);
  if (n.align !== undefined) node.align = n.align;
  if ("at" in slot) putNode(d, node, layer, slot.at);
  touch(s, n.id);
  return [];
}

/**
 * The refusals of a node that leaves its layer by `how`, a place by another node: a fact that ties it to a node in
 * another layer or to a column goes first. A node in a group shares its lane with the whole group, so the group around
 * it all leaves the lane.
 */
function tieErrors(d: Diagram, at: Found, how: "from" | "attach", i: number): OpError[] {
  const outer = groupChain(d.groups, at.node.group).at(-1);
  return (["align", "column", "lane"] as const).flatMap((k): OpError[] => {
    const v = at.node[k];
    if (v === undefined) return [];
    const group = k === "lane" && outer !== undefined ? { group: outer } : {};
    const facts = { node: at.node.id, ...group };
    return [{ code: "conflicting-position", index: i, field: `${how},${k}`, found: v, facts }];
  });
}

/** Takes a node out of its layer, last into the nodes in no layer; one already there keeps its place among them. */
function unlayer(d: Diagram, at: Found): void {
  if (at.layer === undefined) return;
  takeNode(d, at.node.id);
  putFree(d, at.node);
}

/** A move with steps: the node leaves its layer or its attachment (specs/decisions, "Steps from another node"). */
function moveStepped(s: State, p: NodePlace, at: Found, i: number): OpError[] {
  const d = s.d;
  const from = p.from ?? at.node.from;
  const steps = stepsOf(p, at.node);
  const errors = [
    ...stepErrors(d, { id: p.id, from, steps }, placeOptions(p), i),
    ...tieErrors(d, at, "from", i),
  ];
  if (errors.length > 0) return errors;
  unlayer(d, at);
  setAttach(at.node, {});
  setSteps(at.node, from, steps);
  touch(s, p.id);
  return [];
}

/** A move to a side of another node: the node leaves its layer or its steps. */
function moveAttached(s: State, p: NodePlace, at: Found, i: number): OpError[] {
  const errors = [
    ...attachErrors(s.d, p.id, p, besideAttach(p), i),
    ...tieErrors(s.d, at, "attach", i),
  ];
  if (errors.length > 0) return errors;
  unlayer(s.d, at);
  setSteps(at.node, undefined, {});
  setAttach(at.node, p);
  touch(s, p.id);
  return [];
}

/** Moves a node to a place in a layer, on a side of another node or by steps, or returns why it cannot move there. */
export function moveNode(s: State, p: NodePlace, i: number): OpError[] {
  const d = s.d;
  const at = findNode(d, p.id);
  if (!at) return [unknownNode(d, p.id, i, "id")];
  if (attaches(p)) return moveAttached(s, p, at, i);
  if (givesSteps(p)) return moveStepped(s, p, at, i);
  const target = targetLayer(d, at, p, i);
  if ("error" in target) return [target.error];
  const layer = target.layer;
  const errors = layer.id === at.layer?.id ? [] : alignClashes(d, at, layer, i);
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
  // A node in no layer has no layer to take a position in: --layer puts it back in one.
  if (p.layer === undefined && (!placed(p) || at.layer === undefined)) {
    return { error: noLayerGiven(at, i) };
  }
  const layer = p.layer === undefined ? at.layer : d.layers.find((l) => l.id === p.layer);
  if (!layer) return { error: unknownLayer(d, p.layer as string, i, "layer") };
  return { layer };
}

/** The node leaves the members it stood among, its steps and its attachment, then takes its slot in `layer` among the rest. */
function takeSlot(s: State, at: Found, layer: Layer, slot: Slot) {
  const id = at.node.id;
  if (at.layer !== undefined) dropMember(s.d, at.layer, id);
  takeNode(s.d, id);
  setSteps(at.node, undefined, {});
  setAttach(at.node, {});
  if ("at" in slot) putNode(s.d, at.node, layer, slot.at);
  touch(s, id);
}

/** The refusal of a move that names no layer where one is needed: for a node in no layer, or a move with no place. */
function noLayerGiven(at: Found, i: number): OpError {
  if (at.layer === undefined) return missingPlace(i, { allowed: PLACE_WAYS }, "layer");
  return missingPlace(i, { allowed: ["layer", ...POSITION_FIELDS] });
}

/**
 * The refusals of moving a node into the other layer `target`. An alignment holds only between layers: the one that
 * would join the node to a node of its new layer goes first, then a node of that layer aligned to it.
 */
function alignClashes(d: Diagram, at: Found, target: Layer, i: number): OpError[] {
  const errors: OpError[] = [];
  const own = at.node.align;
  const ownLayer = own === undefined ? undefined : findNode(d, own)?.layer?.id;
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
  if (target.id === at.layer?.id && !placed(p)) return { at: membersIn(d, target).indexOf(p.id) };
  const rest = membersIn(d, target)
    .filter((id) => id !== p.id)
    .map((id) => ({ id }));
  return resolveSlot(d, { list: rest, layer: target.id, pos: p, self: p.id, noun: "node" }, i);
}
