import { RESET } from "../file/words.ts";
import type { Diagram } from "../objects/diagram.ts";
import type { DiagramNode } from "../objects/node.ts";
import { STEP_KEYS } from "../objects/node.ts";
import type { Ctx } from "./context.ts";
import { marksOf } from "./mark.ts";
import { lcs, ownFlags, str, styleFlag } from "./shared.ts";

export interface Placed {
  node: DiagramNode;
  /** The node's layer; "" for a node placed by steps (specs/decisions, "Steps from another node"). */
  layer: string;
}
export function nodesOf(d: Diagram): Map<string, Placed> {
  return new Map([
    ...d.layers.flatMap((l) => l.nodes.map((node) => [node.id, { node, layer: l.id }] as const)),
    ...(d.nodes ?? []).map((node) => [node.id, { node, layer: "" }] as const),
  ]);
}
/** A node's steps as a command's flags (specs/decisions, "Steps from another node"). */
function stepFlags(n: DiagramNode): Partial<Record<(typeof STEP_KEYS)[number], string>> {
  const out: Partial<Record<(typeof STEP_KEYS)[number], string>> = {};
  for (const k of STEP_KEYS) if (n[k] !== undefined) out[k] = String(n[k]);
  return out;
}
const sameSteps = (x: DiagramNode, y: DiagramNode) =>
  x.from === y.from && STEP_KEYS.every((k) => x[k] === y[k]);
/** A new node's size step and the multiples of its width and height, as `node --set` takes them. */
function sizeFlags(n: DiagramNode): Record<string, string> {
  const out: Record<string, string> = {};
  if (n.size !== undefined) out.size = n.size;
  if (n.width !== undefined) out.width = String(n.width);
  if (n.height !== undefined) out.height = String(n.height);
  return out;
}
export function nodesWait(cx: Ctx): void {
  const { b, ops, bN, aN, bSteps, keptSteps, cleared } = cx;
  // Nodes placed by steps (specs/decisions, "Steps from another node") keep creation order, and only the end of the list takes
  // a node. One placed by steps before and after, from a node that stays, keeps its entry
  // while in step; every other one waits in a layer, so that no node is removed while
  // another steps from it, and goes to the end of the list once the layers are in place.
  // An alignment to or from a node that is about to wait goes first: the node's place in its layer would not hold it.
  const waits = (x: string) => bSteps.includes(x) && !keptSteps.has(x);
  for (const id of aN.keys()) {
    const was = bN.get(id)?.node.align;
    if (was === undefined || !aN.has(was) || (!waits(id) && !waits(was))) continue;
    ops.push({ op: "node.set", ids: [id], align: RESET });
    cleared.add(id);
  }
  for (const id of bSteps) {
    if (keptSteps.has(id)) continue;
    // A layer no node of which sits above or below the node.
    // It waits beside a member of its own group where there is one, so that it splits no group, and never in a layer
    // with no node, which it would turn from a bar into a band.
    const group = bN.get(id)?.node.group;
    const rows = b.layers.filter((l) => l.nodes.length > 0 && !l.nodes.some((n) => n.align === id));
    const mate = (l: (typeof rows)[number]) =>
      [...l.nodes].reverse().find((n) => group !== undefined && n.group === group);
    const row = rows.find((l) => mate(l) !== undefined) ?? rows[0] ?? b.layers[0];
    const beside = row === undefined ? undefined : mate(row);
    if (row !== undefined)
      ops.push(
        beside === undefined
          ? { op: "node.move", ids: [id], layer: row.id, last: true }
          : { op: "node.move", ids: [id], layer: row.id, after: beside.id },
      );
  }
}

export function nodesGo(cx: Ctx): void {
  const { ops, bN, aN } = cx;
  for (const id of bN.keys()) if (!aN.has(id)) ops.push({ op: "node.remove", ids: [id] });
}

export function alignsClear(cx: Ctx): void {
  const { ops, bN, aN, cleared, movesLayer } = cx;
  // Alignments a move would break are cleared now and set again once every node has its place.
  for (const [id, is] of aN) {
    const was = bN.get(id)?.node.align;
    if (was === undefined || !aN.has(was)) continue;
    if (cleared.has(id)) continue;
    if (was !== is.node.align || movesLayer(id) || movesLayer(was)) {
      ops.push({ op: "node.set", ids: [id], align: RESET });
      cleared.add(id);
    }
  }
}

