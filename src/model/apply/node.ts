import type { OpError } from "../../errors.ts";
import type { Diagram } from "../objects/diagram.ts";
import type { Edge } from "../objects/edge.ts";
import { groupChain } from "../objects/group.ts";
import { insertMember, type Layer, members } from "../objects/layer.ts";
import {
  DEFAULT_NODE_KIND,
  type DiagramNode,
  everyNode,
  FIXED_SIZE,
  NODE_KINDS,
  type NodeKind,
  STEP_KEYS,
  stepChain,
  steppedFrom,
} from "../objects/node.ts";
import type { SizeMultiple, SizeStep } from "../objects/style.ts";
import type { OpOf } from "../ops.ts";
import { closest } from "../suggest.ts";
import { RESET } from "../words.ts";
import { columnOf } from "./column.ts";
import { joinGroup, leaveGroup } from "./group.ts";
import { laneOf } from "./lane.ts";
import { unknownLayer } from "./layer.ts";
import { follow } from "./like.ts";
import {
  given,
  missingPlace,
  type Place,
  POSITION_FIELDS,
  placed,
  placeOf,
  resolveSlot,
  type Slot,
} from "./place.ts";
import {
  dupError,
  elsewhere,
  holds,
  missingField,
  orNone,
  type Run,
  type State,
  touch,
} from "./shared.ts";
import { ownOf, styleOf } from "./style.ts";
import { setType } from "./type.ts";

export const nodeSet: Run<"node.set"> = (s, op, i) => {
  const d = s.d;
  for (const [k, id] of op.ids.entries()) {
    const at = findNode(d, id);
    const where = placeOf(op, k, op.ids);
    const steps = stepsGiven(op);
    if (at === undefined) {
      if (op.label === undefined) return [missingField("label", i)];
      const type = op.type === undefined ? undefined : orNone(op.type);
      const n: NewNode = {
        id,
        label: op.label,
        type,
        sublabel: op.sublabel === undefined ? undefined : orNone(op.sublabel),
        size: op.size === undefined ? undefined : (orNone(op.size) as SizeStep | undefined),
        align: op.align === undefined ? undefined : orNone(op.align),
        ...(stepped(op)
          ? { ...given(op), from: op.from, ...steps }
          : { layer: op.layer, ...where }),
      };
      const errors = addNode(s, n, i);
      if (errors.length > 0) return errors;
      if (type !== undefined && !nodeKindOf(type)) {
        const typed = setType(d, findNode(d, id)?.node, type, NODE_KINDS, i);
        if (typed.length > 0) return typed;
      }
    } else {
      if (placed(op) || stepped(op) || op.layer !== undefined) {
        const move: NodePlace = stepped(op)
          ? { id, ...given(op), from: op.from, ...steps }
          : { id, layer: op.layer ?? at.layer?.id, ...where };
        if (!holds(s, (x) => moveNode(x, move, i))) return [elsewhere(id, "node", i)];
      }
      const errors = nodeFacts(s, at, op, i);
      if (errors.length > 0) return errors;
    }
    const node = findNode(d, id)?.node as DiagramNode;
    if (op.group !== undefined) {
      const group = orNone(op.group);
      if (group === undefined) {
        if (at?.node.group !== undefined) leaveGroup(s, [id]);
      } else {
        const errors = joinGroup(s, group, [id], i, "group", "id");
        if (errors.length > 0) return errors;
      }
    }
    if (op.lane !== undefined) {
      const errors = laneOf(s, id, op.lane, at?.node.lane, i);
      if (errors.length > 0) return errors;
    }
    if (op.column !== undefined) {
      const errors = columnOf(s, id, op.column, at?.node.column, i);
      if (errors.length > 0) return errors;
    }
    if (op.style !== undefined) {
      const errors = styleOf(s, node, id, op.style, i);
      if (errors.length > 0) return errors;
    }
    ownOf(s, "node", node, id, op);
    const sized = multiplesOf(s, node, op, i);
    if (sized.length > 0) return sized;
    if (op.like !== undefined) {
      const errors = follow(s, id, op.like, everyNode(d), (x) => unknownNode(d, x, i, "like"), i);
      if (errors.length > 0) return errors;
    }
  }
  return [];
};

/**
 * A node's multiples of its width and height (specs/decisions, "A node's width and height take a multiple of its
 * size"). A dot or a choice has one size, so it takes none, and a type that makes a node with one a dot is refused.
 */
