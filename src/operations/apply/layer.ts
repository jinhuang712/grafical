import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { RESET } from "../../objects/file/words.ts";
import { setLabel, takeLabel } from "../../objects/labels.ts";
import { among } from "../../objects/members.ts";
import type { DiagramNode } from "../../objects/nodes/node.ts";
import {
  emptyLayer,
  findNode,
  membersIn,
  nodesIn,
  orderIn,
  orderMembers,
  orderNodes,
} from "../../objects/places.ts";
import { LAYER_ATTRIBUTES, type Layer, type LayerLook } from "../../objects/regions/layer.ts";
import { cellTexts } from "../../objects/texts/text.ts";
import type { OpOf } from "../ops.ts";
import { unknownLayer, unknownNode } from "./find.ts";
import { laneOf } from "./lane.ts";
import { conflicting, givenPlaces, type Place, placed, placeOf } from "./place.ts";
import {
  dupError,
  elsewhere,
  firstRefusal,
  holds,
  missingField,
  optional,
  type Run,
  type State,
  touch,
} from "./shared.ts";
import { ownOf, styleOf } from "./style.ts";

/** Sets each layer `layer --set` names, and adds the ones that do not exist yet. */
export const layerSet: Run<"layer.set"> = (s, op, i) => {
  for (const [k, id] of op.ids.entries()) {
    const where = placeOf(op, k, op.ids);
    const was = s.d.layers.find((l) => l.id === id);
    const errors = firstRefusal([
      () =>
        was === undefined
          ? addLayer(s, { id, label: optional(op.label), place: where }, i)
          : changeLayer(s, op, { was, where }, i),
      () => layerLooks(s, op, { id, lane: was?.lane }, i),
    ]);
    if (errors.length > 0) return errors;
  }
  return [];
};

/** Refuses a place on `set` that a layer that exists does not hold, then sets its label, or none with `-`. */
function changeLayer(
  s: State,
  op: OpOf<"layer.set">,
  at: { was: Layer; where: Place },
  i: number,
): OpError[] {
  const { was, where } = at;
  if (placed(op) && !holds(s, (x) => moveLayer(x, was.id, where, i))) {
    return [elsewhere(was.id, "layer", i)];
  }
  if (op.label === undefined) return [];
  if (op.label === RESET) takeLabel(s.d, was.id);
  else setLabel(s.d, was.id, { text: op.label });
  touch(s, was.id);
  return [];
}

/** The look, lane, style and own attributes `layer --set` gives a layer; `lane` is the lane it had. */
function layerLooks(
  s: State,
  op: OpOf<"layer.set">,
  at: { id: string; lane: string | undefined },
  i: number,
): OpError[] {
  const { id } = at;
  const layer = s.d.layers.find((l) => l.id === id) as Layer;
  if (op.look !== undefined) {
    if (op.look === RESET) delete layer.look;
    else layer.look = op.look as LayerLook;
    touch(s, id);
  }
  return firstRefusal([
    () => LAYER_ATTRIBUTES.unknown({ lane: optional(op.lane) }, among(s.d), i),
    () => (op.lane === undefined ? [] : laneOf(s, id, op.lane, at.lane, i)),
    () => (op.style === undefined ? [] : styleOf(s, layer, id, op.style, i)),
    () => {
      ownOf(s, LAYER_ATTRIBUTES.own, layer, id, op);
      return [];
    },
  ]);
}

/** Adds a layer with its label at the place given, or last when the place names none. */
function addLayer(
  s: State,
  n: { id: string; label: string | undefined; place: Place },
  i: number,
): OpError[] {
  const d = s.d;
  const { id, label } = n;
  const errors: OpError[] = [];
  const dup = dupError(d, id, i);
  if (dup) errors.push(dup);
  const at = newLayerAt(d, n.place, i);
  if (typeof at !== "number") errors.push(at);
  if (typeof at !== "number" || errors.length > 0) return errors;
  const layer = emptyLayer(id);
  // A layer added inside a layer lane's span joins the lane, so that the lane stays whole.
  const above = d.layers[at - 1]?.lane;
  if (above !== undefined && above === d.layers[at]?.lane) layer.lane = above;
  d.layers.splice(at, 0, layer);
  if (label !== undefined) setLabel(d, id, { text: label });
  touch(s, id);
  return [];
}

/** Where a new layer goes: first, before another, after one, or last when the place names none. */
function newLayerAt(d: Diagram, place: Place, i: number): number | OpError {
  const before = place.first === true ? d.layers[0]?.id : place.before;
  const after = place.after;
  if (before !== undefined && after !== undefined) {
    return {
      code: "conflicting-position",
      index: i,
      field: "before,after",
      found: "before,after",
      facts: { max: 1 },
    };
  }
  const ref = before ?? after;
  if (ref === undefined) return d.layers.length;
  const idx = d.layers.findIndex((l) => l.id === ref);
  if (idx < 0) return unknownLayer(d, ref, i, before !== undefined ? "before" : "after");
  return before !== undefined ? idx : idx + 1;
}