export function nodesPlace(cx: Ctx): void {
  const { b, a, ops, bN, movesLayer } = cx;
  // 5. Nodes in their new layers and places.
  for (const l of a.layers) {
    const before = b.layers.find((x) => x.id === l.id)?.nodes.map((n) => n.id) ?? [];
    const here = l.nodes.map((n) => n.id);
    const still = lcs(
      before.filter((id) => here.includes(id)),
      here.filter((id) => before.includes(id)),
    );
    l.nodes.forEach((n, k) => {
      const prev = here[k - 1];
      const place = prev === undefined ? { first: true as const } : { after: prev };
      if (!bN.has(n.id)) {
        ops.push({
          op: "node.set",
          ids: [n.id],
          label: n.label,
          layer: l.id,
          ...place,
          type: n.type ?? n.kind,
          ...(n.sublabel === undefined ? {} : { sublabel: n.sublabel }),
          ...sizeFlags(n),
          ...styleFlag(n.style),
          ...ownFlags("node", undefined, n),
        });
      } else if (!still.has(n.id)) {
        ops.push({
          op: "node.move",
          ids: [n.id],
          ...(movesLayer(n.id) ? { layer: l.id } : {}),
          ...place,
        });
      }
    });
  }
}

export function nodesStep(cx: Ctx): void {
  const { a, ops, bN, aSteps, keptSteps } = cx;
  // Nodes placed by steps, past the ones that kept their entry, in the list's order. A
  // node steps from its own node once that node's chain of steps is final, and from the first
  // layer's first node until then; every node then takes its own, the node it steps from
  // first, so that no node ever steps from itself.
  const firstNode = a.layers.flatMap((l) => l.nodes)[0]?.id;
  const final = new Set(a.layers.flatMap((l) => l.nodes.map((n) => n.id)));
  const fixed = (n: DiagramNode) => {
    const was = bN.get(n.id)?.node;
    return keptSteps.has(n.id) && was !== undefined && sameSteps(n, was);
  };
  for (let grew = true; grew; ) {
    grew = false;
    for (const n of aSteps) {
      if (final.has(n.id) || !fixed(n) || !final.has(n.from ?? "")) continue;
      final.add(n.id);
      grew = true;
    }
  }
  const later = new Set<string>();
  for (const n of aSteps) {
    if (keptSteps.has(n.id) || n.from === undefined || firstNode === undefined) continue;
    const from = final.has(n.from) ? n.from : firstNode;
    if (from === n.from) final.add(n.id);
    else later.add(n.id);
    if (!bN.has(n.id)) {
      ops.push({
        op: "node.set",
        ids: [n.id],
        label: n.label,
        from,
        ...stepFlags(n),
        type: n.type ?? n.kind,
        ...(n.sublabel === undefined ? {} : { sublabel: n.sublabel }),
        ...sizeFlags(n),
        ...styleFlag(n.style),
        ...ownFlags("node", undefined, n),
      });
    } else ops.push({ op: "node.move", ids: [n.id], from, ...stepFlags(n) });
  }
  for (const n of aSteps) if (keptSteps.has(n.id) && !fixed(n)) later.add(n.id);
  const done = new Set(final);
  for (let grew = true; grew; ) {
    grew = false;
    for (const n of aSteps) {
      if (done.has(n.id) || !done.has(n.from ?? "")) continue;
      done.add(n.id);
      grew = true;
      if (later.has(n.id)) {
        ops.push({ op: "node.move", ids: [n.id], from: n.from as string, ...stepFlags(n) });
      }
    }
  }
}

export function nodesFacts(cx: Ctx): void {
  const { ops, bN, aN, cleared, ons } = cx;
  for (const [id, { node: n }] of aN) {
    const was = bN.get(id)?.node;
    if (was !== undefined) {
      if (n.label !== was.label) ops.push({ op: "node.set", ids: [id], label: n.label });
      if (n.sublabel !== was.sublabel)
        ops.push({ op: "node.set", ids: [id], sublabel: str(n.sublabel) });
      if (n.kind !== was.kind || n.type !== was.type)
        ops.push({ op: "node.set", ids: [id], type: n.type ?? n.kind });
      if (n.size !== was.size) ops.push({ op: "node.set", ids: [id], size: str(n.size) });
      if (n.width !== was.width) ops.push({ op: "node.set", ids: [id], width: str(n.width) });
      if (n.height !== was.height) ops.push({ op: "node.set", ids: [id], height: str(n.height) });
    }
    marksOf(ops, id, n, was);
    const now =
      was?.align !== undefined && !cleared.has(id) && aN.has(was.align) ? was.align : undefined;
    if (n.align !== now) ons.push({ op: "node.set", ids: [id], align: str(n.align) });
  }
}
