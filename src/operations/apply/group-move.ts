// Where groups go: `group --move` puts groups, each with its inner groups, as one block among the groups and nodes
// beside them.

import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { inGroup } from "../../objects/members.ts";
import type { DiagramNode } from "../../objects/nodes/node.ts";
import { nodesIn, orderNodes } from "../../objects/places.ts";
import { groupChain } from "../../objects/regions/group.ts";
import type { Layer } from "../../objects/regions/layer.ts";
import type { OpOf } from "../ops.ts";
import { isGroup, unknownGroup } from "./find.ts";
import { blockAt, onePlace } from "./place.ts";
import { type State, touch } from "./shared.ts";

/**
 * Puts groups, each with its inner groups, as one block in the order given: before or after another group, or first or
 * last among the groups and nodes beside them, in every layer they span (DECISIONS.md, "Every noun is changed by
 * `--set`, `--move` and `--remove`").
 */
export function moveGroups(s: State, op: OpOf<"group.move">, i: number): OpError[] {
  const d = s.d;
  const groups = d.groups ?? [];
  const placeErrors = onePlace(op, i);
  if (placeErrors.length > 0) return placeErrors;
  const refused = unknownMoved(d, op, i) ?? wrongBeside(d, op, i);
  if (refused !== undefined) return [refused];
  // First and last are among what lies in the same group: the group around the moved ones, or the whole layer.
  const around = groups.find((g) => g.id === op.ids[0])?.in;
  const stray = op.ids.find((id) => groups.find((g) => g.id === id)?.in !== around);
  const ref = op.before ?? op.after;
  if (ref === undefined && stray !== undefined) {
    return [
      { code: "bad-reference", index: i, field: "id", found: stray, facts: { group: stray } },
    ];
  }
  placeBlocks(s, op, around);
  return [];
}

/** The refusal of a moved group, or of the group it goes before or after, that the diagram does not hold. */
function unknownMoved(d: Diagram, op: OpOf<"group.move">, i: number): OpError | undefined {
  const missing = op.ids.find((id) => !isGroup(d, id));
  if (missing !== undefined) return unknownGroup(d, missing, i, "id");
  const ref = op.before ?? op.after;
  const field = op.before !== undefined ? "before" : "after";
  if (ref !== undefined && !isGroup(d, ref)) return unknownGroup(d, ref, i, field);
  return undefined;
}

/**
 * A group's borders are its own and its inner groups' (DECISIONS.md, "Every layered diagram type"), so a group
 * cannot go beside itself or a group around or inside it, and no group of one move holds another. The group it goes
 * beside must share a layer with it.
 */
function wrongBeside(d: Diagram, op: OpOf<"group.move">, i: number): OpError | undefined {
  const ref = op.before ?? op.after;
  const field = op.before !== undefined ? "before" : "after";
  const spans = (id: string) => (l: Layer) => nodesIn(d, l).some((n) => inGroup(d, n, id));
  for (const [k, id] of op.ids.entries()) {
    const held = op.ids.find(
      (x, m) => m !== k && (x === id || groupChain(d.groups, id).includes(x)),
    );
    if (held !== undefined) {
      return { code: "bad-reference", index: i, field: "id", found: held, facts: { group: id } };
    }
    if (ref === undefined) continue;
    if (groupChain(d.groups, id).includes(ref) || groupChain(d.groups, ref).includes(id)) {
      return { code: "bad-reference", index: i, field, found: ref, facts: { group: id } };
    }
    if (!d.layers.some((l) => spans(id)(l) && spans(ref)(l))) {
      return { code: "no-shared-layer", index: i, field, found: ref, facts: { group: id } };
    }
  }
  return undefined;
}

/** Puts the moved groups' nodes as one block in each layer, among those in the group `around` or the whole layer. */
function placeBlocks(s: State, op: OpOf<"group.move">, around: string | undefined) {
  const d = s.d;
  const ref = op.before ?? op.after;
  const scope = (n: DiagramNode) => around === undefined || inGroup(d, n, around);
  const anchor = ref === undefined ? undefined : (n: DiagramNode) => inGroup(d, n, ref);
  for (const l of d.layers) {
    const nodes = nodesIn(d, l);
    const block = op.ids.flatMap((id) => nodes.filter((n) => inGroup(d, n, id)));
    if (block.length === 0) continue;
    const rest = nodes.filter((n) => !block.includes(n));
    const at = blockAt(nodes, block, rest, op, { anchor, scope });
    const next = [...rest.slice(0, at), ...block, ...rest.slice(at)];
    if (next.some((n, k) => n !== nodes[k])) touch(s, ...block.map((n) => n.id));
    orderNodes(d, l, next);
  }
}