function multiplesOf(s: State, n: DiagramNode, op: OpOf<"node.set">, i: number): OpError[] {
  const fixed = (field: string, found: string): OpError[] => [
    { code: "fixed-size", index: i, field, found, facts: { kind: n.kind, node: n.id } },
  ];
  for (const k of ["width", "height"] as const) {
    const v = op[k];
    if (v === undefined) continue;
    if (v === RESET) delete n[k];
    else if (FIXED_SIZE.has(n.kind)) return fixed(k, v);
    else n[k] = Number(v) as SizeMultiple;
    touch(s, n.id);
  }
  if (op.type !== undefined && FIXED_SIZE.has(n.kind)) {
    if (n.width !== undefined || n.height !== undefined) return fixed("type", op.type);
  }
  return [];
}

/** The facts `node --set` changes on a node that exists. */
function nodeFacts(s: State, at: Found, op: OpOf<"node.set">, i: number): OpError[] {
  const d = s.d;
  const n = at.node;
  const id = n.id;
  if (op.label !== undefined) {
    n.label = op.label;
    touch(s, id);
  }
  if (op.sublabel !== undefined) {
    if (op.sublabel === RESET) delete n.sublabel;
    else n.sublabel = op.sublabel;
    touch(s, id);
  }
  if (op.type !== undefined) {
    touch(s, id);
    const type = orNone(op.type);
    if (type === undefined) delete n.type;
    else if (nodeKindOf(type) !== undefined) {
      delete n.type;
      n.kind = type as NodeKind;
    } else {
      const errors = setType(d, n, type, NODE_KINDS, i);
      if (errors.length > 0) return errors;
    }
  }
  if (op.size !== undefined) {
    if (op.size === RESET) delete n.size;
    else n.size = op.size as SizeStep;
    touch(s, id);
  }
  if (op.align !== undefined) {
    const to = orNone(op.align);
    if (to === undefined) delete n.align;
    else {
      const layer = findNode(d, id)?.layer;
      if (layer === undefined) return [fromSteps(id, i, "align", to)];
      const e = checkAlign(d, layer.id, to, i);
      if (e) return [e];
      n.align = to;
    }
    touch(s, id);
  }
  return [];
}

export const nodeMove: Run<"node.move"> = (s, op, i) => {
  for (const [k, id] of op.ids.entries()) {
    const move: NodePlace = stepped(op)
      ? { id, ...given(op), from: op.from, ...stepsGiven(op) }
      : { id, layer: op.layer, ...placeOf(op, k, op.ids) };
    const errors = moveNode(s, move, i);
    if (errors.length > 0) return errors;
  }
  return [];
};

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

/**
 * The errors of placing node `id` by steps from `from` (specs/decisions, "Steps from another node"): that node
 * exists and does not step from `id`, through others or not; at least one step, and one way across and one way
 * down; and none of `others`, the options that would say where the node is too.
 */
function stepErrors(
  d: Diagram,
  id: string,
  from: string | undefined,
  steps: StepSet,
  others: string[],
  i: number,
): OpError[] {
  const errors: OpError[] = others.map((f) => ({
    code: "conflicting-position",
    index: i,
    field: `from,${f}`,
    found: `from,${f}`,
    facts: { max: 1 },
  }));
  if (from === undefined) errors.push(missingField("from", i));
  else if (!findNode(d, from)) errors.push(unknownNode(d, from, i, "from"));
  else {
    const chain = [from, ...stepChain(d, from)];
    const k = chain.indexOf(id);
    if (k >= 0) {
      errors.push({
        code: "step-cycle",
        index: i,
        field: "from",
        found: from,
        facts: { chain: [id, ...chain.slice(0, k + 1)] },
      });
    }
  }
  if (!STEP_KEYS.some((k) => steps[k] !== undefined)) {
    errors.push({
      code: "missing-field",
      index: i,
      field: "steps",
      found: "",
      facts: { allowed: [...STEP_KEYS] },
    });
  }
  for (const pair of [["down", "up"] as const, ["left", "right"] as const]) {
    if (steps[pair[0]] === undefined || steps[pair[1]] === undefined) continue;
    errors.push({
      code: "conflicting-position",
      index: i,
      field: pair.join(","),
      found: pair.join(","),
      facts: { max: 1 },
    });
  }
  return errors;
}

/** The options besides steps that say where a node is. */
function placeOptions(p: NodePlace & { align?: string | undefined }): string[] {
  const set: string[] = [];
  if (p.layer !== undefined) set.push("layer");
  if (p.first === true) set.push("first");
  if (p.last === true) set.push("last");
  if (p.before !== undefined) set.push("before");
  if (p.after !== undefined) set.push("after");
  if (p.align !== undefined) set.push("align");
  return set;
}

