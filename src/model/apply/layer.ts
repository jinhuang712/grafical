import type { OpError } from "../../errors.ts";
import { RESET } from "../file/words.ts";
import type { Diagram } from "../objects/diagram.ts";
import { type Layer, type LayerLook, members } from "../objects/layer.ts";
import type { DiagramNode } from "../objects/node.ts";
import { cellTexts } from "../objects/text.ts";
import type { OpOf } from "../ops.ts";
import { findNode, unknownLayer, unknownNode } from "./find.ts";
import { laneOf } from "./lane.ts";
import { conflicting, givenPlaces, type Place, placed, placeOf } from "./place.ts";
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

export const layerSet: Run<"layer.set"> = (s, op, i) => {
  const d = s.d;
  for (const [k, id] of op.ids.entries()) {
    const where = placeOf(op, k, op.ids);
    const was = d.layers.find((l) => l.id === id);
    if (was === undefined) {
      const errors = addLayer(
        s,
        id,
        op.label === undefined ? undefined : orNone(op.label),
        where,
        i,
      );
      if (errors.length > 0) return errors;
    } else {
      if (placed(op) && !holds(s, (x) => moveLayer(x, id, where, i))) {
        return [elsewhere(id, "layer", i)];
      }
      if (op.label !== undefined) {
        if (op.label === RESET) {
          delete was.label;
          delete was.labelAt;
        } else was.label = op.label;
        touch(s, id);
      }
    }
    const layer = d.layers.find((l) => l.id === id) as Layer;
    if (op.look !== undefined) {
      if (op.look === RESET) delete layer.look;
      else layer.look = op.look as LayerLook;
      touch(s, id);
    }
    if (op.lane !== undefined) {
      const errors = laneOf(s, id, op.lane, was?.lane, i);
      if (errors.length > 0) return errors;
    }
    if (op.style !== undefined) {
      const errors = styleOf(s, layer, id, op.style, i);
      if (errors.length > 0) return errors;
    }
    ownOf(s, "layer", layer, id, op);
  }
  return [];
};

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
  // A text that sits in the layer holds it as a node does (specs/decisions, "A text is the picture's own words, and a note is words about one object").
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
  const ids = members(layer);
  const tail = ids.slice(ids.indexOf((layer.nodes[at] as DiagramNode).id));
  const moved = layer.nodes.splice(at);
  const into: Layer = {
    id: op.into,
    ...(op.label === undefined ? {} : { label: op.label }),
    nodes: moved,
  };
  carryTexts(s, layer, into, tail);
  if (layer.order !== undefined) layer.order = ids.filter((id) => !tail.includes(id));
  if (layer.lane !== undefined) into.lane = layer.lane;
  d.layers.splice(k + 1, 0, into);
  touch(s, op.into, ...moved.map((n) => n.id));
  return [];
}

/** Moves the texts of `layer` among the members `tail` into the new layer `into`, which then keeps their order. */
function carryTexts(s: State, layer: Layer, into: Layer, tail: string[]): void {
  for (const x of s.d.texts ?? []) {
    if (x.layer !== layer.id || !tail.includes(x.id)) continue;
    x.layer = into.id;
    into.order = tail;
    touch(s, x.id);
  }
}

/**
 * Where a split starts: at `from`, or at the second half. A layer of one node cannot split, and `from` must be a node
 * of the layer other than its first.
 */
function splitAt(d: Diagram, layer: Layer, op: OpOf<"layer.split">, i: number): number | OpError {
  const nodes = layer.nodes.map((n) => n.id);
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
