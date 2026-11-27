import type { OpError } from "../../core/errors.ts";
import { builtInType } from "../../objects/classes/type.ts";
import type { SizeMultiple } from "../../objects/file/style-attributes.ts";
import { RESET } from "../../objects/file/words.ts";
import { type AttachSide, type DiagramNode, steppedFrom } from "../../objects/nodes/node.ts";
import {
  attachedNodes,
  everyNode,
  type Found,
  findNode,
  steppedNodes,
  takeNode,
} from "../../objects/places.ts";
import type { SizeStep } from "../../shapes/sizes.ts";
import { shapeOf } from "../../theme/paint.ts";
import type { OpOf } from "../ops.ts";
import { attaches } from "./attach.ts";
import { columnOf } from "./column.ts";
import { paintOf, unknownNode } from "./find.ts";
import { joinGroup, leaveGroup } from "./group.ts";
import { laneOf } from "./lane.ts";
import { follow } from "./like.ts";
import { dropAligns } from "./merge.ts";
import { addNode, checkAlign, moveNode, type NewNode, nodeKindOf } from "./node-place.ts";
import { given, placed, placeOf } from "./place.ts";
import {
  elsewhere,
  firstRefusal,
  fromSteps,
  holds,
  missingField,
  optional,
  orNone,
  type Run,
  type State,
  touch,
} from "./shared.ts";
import { type NodePlace, stepped, stepsGiven } from "./steps.ts";
import { ownOf, styleOf } from "./style.ts";
import { setType } from "./type.ts";

/** A node `node --set` names: its id, and the node as it was before the operation, when it existed. */
interface Named {
  id: string;
  prev: DiagramNode | undefined;
}

/** Sets the facts of each node `node --set` names, and adds the ones that do not exist yet. */
export const nodeSet: Run<"node.set"> = (s, op, i) => {
  for (const [k, id] of op.ids.entries()) {
    const at = findNode(s.d, id);
    const errors = firstRefusal([
      () => (at === undefined ? createNode(s, op, { id, k }, i) : changeNode(s, op, at, k, i)),
      () => nodeTies(s, op, { id, prev: at?.node }, i),
      () => nodeLooks(s, op, id, i),
    ]);
    if (errors.length > 0) return errors;
  }
  return [];
};

/**
 * The place an operation gives the node at `k` of its ids, with `layer` as its layer when it gives no steps and no
 * attachment. An attachment comes with every other place the operation gives, which refuse it.
 */
function placeGiven(
  op: OpOf<"node.set"> | OpOf<"node.move">,
  k: number,
  layer: string | undefined,
): Omit<NodePlace, "id"> {
  if (attaches(op)) {
    const side = op.side as AttachSide | undefined;
    return { ...given(op), from: op.from, ...stepsGiven(op), attach: op.attach, side };
  }
  if (stepped(op)) return { ...given(op), from: op.from, ...stepsGiven(op) };
  return { layer, ...placeOf(op, k, op.ids) };
}

/** Adds the node `node --set` names at the place it gives, then sets its type when that is not a built-in kind. */
function createNode(
  s: State,
  op: OpOf<"node.set">,
  at: { id: string; k: number },
  i: number,
): OpError[] {
  const d = s.d;
  if (op.label === undefined) return [missingField("label", i)];
  const type = optional(op.type);
  const n: NewNode = {
    id: at.id,
    label: op.label,
    type,
    sublabel: optional(op.sublabel),
    size: optional(op.size) as SizeStep | undefined,
    align: optional(op.align),
    ...placeGiven(op, at.k, op.layer),
  };
  const errors = addNode(s, n, i);
  const P = paintOf(s);
  if (errors.length > 0 || type === undefined || nodeKindOf(P, type)) return errors;
  return setType(s, findNode(d, at.id)?.node, type, "node", i);
}

/** Moves a node that exists to the place `node --set` gives, when it gives one, then sets its facts. */
function changeNode(s: State, op: OpOf<"node.set">, at: Found, k: number, i: number): OpError[] {
  const id = at.node.id;
  if (placed(op) || stepped(op) || attaches(op) || op.layer !== undefined) {
    const move: NodePlace = { id, ...placeGiven(op, k, op.layer ?? at.layer?.id) };
    if (!holds(s, (x) => moveNode(x, move, i))) return [elsewhere(id, "node", i)];
  }
  return nodeFacts(s, at, op, i);
}

/** The group, lane and column `node --set` puts a node in. */
function nodeTies(s: State, op: OpOf<"node.set">, at: Named, i: number): OpError[] {
  const { id, prev } = at;
  return firstRefusal([
    () => nodeGroup(s, op, at, i),
    () => (op.lane === undefined ? [] : laneOf(s, id, op.lane, prev?.lane, i)),
    () => (op.column === undefined ? [] : columnOf(s, id, op.column, prev?.column, i)),
  ]);
}

/** The group `node --set` puts a node in, or takes it out of with `-`. */
function nodeGroup(s: State, op: OpOf<"node.set">, at: Named, i: number): OpError[] {
  if (op.group === undefined) return [];
  const group = orNone(op.group);
  if (group !== undefined) return joinGroup(s, group, [at.id], i, "group");
  if (at.prev?.group !== undefined) leaveGroup(s, [at.id]);
  return [];
}

