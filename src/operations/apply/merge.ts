// Nodes merge into one new node that keeps their edges, and what pointed at them points at it.

import type { OpError } from "../../core/errors.ts";
import { builtInType } from "../../objects/classes/type.ts";
import type { Diagram } from "../../objects/diagram.ts";
import type { Edge } from "../../objects/edges/edge.ts";
import { labelsOf } from "../../objects/labels.ts";
import { takeMarks } from "../../objects/marks.ts";
import type { DiagramNode } from "../../objects/nodes/node.ts";
import {
  type Found,
  findNode,
  freeNodes,
  nodesIn,
  orderNodes,
  takeNode,
} from "../../objects/places.ts";
import type { Paint } from "../../theme/paint.ts";
import type { OpOf } from "../ops.ts";
import { missingNodes, paintOf } from "./find.ts";
import { nodeKindOf } from "./node-place.ts";
import { dupError, fromSteps, type State, touch } from "./shared.ts";

/** Nodes become one new node, at the first one's place, that keeps all their edges. */
export function mergeNodes(s: State, op: OpOf<"node.merge">, i: number): OpError[] {
  const d = s.d;
  const errors = mergeErrors(d, op, i);
  if (errors.length > 0) return errors;
  // The merged node takes the first part's place in its layer, so every part is in a layer (specs/decisions, "Steps from another node").
  for (const id of op.nodes) {
    if (findNode(d, id)?.layer === undefined) return [fromSteps(id, i, "nodes", id)];
  }
  const first = findNode(d, op.nodes[0] as string);
  if (first?.layer === undefined) return [];
  const node = mergedNode(first, op, { P: paintOf(s), types: d.types });
  const layer = first.layer;
  orderNodes(
    d,
    layer,
    nodesIn(d, layer).map((n) => (n === first.node ? node : n)),
  );
  const merged = new Set(op.nodes);
  for (const id of op.nodes.slice(1)) takeNode(d, id);
  // The new node holds none of the marks of the parts, even when it takes the id of one.
  takeMarks(d, op.id);
  touch(s, op.id, ...op.nodes);
  anchorAtMerged(s, merged, op.id);
  dropAligns(s, merged);
  mergeEdges(s, merged, op.id);
  return [];
}

/** The refusals of a merge: parts the diagram lacks, a part named twice, or a new id another object has. */
function mergeErrors(d: Diagram, op: OpOf<"node.merge">, i: number): OpError[] {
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
  return errors;
}

/**
 * The new node of a merge: its own facts, and where it gives none the built-in type the first part's type starts
 * from, and the first part's group and lane.
 */
function mergedNode(
  first: Found,
  op: OpOf<"node.merge">,
  of: { P: Paint; types: Diagram["types"] },
): DiagramNode {
  const node: DiagramNode = {
    id: op.id,
    text: op.label,
    type: nodeKindOf(of.P, op.type) ?? builtInType(of.types, first.node.type),
  };
  if (op.sublabel !== undefined) node.sublabel = op.sublabel;
  if (first.node.group !== undefined) node.group = first.node.group;
  if (first.node.lane !== undefined) node.lane = first.node.lane;
  return node;
}

/** A node placed by steps from a merged node steps from the new one `id`, and a node attached to one is attached to it. */
function anchorAtMerged(s: State, merged: ReadonlySet<string>, id: string) {
  for (const n of freeNodes(s.d)) {
    if (n.from !== undefined && merged.has(n.from)) n.from = id;
    else if (n.attach !== undefined && merged.has(n.attach)) n.attach = id;
    else continue;
    touch(s, n.id);
  }
}

/** Alignments to the nodes `gone` are dropped, and the nodes that had them reported. */
export function dropAligns(s: State, gone: ReadonlySet<string>) {
  for (const l of s.d.layers) {
    for (const n of nodesIn(s.d, l)) {
      if (n.align === undefined || !gone.has(n.align)) continue;
      delete n.align;
      touch(s, n.id);
    }
  }
}

/**
 * The new node `id` keeps every edge of the merged ones. Edges between them go, and edges that become the same (ends,
 * kind, label and step) are kept once.
 */
function mergeEdges(s: State, merged: ReadonlySet<string>, id: string) {
  const seen = new Set<string>();
  const kept: Edge[] = [];
  const labels = labelsOf(s.d);
  for (const e of s.d.edges) {
    const moved = movedEdge(e, merged, id);
    const text = labels.get(e.id)?.text;
    const key = `${moved.from}\u0000${moved.to}\u0000${builtInType(s.d.types, e.type)}\u0000${text ?? ""}\u0000${e.number ?? ""}`;
    if (inside(e, merged, id) || seen.has(key)) {
      touch(s, e.id);
      continue;
    }
    seen.add(key);
    if (moved !== e) touch(s, e.id);
    kept.push(moved);
  }
  s.d.edges = kept;
}

/** Whether an edge runs between merged nodes, so that the new node `id` would be both its ends. */
function inside(e: Edge, merged: ReadonlySet<string>, id: string): boolean {
  const moved = movedEdge(e, merged, id);
  return moved.from === id && moved.to === id && (merged.has(e.from) || merged.has(e.to));
}

/** An edge with the new node `id` at each end that was a merged node, or the edge itself when it had none. */
function movedEdge(e: Edge, merged: ReadonlySet<string>, id: string): Edge {
  const from = merged.has(e.from) ? id : e.from;
  const to = merged.has(e.to) ? id : e.to;
  return from === e.from && to === e.to ? e : { ...e, from, to };
}