/** Sets a node's steps, replacing the ones it had; without `from`, takes them off. */
function setSteps(node: DiagramNode, from: string | undefined, steps: StepSet) {
  if (from === undefined) delete node.from;
  else node.from = from;
  for (const k of STEP_KEYS) {
    const v = steps[k];
    if (v === undefined) delete node[k];
    else node[k] = v;
  }
}

/** The steps a place gives, or a node's own when it gives none. */
function stepsOf(p: StepSet, own: StepSet): StepSet {
  const given = STEP_KEYS.some((k) => p[k] !== undefined) ? p : own;
  const out: StepSet = {};
  for (const k of STEP_KEYS) if (given[k] !== undefined) out[k] = given[k];
  return out;
}

const givesSteps = (p: NodePlace) =>
  p.from !== undefined || STEP_KEYS.some((k) => p[k] !== undefined);

function newNode(n: NewNode): DiagramNode {
  const node: DiagramNode = {
    id: n.id,
    label: n.label,
    kind: nodeKindOf(n.type) ?? DEFAULT_NODE_KIND,
  };
  if (n.size !== undefined) node.size = n.size;
  if (n.sublabel !== undefined) node.sublabel = n.sublabel;
  return node;
}

export function addNode(s: State, n: NewNode, i: number): OpError[] {
  const d = s.d;
  const errors: OpError[] = [];
  const dup = dupError(d, n.id, i);
  if (dup) errors.push(dup);
  if (givesSteps(n)) {
    const steps = stepsOf(n, {});
    errors.push(...stepErrors(d, n.id, n.from, steps, placeOptions(n), i));
    if (errors.length > 0) return errors;
    const node = newNode(n);
    setSteps(node, n.from, steps);
    d.nodes = [...(d.nodes ?? []), node];
    touch(s, n.id);
    return [];
  }
  if (n.layer === undefined) {
    return [
      ...errors,
      {
        code: "missing-field",
        index: i,
        field: "layer",
        found: "",
        facts: { allowed: ["layer", "from"] },
      },
    ];
  }
  const layer = d.layers.find((l) => l.id === n.layer);
  if (!layer) errors.push(unknownLayer(d, n.layer, i, "layer"));
  if (layer && n.align !== undefined) {
    const e = checkAlign(d, layer.id, n.align, i);
    if (e) errors.push(e);
  }
  let slot: Slot = { at: 0 };
  if (layer) {
    slot = resolveSlot(
      d,
      members(layer).map((id) => ({ id })),
      n,
      n.id,
      i,
      layer.id,
    );
    if ("error" in slot) errors.push(slot.error);
  }
  if (errors.length > 0 || !layer) return errors;
  const node = newNode(n);
  if (n.align !== undefined) node.align = n.align;
  if ("at" in slot) insertMember(d, layer, node, slot.at);
  touch(s, n.id);
  return [];
}

/** A move with steps: the node leaves its layer, or keeps its place in the list of such nodes (specs/decisions, "Steps from another node"). */
function moveStepped(s: State, p: NodePlace, at: Found, i: number): OpError[] {
  const d = s.d;
  const from = p.from ?? at.node.from;
  const steps = stepsOf(p, at.node);
  const errors = stepErrors(d, p.id, from, steps, placeOptions(p), i);
  // A fact that ties a node to a node in another layer or to a column goes first. A node in a group shares its
  // lane with the whole group, so the group around it all leaves the lane.
  const outer = groupChain(d, at.node.group).at(-1);
  for (const k of ["align", "column", "lane"] as const) {
    const v = at.node[k];
    if (v === undefined) continue;
    errors.push({
      code: "conflicting-position",
      index: i,
      field: `from,${k}`,
      found: v,
      facts: { node: p.id, ...(k === "lane" && outer !== undefined ? { group: outer } : {}) },
    });
  }
  if (errors.length > 0) return errors;
  if (at.layer !== undefined) {
    unlist(d, at);
    d.nodes = [...(d.nodes ?? []), at.node];
  }
  setSteps(at.node, from, steps);
  touch(s, p.id);
  return [];
}

