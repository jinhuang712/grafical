import type { OpError } from "../../errors.ts";
import { orderByColumns } from "../objects/column.ts";
import type { Diagram } from "../objects/diagram.ts";
import type { Edge } from "../objects/edge.ts";
import type { Group } from "../objects/group.ts";
import { groupChain, groupNodes, inGroup } from "../objects/group.ts";
import type { Lane } from "../objects/lane.ts";
import { laneRun, orderByLanes } from "../objects/lane.ts";
import type { Layer } from "../objects/layer.ts";
import { insertMember, members } from "../objects/layer.ts";
import {
  DEFAULT_NODE_KIND,
  type DiagramNode,
  STEP_KEYS,
  stepChain,
  steppedFrom,
} from "../objects/node.ts";
import { cellTexts } from "../objects/text.ts";
import type { OpOf } from "../ops.ts";
import {
  conflicting,
  dupError,
  type Found,
  findNode,
  fromSteps,
  givenPlaces,
  missingField,
  missingNodes,
  missingPlace,
  type NewNode,
  type NodePlace,
  nodeKindOf,
  oneOfPlaces,
  type Place,
  POSITION_FIELDS,
  placed,
  type State,
  type StepSet,
  touch,
  unknownGroup,
  unknownLane,
  unknownLayer,
  unknownNode,
  unlist,
  unusedKind,
} from "./shared.ts";

// --- Layers and nodes ---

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

export type Slot = { at: number } | { error: OpError };

/**
 * Where in `list` the place puts a node. `self` is not in `list`. A place is required unless the layer is empty:
 * the agent states the order, and the engine never picks it (specs/decisions, "The agent states every order").
 */
export function resolveSlot(
  d: Diagram,
  list: { id: string }[],
  pos: Place,
  self: string,
  i: number,
  layerId: string,
  noun: "node" | "text" = "node",
): Slot {
  const set: string[] = [];
  if (pos.first === true) set.push("first");
  if (pos.last === true) set.push("last");
  if (pos.before !== undefined) set.push("before");
  if (pos.after !== undefined) set.push("after");
  if (set.length === 0 && list.length === 0) return { at: 0 };
  const refused = oneOfPlaces(set, i, () => ({
    layer: layerId,
    nodes: list.map((n) => n.id),
    allowed: [...POSITION_FIELDS],
  }));
  if (refused !== undefined) return { error: refused };
  if (pos.first === true) return { at: 0 };
  if (pos.last === true) return { at: list.length };
  const field = pos.before !== undefined ? "before" : "after";
  const ref = (pos.before ?? pos.after) as string;
  if (ref === self) {
    return {
      error: { code: "bad-reference", index: i, field, found: ref, facts: { [noun]: self } },
    };
  }
  const idx = list.findIndex((n) => n.id === ref);
  if (idx < 0) {
    if (findNode(d, ref) || (d.texts ?? []).some((x) => x.id === ref)) {
      return {
        error: {
          code: "not-in-layer",
          index: i,
          field,
          found: ref,
          facts: { layer: layerId, nodes: list.map((n) => n.id) },
        },
      };
    }
    return { error: unknownNode(d, ref, i, field) };
  }
  return { at: pos.before !== undefined ? idx : idx + 1 };
}