/** The style, own attributes, multiples of size and look to follow that `node --set` gives a node. */
function nodeLooks(s: State, op: OpOf<"node.set">, id: string, i: number): OpError[] {
  const d = s.d;
  const node = findNode(d, id)?.node as DiagramNode;
  return firstRefusal([
    () => (op.style === undefined ? [] : styleOf(s, node, id, op.style, i)),
    () => {
      ownOf(s, "node", node, id, op);
      return multiplesOf(s, node, op, i);
    },
    () =>
      op.like === undefined
        ? []
        : follow(
            s,
            id,
            op.like,
            { all: everyNode(d), unknown: (x) => unknownNode(d, x, i, "like") },
            i,
          ),
  ]);
}

/**
 * A node's multiples of its width and height (specs/decisions, "A node's width and height take a multiple of its
 * size"). A dot or a choice has one size, so it takes none, and a type that makes a node with one a dot is refused.
 */
function multiplesOf(s: State, n: DiagramNode, op: OpOf<"node.set">, i: number): OpError[] {
  const fixed = (field: string, found: string): OpError[] => [
    { code: "fixed-size", index: i, field, found, facts: { type: n.type, node: n.id } },
  ];
  const dot = () => shapeOf(paintOf(s), s.d.types, n.type).dot;
  for (const k of ["width", "height"] as const) {
    const v = op[k];
    if (v === undefined) continue;
    if (v === RESET) delete n[k];
    else if (dot()) return fixed(k, v);
    else n[k] = Number(v) as SizeMultiple;
    touch(s, n.id);
  }
  if (op.type !== undefined && dot()) {
    if (n.width !== undefined || n.height !== undefined) return fixed("type", op.type);
  }
  return [];
}

/** The facts `node --set` changes on a node that exists. */
function nodeFacts(s: State, at: Found, op: OpOf<"node.set">, i: number): OpError[] {
  const n = at.node;
  if (op.label !== undefined) {
    n.text = op.label;
    touch(s, n.id);
  }
  if (op.sublabel !== undefined) {
    if (op.sublabel === RESET) delete n.sublabel;
    else n.sublabel = op.sublabel;
    touch(s, n.id);
  }
  return firstRefusal([
    () => (op.type === undefined ? [] : nodeType(s, n, op.type, i)),
    () => {
      nodeSize(s, n, op.size);
      return op.align === undefined ? [] : nodeAlign(s, n, op.align, i);
    },
  ]);
}

/** Sets a node's type: a built-in one or one of the diagram's own, and `-` for the built-in type it starts from. */
function nodeType(s: State, n: DiagramNode, raw: string, i: number): OpError[] {
  touch(s, n.id);
  const type = orNone(raw);
  const P = paintOf(s);
  if (type === undefined) n.type = builtInType(s.d.types, n.type);
  else if (nodeKindOf(P, type) !== undefined) n.type = type;
  else return setType(s, n, type, "node", i);
  return [];
}

/** Sets a node's size step, or takes it off with `-`. */
function nodeSize(s: State, n: DiagramNode, size: string | undefined) {
  if (size === undefined) return;
  if (size === RESET) delete n.size;
  else n.size = size as SizeStep;
  touch(s, n.id);
}

/** Aligns a node of a layer to a node of another layer, or takes its alignment off with `-`. */
function nodeAlign(s: State, n: DiagramNode, raw: string, i: number): OpError[] {
  const to = orNone(raw);
  if (to === undefined) delete n.align;
  else {
    const layer = findNode(s.d, n.id)?.layer;
    if (layer === undefined) return [fromSteps(n.id, i, "align", to)];
    const e = checkAlign(s.d, layer.id, to, i);
    if (e) return [e];
    n.align = to;
  }
  touch(s, n.id);
  return [];
}

/** Moves each node `node --move` names to the place it gives. */
export const nodeMove: Run<"node.move"> = (s, op, i) => {
  for (const [k, id] of op.ids.entries()) {
    const errors = moveNode(s, { id, ...placeGiven(op, k, op.layer) }, i);
    if (errors.length > 0) return errors;
  }
  return [];
};

/** Removes a node and its edges, unless other nodes are placed by steps from it or attached to it. */
export function removeNode(s: State, id: string, i: number): OpError[] {
  const d = s.d;
  const at = findNode(d, id);
  if (!at) return [unknownNode(d, id, i, "id")];
  // A node others are placed from by steps stays while they are (specs/decisions, "Steps from another node").
  const users = steppedFrom(steppedNodes(d), id);
  if (users.length > 0) {
    return [{ code: "step-anchor", index: i, field: "id", found: id, facts: { nodes: users } }];
  }
  // So does a node others are attached to (specs/decisions, "Where a thing sits is said by eight relations, each held
  // exactly").
  const attached = attachedNodes(d)
    .filter((n) => n.attach === id)
    .map((n) => n.id);
  if (attached.length > 0) {
    return [
      { code: "attach-anchor", index: i, field: "id", found: id, facts: { nodes: attached } },
    ];
  }
  takeNode(d, id);
  touch(s, id);
  const gone = d.edges.filter((e) => e.from === id || e.to === id);
  d.edges = d.edges.filter((e) => e.from !== id && e.to !== id);
  touch(s, ...gone.map((e) => e.id));
  // An alignment to a removed node is dropped, and the node is reported.
  dropAligns(s, new Set([id]));
  return [];
}