/** Moves a layer to the place given: first, last, or before or after another. */
export function moveLayer(s: State, id: string, place: Place, i: number): OpError[] {
  const d = s.d;
  const from = d.layers.findIndex((l) => l.id === id);
  if (from < 0) return [unknownLayer(d, id, i, "id")];
  const set = givenPlaces(place);
  if (set.length > 1) return [conflicting(i, set)];
  if (set.length === 0) return [missingField("first,last,before,after", i)];
  const [layer] = d.layers.splice(from, 1) as [Layer];
  // The place is looked for among the other layers; a refused one puts the layer back where it was.
  const at = movedLayerAt(d, id, place, i);
  if (typeof at !== "number") {
    d.layers.splice(from, 0, layer);
    return [at];
  }
  d.layers.splice(at, 0, layer);
  touch(s, id);
  return [];
}

/** Where a moved layer goes among the others: first, last, or before or after another than itself. */
function movedLayerAt(d: Diagram, id: string, place: Place, i: number): number | OpError {
  const ref = place.before ?? place.after;
  if (ref === undefined) return place.first === true ? 0 : d.layers.length;
  const field = place.before !== undefined ? "before" : "after";
  if (ref === id) {
    return { code: "bad-reference", index: i, field, found: ref, facts: { layer: id } };
  }
  const k = d.layers.findIndex((l) => l.id === ref);
  if (k < 0) return unknownLayer(d, ref, i, field);
  return place.before !== undefined ? k : k + 1;
}

/** Removes a layer that holds no node and no text, and the edges that end at it. */
export function removeLayer(s: State, id: string, i: number): OpError[] {
  const d = s.d;
  const k = d.layers.findIndex((l) => l.id === id);
  const layer = d.layers[k];
  if (layer === undefined) return [unknownLayer(d, id, i, "id")];
  // A text that sits in the layer holds it as a node does (specs/decisions, "A text is the picture's own words, and a note is words about one object").
  const texts = cellTexts(d.texts, id).map((x) => x.id);
  const nodes = nodesIn(d, layer);
  if (nodes.length + texts.length > 0) {
    return [
      {
        code: "layer-not-empty",
        index: i,
        field: "id",
        found: id,
        facts: {
          count: nodes.length + texts.length,
          max: 0,
          nodes: nodes.map((n) => n.id),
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

/** The fewest nodes a layer can split from: one stays and one goes. */
const SPLIT_MIN = 2;

/** Moves a layer's nodes from `from` on, or its second half, into a new layer below it (specs/decisions, "Curation stays with the agent"). */
export function splitLayer(s: State, op: OpOf<"layer.split">, i: number): OpError[] {
  const d = s.d;
  const k = d.layers.findIndex((l) => l.id === op.id);
  const layer = d.layers[k];
  if (layer === undefined) return [unknownLayer(d, op.id, i, "id")];
  const dup = dupError(d, op.into, i);
  if (dup) return [{ ...dup, field: "into" }];
  const at = splitAt(d, layer, op, i);
  if (typeof at !== "number") return [at];
  // The texts that stood among the moved nodes go with them.
  const ids = membersIn(d, layer);
  const nodes = nodesIn(d, layer);
  const tail = ids.slice(ids.indexOf((nodes[at] as DiagramNode).id));
  const moved = nodes.slice(at);
  orderNodes(d, layer, nodes.slice(0, at));
  const into = emptyLayer(op.into);
  d.layers.splice(k + 1, 0, into);
  if (op.label !== undefined) setLabel(d, into.id, { text: op.label });
  orderNodes(d, into, moved);
  carryTexts(s, layer, into, tail);
  if (orderIn(d, layer) !== undefined) {
    orderMembers(
      d,
      layer,
      ids.filter((id) => !tail.includes(id)),
    );
  }
  if (layer.lane !== undefined) into.lane = layer.lane;
  touch(s, op.into, ...moved.map((n) => n.id));
  return [];
}

/** Moves the texts of `layer` among the members `tail` into the new layer `into`, which then keeps their order. */
function carryTexts(s: State, layer: Layer, into: Layer, tail: string[]): void {
  for (const x of s.d.texts ?? []) {
    if (x.layer !== layer.id || !tail.includes(x.id)) continue;
    x.layer = into.id;
    orderMembers(s.d, into, tail);
    touch(s, x.id);
  }
}

/**
 * Where a split starts: at `from`, or at the second half. A layer of one node cannot split, and `from` must be a node
 * of the layer other than its first.
 */
function splitAt(d: Diagram, layer: Layer, op: OpOf<"layer.split">, i: number): number | OpError {
  const nodes = nodesIn(d, layer).map((n) => n.id);
  if (nodes.length < SPLIT_MIN) {
    return {
      code: "layer-too-small",
      index: i,
      field: "id",
      found: op.id,
      facts: { count: nodes.length, min: SPLIT_MIN, nodes },
    };
  }
  if (op.from === undefined) return Math.ceil(nodes.length / 2);
  const at = nodes.indexOf(op.from);
  if (at < 0) {
    if (!findNode(d, op.from)) return unknownNode(d, op.from, i, "from");
    return {
      code: "not-in-layer",
      index: i,
      field: "from",
      found: op.from,
      facts: { layer: op.id, nodes },
    };
  }
  if (at === 0) {
    return {
      code: "bad-reference",
      index: i,
      field: "from",
      found: op.from,
      facts: { layer: op.id, allowed: nodes.slice(1) },
    };
  }
  return at;
}