export function addLayer(
  s: State,
  id: string,
  label: string | undefined,
  place: Place,
  i: number,
): OpError[] {
  const d = s.d;
  const errors: OpError[] = [];
  const dup = dupError(d, id, i);
  if (dup) errors.push(dup);
  // A layer goes first, before another, after one, or last when the place names none.
  const before = place.first === true ? d.layers[0]?.id : place.before;
  const after = place.after;
  if (before !== undefined && after !== undefined) {
    errors.push({
      code: "conflicting-position",
      index: i,
      field: "before,after",
      found: "before,after",
      facts: { max: 1 },
    });
  }
  let at = d.layers.length;
  const ref = before ?? after;
  if (ref !== undefined && !(before !== undefined && after !== undefined)) {
    const idx = d.layers.findIndex((l) => l.id === ref);
    if (idx < 0) errors.push(unknownLayer(d, ref, i, before !== undefined ? "before" : "after"));
    else at = before !== undefined ? idx : idx + 1;
  }
  if (errors.length > 0) return errors;
  const layer: Layer = { id, ...(label === undefined ? {} : { label }), nodes: [] };
  // A layer added inside a layer lane's span joins the lane, so that the lane stays whole.
  const above = d.layers[at - 1]?.lane;
  if (above !== undefined && above === d.layers[at]?.lane) layer.lane = above;
  d.layers.splice(at, 0, layer);
  touch(s, id);
  return [];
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

export function moveLayer(s: State, id: string, place: Place, i: number): OpError[] {
  const d = s.d;
  const from = d.layers.findIndex((l) => l.id === id);
  if (from < 0) return [unknownLayer(d, id, i, "id")];
  const set = givenPlaces(place);
  if (set.length !== 1) {
    if (set.length > 1) return [conflicting(i, set)];
    return [missingField("first,last,before,after", i)];
  }
  const [layer] = d.layers.splice(from, 1) as [Layer];
  let at = place.first === true ? 0 : d.layers.length;
  const ref = place.before ?? place.after;
  if (ref !== undefined) {
    const field = place.before !== undefined ? "before" : "after";
    if (ref === id) {
      d.layers.splice(from, 0, layer);
      return [{ code: "bad-reference", index: i, field, found: ref, facts: { layer: id } }];
    }
    const k = d.layers.findIndex((l) => l.id === ref);
    if (k < 0) {
      d.layers.splice(from, 0, layer);
      return [unknownLayer(d, ref, i, field)];
    }
    at = place.before !== undefined ? k : k + 1;
  }
  d.layers.splice(at, 0, layer);
  touch(s, id);
  return [];
}

export function removeLayer(s: State, id: string, i: number): OpError[] {
  const d = s.d;
  const k = d.layers.findIndex((l) => l.id === id);
  const layer = d.layers[k];
  if (layer === undefined) return [unknownLayer(d, id, i, "id")];
  // A text that sits in the layer holds it as a node does (specs/decisions, "A text sits in a cell, at a side of the picture or at its foot").
  const texts = cellTexts(d, id).map((x) => x.id);
  if (layer.nodes.length + texts.length > 0) {
    return [
      {
        code: "layer-not-empty",
        index: i,
        field: "id",
        found: id,
        facts: {
          count: layer.nodes.length + texts.length,
          max: 0,
          nodes: layer.nodes.map((n) => n.id),
          ...(texts.length === 0 ? {} : { texts }),
        },
      },
    ];
  }
  d.layers.splice(k, 1);
  touch(s, id);
  const gone = d.edges.filter((e) => e.from === id || e.to === id);
  d.edges = d.edges.filter((e) => e.from !== id && e.to !== id);
  touch(s, ...gone.map((e) => e.id));
  return [];
}

/** Moves a layer's nodes from `from` on, or its second half, into a new layer below it (specs/decisions, "Curation stays with the agent"). */
export function splitLayer(s: State, op: OpOf<"layer.split">, i: number): OpError[] {
  const d = s.d;
  const k = d.layers.findIndex((l) => l.id === op.id);
  const layer = d.layers[k];
  if (layer === undefined) return [unknownLayer(d, op.id, i, "id")];
  const dup = dupError(d, op.into, i);
  if (dup) return [{ ...dup, field: "into" }];
  if (layer.nodes.length < 2) {
    return [
      {
        code: "layer-too-small",
        index: i,
        field: "id",
        found: op.id,
        facts: { count: layer.nodes.length, min: 2, nodes: layer.nodes.map((n) => n.id) },
      },
    ];
  }
  let at = Math.ceil(layer.nodes.length / 2);
  if (op.from !== undefined) {
    at = layer.nodes.findIndex((n) => n.id === op.from);
    if (at < 0) {
      if (!findNode(d, op.from)) return [unknownNode(d, op.from, i, "from")];
      return [
        {
          code: "not-in-layer",
          index: i,
          field: "from",
          found: op.from,
          facts: { layer: op.id, nodes: layer.nodes.map((n) => n.id) },
        },
      ];
    }
    if (at === 0) {
      return [
        {
          code: "bad-reference",
          index: i,
          field: "from",
          found: op.from,
          facts: { layer: op.id, allowed: layer.nodes.slice(1).map((n) => n.id) },
        },
      ];
    }
  }
  // The texts that stood among the moved nodes go with them.
  const ids = members(layer);
  const tail = ids.slice(ids.indexOf((layer.nodes[at] as DiagramNode).id));
  const moved = layer.nodes.splice(at);
  const into: Layer = {
    id: op.into,
    ...(op.label === undefined ? {} : { label: op.label }),
    nodes: moved,
  };
  for (const x of d.texts ?? []) {
    if (x.layer !== op.id || !tail.includes(x.id)) continue;
    x.layer = op.into;
    into.order = tail;
    touch(s, x.id);
  }
  if (layer.order !== undefined) layer.order = ids.filter((id) => !tail.includes(id));
  if (layer.lane !== undefined) into.lane = layer.lane;
  d.layers.splice(k + 1, 0, into);
  touch(s, op.into, ...moved.map((n) => n.id));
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

/** The place a move gives: exactly one of first, last, before and after. */
export function onePlace(op: Place, i: number): OpError[] {
  const set = givenPlaces(op);
  if (set.length > 1) return [conflicting(i, set)];
  if (set.length === 0) return [missingField("first,last,before,after", i)];
  return [];
}

/**
 * Where a block of a layer's members goes among the rest: before the first or after the last of those `anchor` takes,
 * or first or last among those `scope` takes, or where the block stood when the place names none of the rest.
 */
function blockAt<T>(
  all: readonly T[],
  block: readonly T[],
  rest: readonly T[],
  op: Place,
  anchor: ((x: T) => boolean) | undefined,
  scope: (x: T) => boolean,
): number {
  const stood = all.findIndex((x) => block.includes(x));
  const named = anchor ?? scope;
  if (!rest.some(named)) return stood;
  if (op.first === true || op.before !== undefined) return rest.findIndex(named);
  return rest.findLastIndex(named) + 1;
}

/**
 * Puts groups, each with its inner groups, as one block in the order given: before or after another group, or first or
 * last among the groups and nodes beside them, in every layer they span (specs/decisions, "Every region that has an
 * order moves by the same four places").
 */
export function moveGroups(s: State, op: OpOf<"group.move">, i: number): OpError[] {
  const d = s.d;
  const groups = d.groups ?? [];
  const placeErrors = onePlace(op, i);
  if (placeErrors.length > 0) return placeErrors;
  for (const id of op.ids) {
    if (!groups.some((g) => g.id === id)) return [unknownGroup(d, id, i, "id")];
  }
  const ref = op.before ?? op.after;
  const field = op.before !== undefined ? "before" : "after";
  if (ref !== undefined && !groups.some((g) => g.id === ref))
    return [unknownGroup(d, ref, i, field)];
  const spans = (id: string) => (l: Layer) => l.nodes.some((n) => inGroup(d, n, id));
  // A group's borders are its own and its inner groups' (specs/decisions, "Every layered diagram type"), so a group
  // cannot go beside itself or a group around or inside it, and no group of one move holds another.
  for (const [k, id] of op.ids.entries()) {
    const held = op.ids.find((x, m) => m !== k && (x === id || groupChain(d, id).includes(x)));
    if (held !== undefined) {
      return [{ code: "bad-reference", index: i, field: "id", found: held, facts: { group: id } }];
    }
    if (ref === undefined) continue;
    if (groupChain(d, id).includes(ref) || groupChain(d, ref).includes(id)) {
      return [{ code: "bad-reference", index: i, field, found: ref, facts: { group: id } }];
    }
    if (!d.layers.some((l) => spans(id)(l) && spans(ref)(l))) {
      return [{ code: "no-shared-layer", index: i, field, found: ref, facts: { group: id } }];
    }
  }
  // First and last are among what lies in the same group: the group around the moved ones, or the whole layer.
  const around = groups.find((g) => g.id === op.ids[0])?.in;
  const stray = op.ids.find((id) => groups.find((g) => g.id === id)?.in !== around);
  if (ref === undefined && stray !== undefined) {
    return [
      { code: "bad-reference", index: i, field: "id", found: stray, facts: { group: stray } },
    ];
  }
  const scope = (n: DiagramNode) => around === undefined || inGroup(d, n, around);
  const anchor = ref === undefined ? undefined : (n: DiagramNode) => inGroup(d, n, ref);
  for (const l of d.layers) {
    const block = op.ids.flatMap((id) => l.nodes.filter((n) => inGroup(d, n, id)));
    if (block.length === 0) continue;
    const rest = l.nodes.filter((n) => !block.includes(n));
    const at = blockAt(l.nodes, block, rest, op, anchor, scope);
    const next = [...rest.slice(0, at), ...block, ...rest.slice(at)];
    if (next.some((n, k) => n !== l.nodes[k])) touch(s, ...block.map((n) => n.id));
    l.nodes = next;
  }
  return [];
}

/**
 * Puts lanes in the order given: first or last, or before or after another lane. Lanes that run as columns order every
 * layer by it, and the layers of lanes that run as layers move with their lane as one block (specs/decisions, "Every
 * region that has an order moves by the same four places").
 */
export function moveLanes(s: State, op: OpOf<"lane.move">, i: number): OpError[] {
  const d = s.d;
  const lanes = d.lanes ?? [];
  const placeErrors = onePlace(op, i);
  if (placeErrors.length > 0) return placeErrors;
  for (const id of op.ids) {
    if (!lanes.some((x) => x.id === id)) return [unknownLane(d, id, i, "id")];
  }
  for (const [k, id] of op.ids.entries()) {
    if (op.ids.indexOf(id) !== k) {
      return [{ code: "bad-reference", index: i, field: "id", found: id, facts: { lane: id } }];
    }
  }
  const ref = op.before ?? op.after;
  const field = op.before !== undefined ? "before" : "after";
  if (ref !== undefined) {
    if (op.ids.includes(ref)) {
      return [{ code: "bad-reference", index: i, field, found: ref, facts: { lane: ref } }];
    }
    if (!lanes.some((x) => x.id === ref)) return [unknownLane(d, ref, i, field)];
  }
  const moved = op.ids.map((id) => lanes.find((x) => x.id === id) as Lane);
  const others = lanes.filter((x) => !op.ids.includes(x.id));
  const at = blockAt(
    lanes,
    moved,
    others,
    op,
    ref === undefined ? undefined : (x) => x.id === ref,
    () => true,
  );
  const next = [...others.slice(0, at), ...moved, ...others.slice(at)];
  if (next.some((x, k) => x !== lanes[k])) {
    d.lanes = next;
    touch(s, ...op.ids);
  }
  if (laneRun(d) !== "layers") return [];
  const block = op.ids.flatMap((id) => d.layers.filter((l) => l.lane === id));
  if (block.length === 0) return [];
  const rest = d.layers.filter((l) => !block.includes(l));
  const layerAt = blockAt(
    d.layers,
    block,
    rest,
    op,
    ref === undefined ? undefined : (l) => l.lane === ref,
    (l) => l.lane !== undefined,
  );
  const layers = [...rest.slice(0, layerAt), ...block, ...rest.slice(layerAt)];
  if (layers.some((l, k) => l !== d.layers[k])) {
    d.layers = layers;
    touch(s, ...block.map((l) => l.id));
  }
  return [];
}

/**
 * Copies a group, the groups inside it, its nodes and the edges between them, and with `outside` its edges to
 * everything else (specs/decisions, "A group copy holds its inside"). Each copied node joins its original's layer,
 * before or after the other group's borders there, as group.move puts them (specs/decisions, "The agent states every
 * order").
 */
export function copyGroup(s: State, op: OpOf<"group.copy">, i: number): OpError[] {
  const d = s.d;
  const groups = d.groups ?? [];
  const g = groups.find((x) => x.id === op.id);
  if (!g) return [unknownGroup(d, op.id, i, "id")];
  const inner = groups.filter((x) => x.id !== g.id && groupChain(d, x.id).includes(g.id));
  const groupMembers = groupNodes(d, g.id);
  const copyOf = new Map<string, string>([[g.id, op.into]]);
  for (const x of [...inner, ...groupMembers]) copyOf.set(x.id, `${x.id}${op.suffix}`);
  const mapped = (id: string) => copyOf.get(id) ?? id;
  const hosts = d.layers.filter((l) => l.nodes.some((n) => copyOf.has(n.id)));
  // The groups with a node in every layer of the copy, but those it would split.
  const sharing = groups
    .filter((x) => !inner.includes(x))
    .filter((x) => hosts.every((l) => l.nodes.some((n) => inGroup(d, n, x.id))))
    .map((x) => x.id);
  const set = (["before", "after"] as const).filter((k) => op[k] !== undefined);
  // The groups it may sit before or after.
  const refused = oneOfPlaces(set, i, () => ({ allowed: sharing }));
  if (refused !== undefined) return [refused];
  const field = set[0] as "before" | "after";
  const other = op[field] as string;
  if (!groups.some((x) => x.id === other)) return [unknownGroup(d, other, i, field)];
  // An alignment or a step to a node outside the group cannot hold for the node and its copy at once.
  const errors: OpError[] = [];
  for (const n of groupMembers) {
    for (const key of ["align", "from"] as const) {
      const to = n[key];
      if (to === undefined || copyOf.has(to)) continue;
      errors.push({
        code: "copy-conflict",
        index: i,
        field: key,
        found: to,
        facts: { node: n.id },
      });
    }
  }
  if (errors.length > 0) return errors;
  const inside = (end: string) => copyOf.has(end);
  const copiedEdges = d.edges.filter((e) =>
    op.outside === true ? inside(e.from) || inside(e.to) : inside(e.from) && inside(e.to),
  );
  const copies: Edge[] = copiedEdges.map((e) => {
    const from = mapped(e.from);
    const to = mapped(e.to);
    // A copied edge's id is its original's with the suffix, as every id the copy makes.
    return { ...structuredClone(e), id: `${e.id}${op.suffix}`, from, to };
  });
  const made = [
    op.into,
    ...inner.map((x) => mapped(x.id)),
    ...groupMembers.map((n) => mapped(n.id)),
  ];
  const seen = new Set<string>();
  for (const [k, id] of [...made, ...copies.map((e) => e.id)].entries()) {
    const kind = unusedKind(d, id);
    if (kind === undefined && !seen.has(id)) {
      seen.add(id);
      continue;
    }
    const is = kind === undefined ? {} : { is: kind };
    errors.push({
      code: "duplicate-id",
      index: i,
      field: k === 0 ? "into" : "suffix",
      found: id,
      facts: is,
    });
  }
  if (errors.length > 0) return errors;
  const unshared = hosts.find((l) => !l.nodes.some((n) => inGroup(d, n, other)));
  if (unshared !== undefined) {
    return [
      {
        code: "no-shared-layer",
        index: i,
        field,
        found: other,
        facts: { allowed: sharing, layer: unshared.id, group: g.id },
      },
    ];
  }
  const copyNode = (n: DiagramNode): DiagramNode => {
    const c = structuredClone(n);
    c.id = mapped(n.id);
    if (n.group !== undefined) c.group = mapped(n.group);
    if (n.align !== undefined) c.align = mapped(n.align);
    if (n.from !== undefined) c.from = mapped(n.from);
    return c;
  };
  for (const l of hosts) {
    const theirs = (n: DiagramNode) => inGroup(d, n, other);
    const at = field === "before" ? l.nodes.findIndex(theirs) : l.nodes.findLastIndex(theirs) + 1;
    l.nodes.splice(at, 0, ...l.nodes.filter((n) => copyOf.has(n.id)).map(copyNode));
  }
  const steppedNodes = (d.nodes ?? []).filter((n) => copyOf.has(n.id));
  if (steppedNodes.length > 0) d.nodes = [...(d.nodes ?? []), ...steppedNodes.map(copyNode)];
  const top: Group = { id: op.into, label: op.label };
  if (g.sublabel !== undefined) top.sublabel = g.sublabel;
  if (g.in !== undefined) top.in = g.in;
  if (g.titleAt !== undefined) top.titleAt = g.titleAt;
  if (g.kind !== undefined) top.kind = g.kind;
  if (g.type !== undefined) top.type = g.type;
  const nested = inner.map((x) => ({ ...x, id: mapped(x.id), in: mapped(x.in as string) }));
  d.groups = [...groups, top, ...nested];
  d.edges.push(...copies);
  // The copies keep their originals' lanes and columns. A place that their order would move is refused, not moved.
  const probe = structuredClone(d);
  const moved = new Set([...orderByLanes(probe), ...orderByColumns(probe)]);
  const key = laneRun(d) === "columns" ? "lane" : "column";
  const away = groupMembers.filter((n) => moved.has(mapped(n.id)));
  // The node whose own lane or column moves it, or else the first one moved.
  const original = away.find((n) => n[key] !== undefined) ?? away[0];
  if (original !== undefined) {
    return [
      {
        code: "copy-conflict",
        index: i,
        field: key,
        found: original[key] ?? "",
        facts: { node: original.id },
      },
    ];
  }
  touch(s, ...made, ...copies.map((e) => e.id));
  return [];
}