export function moveNode(s: State, p: NodePlace, i: number): OpError[] {
  const d = s.d;
  const at = findNode(d, p.id);
  if (!at) return [unknownNode(d, p.id, i, "id")];
  if (givesSteps(p)) return moveStepped(s, p, at, i);
  // A node placed by steps has no layer to take a position in: --layer puts it back in one.
  if (p.layer === undefined && (!placed(p) || at.layer === undefined)) {
    return [
      at.layer === undefined
        ? missingPlace(i, { allowed: ["layer", "from"] }, "layer")
        : missingPlace(i, { allowed: ["layer", ...POSITION_FIELDS] }),
    ];
  }
  const target = p.layer === undefined ? at.layer : d.layers.find((l) => l.id === p.layer);
  if (!target) return [unknownLayer(d, p.layer as string, i, "layer")];
  const errors: OpError[] = [];
  if (target.id !== at.layer?.id) {
    const own = at.node.align;
    const ownLayer = own === undefined ? undefined : findNode(d, own)?.layer?.id;
    // An alignment holds only between layers: the one that would join the node to a node of its new layer goes first.
    if (ownLayer === target.id) {
      errors.push({
        code: "align-same-layer",
        index: i,
        field: "layer",
        found: target.id,
        facts: { node: own as string },
      });
    }
    const clash = target.nodes.find((n) => n.align === p.id);
    if (clash) {
      errors.push({
        code: "align-same-layer",
        index: i,
        field: "layer",
        found: target.id,
        facts: { node: clash.id },
      });
    }
  }
  const rest = members(target)
    .filter((id) => id !== p.id)
    .map((id) => ({ id }));
  // A node already in its layer, with no place given, stays where it is.
  const slot: Slot =
    target.id === at.layer?.id && !placed(p)
      ? { at: members(target).indexOf(p.id) }
      : resolveSlot(d, rest, p, p.id, i, target.id);
  if ("error" in slot) errors.push(slot.error);
  if (errors.length > 0) return errors;
  // The node leaves the members it stood among, then takes its slot among the rest.
  if (at.layer !== undefined && at.layer.order !== undefined) {
    at.layer.order = at.layer.order.filter((id) => id !== p.id);
  }
  unlist(d, at);
  setSteps(at.node, undefined, {});
  if ("at" in slot) insertMember(d, target, at.node, slot.at);
  touch(s, p.id);
  return [];
}

export function removeNode(s: State, id: string, i: number): OpError[] {
  const d = s.d;
  const at = findNode(d, id);
  if (!at) return [unknownNode(d, id, i, "id")];
  // A node others are placed from by steps stays while they are (specs/decisions, "Steps from another node").
  const users = steppedFrom(d, id);
  if (users.length > 0) {
    return [{ code: "step-anchor", index: i, field: "id", found: id, facts: { nodes: users } }];
  }
  unlist(d, at);
  touch(s, id);
  const gone = d.edges.filter((e) => e.from === id || e.to === id);
  d.edges = d.edges.filter((e) => e.from !== id && e.to !== id);
  touch(s, ...gone.map((e) => e.id));
  // An alignment to a removed node is dropped, and the node is reported.
  for (const l of d.layers) {
    for (const n of l.nodes) {
      if (n.align === id) {
        delete n.align;
        touch(s, n.id);
      }
    }
  }
  return [];
}

/** Nodes become one new node, at the first one's place, that keeps all their edges. */
export function mergeNodes(s: State, op: OpOf<"node.merge">, i: number): OpError[] {
  const d = s.d;
  const errors = missingNodes(d, op.nodes, i, "nodes");
  const twice = op.nodes.filter((id, k) => op.nodes.indexOf(id) !== k);
  if (twice.length > 0) {
    errors.push({
      code: "duplicate-id",
      index: i,
      field: "nodes",
      found: [...new Set(twice)].join(","),
      facts: { max: 1 },
    });
  }
  if (!op.nodes.includes(op.id)) {
    const dup = dupError(d, op.id, i);
    if (dup) errors.push(dup);
  }
  if (errors.length > 0) return errors;
  // The merged node takes the first part's place in its layer, so every part is in a layer (specs/decisions, "Steps from another node").
  for (const id of op.nodes) {
    if (findNode(d, id)?.layer === undefined) return [fromSteps(id, i, "nodes", id)];
  }
  const first = findNode(d, op.nodes[0] as string);
  if (!first) return [];
  const node: DiagramNode = {
    id: op.id,
    label: op.label,
    kind: nodeKindOf(op.type) ?? first.node.kind,
  };
  if (op.sublabel !== undefined) node.sublabel = op.sublabel;
  if (first.node.group !== undefined) node.group = first.node.group;
  if (first.node.lane !== undefined) node.lane = first.node.lane;
  first.list[first.index] = node;
  const merged = new Set(op.nodes);
  for (const id of op.nodes.slice(1)) {
    const at = findNode(d, id);
    if (at) at.list.splice(at.index, 1);
  }
  touch(s, op.id, ...op.nodes);
  // A node placed by steps from a merged node steps from the new one.
  for (const n of d.nodes ?? []) {
    if (n.from === undefined || !merged.has(n.from)) continue;
    n.from = op.id;
    touch(s, n.id);
  }
  // Alignments to a merged node are dropped, and the nodes reported.
  for (const l of d.layers) {
    for (const n of l.nodes) {
      if (n.align !== undefined && merged.has(n.align)) {
        delete n.align;
        touch(s, n.id);
      }
    }
  }
  // The new node keeps every edge of the merged ones. Edges between them go, and
  // edges that become the same (ends, kind, label and step) are kept once.
  const seen = new Set<string>();
  const kept: Edge[] = [];
  for (const e of d.edges) {
    const from = merged.has(e.from) ? op.id : e.from;
    const to = merged.has(e.to) ? op.id : e.to;
    if (from === op.id && to === op.id && (merged.has(e.from) || merged.has(e.to))) {
      touch(s, e.id);
      continue;
    }
    const key = `${from}\u0000${to}\u0000${e.kind}\u0000${e.label ?? ""}\u0000${e.step ?? ""}`;
    if (seen.has(key)) {
      touch(s, e.id);
      continue;
    }
    seen.add(key);
    if (from !== e.from || to !== e.to) {
      touch(s, e.id);
      kept.push({ ...e, from, to });
    } else kept.push(e);
  }
  d.edges = kept;
  return [];
}

type StepKey = (typeof STEP_KEYS)[number];
export type StepSet = Partial<Record<StepKey, number>>;

/** Where a node goes: a layer and a place in it, or steps from another node (specs/decisions, "Steps from another node"). */
export interface NodePlace extends Place, StepSet {
  id: string;
  layer?: string | undefined;
  from?: string | undefined;
}

/** A new node's facts. */
export interface NewNode extends NodePlace {
  label: string;
  type?: string | undefined;
  sublabel?: string | undefined;
  size?: SizeStep | undefined;
  align?: string | undefined;
}

/** The steps an operation gives, as numbers. */
export function stepsGiven(op: Partial<Record<StepKey, string>>): StepSet {
  const out: StepSet = {};
  for (const k of STEP_KEYS) {
    const v = op[k];
    if (v !== undefined) out[k] = Number(v);
  }
  return out;
}

export const stepped = (op: { from?: string } & Partial<Record<StepKey, string>>) =>
  op.from !== undefined || STEP_KEYS.some((k) => op[k] !== undefined);

export function nodeIds(d: Diagram): string[] {
  return everyNode(d).map((n) => n.id);
}

/** Where a node is: its layer, or none for a node placed by steps (specs/decisions, "Steps from another node"), and the list that holds it. */
export interface Found {
  layer?: Layer;
  list: DiagramNode[];
  index: number;
  node: DiagramNode;
}

export function findNode(d: Diagram, id: string): Found | undefined {
  for (const layer of d.layers) {
    const index = layer.nodes.findIndex((n) => n.id === id);
    const node = layer.nodes[index];
    if (node) return { layer, list: layer.nodes, index, node };
  }
  const list = d.nodes ?? [];
  const index = list.findIndex((n) => n.id === id);
  const node = list[index];
  return node ? { list, index, node } : undefined;
}

/** Takes a node out of the list that holds it; the steps list goes when it empties. */
export function unlist(d: Diagram, at: Found) {
  at.list.splice(at.index, 1);
  if (d.nodes !== undefined && d.nodes.length === 0) delete d.nodes;
}

/** A fact about where a node is, on a node placed by steps (specs/decisions, "Steps from another node"): it goes back to a layer first. */
export function fromSteps(id: string, i: number, field: string, found: string): OpError {
  return {
    code: "conflicting-position",
    index: i,
    field,
    found,
    facts: { node: id },
  };
}

export function unknownNode(d: Diagram, id: string, i: number, field: string): OpError {
  return {
    code: "unknown-node",
    index: i,
    field,
    found: id,
    facts: { near: closest(id, nodeIds(d)) },
  };
}

/** A type's built-in kind, when it names one. */
export function nodeKindOf(type: string | undefined): NodeKind | undefined {
  return (NODE_KINDS as readonly (string | undefined)[]).includes(type)
    ? (type as NodeKind)
    : undefined;
}

/** The errors for listed nodes that do not exist. */
export function missingNodes(
  d: Diagram,
  ids: readonly string[],
  i: number,
  field: string,
): OpError[] {
  return ids.filter((id) => !findNode(d, id)).map((id) => unknownNode(d, id, i, field));
}
