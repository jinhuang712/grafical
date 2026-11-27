// The steps of the nodes placed by steps (specs/decisions, "Steps from another node"), checked over the whole diagram.

import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { closest } from "../../objects/file/suggest.ts";
import { type DiagramNode, STEP_KEYS, stepChain } from "../../objects/nodes/node.ts";
import { everyNode, findNode, steppedNodes } from "../../objects/places.ts";

/**
 * Step rules: each node placed by steps steps from a node that exists and is not attached to another, never from
 * itself through others, by at least one step, and not both ways at once.
 */
export function checkSteps(d: Diagram, index: number): OpError[] {
  const ids = everyNode(d).map((n) => n.id);
  return steppedNodes(d).flatMap(
    (n) => fromError(d, n, `node ${n.id}.from`, ids, index) ?? amountErrors(n, index),
  );
}

/** The error of a placed node's `from`, if any: missing, unknown, or leading back to the node itself. */
function fromError(
  d: Diagram,
  n: DiagramNode,
  field: string,
  ids: readonly string[],
  index: number,
): OpError[] | undefined {
  const from = n.from;
  if (from === undefined) return [{ code: "missing-field", index, field, found: "" }];
  if (!ids.includes(from)) {
    return [
      { code: "unknown-node", index, field, found: from, facts: { near: closest(from, ids) } },
    ];
  }
  // An attached node lies in no cell of the grid that steps could count from.
  if (findNode(d, from)?.node.attach !== undefined) {
    return [{ code: "bad-reference", index, field, found: from, facts: { node: n.id } }];
  }
  const chain = stepChain(steppedNodes(d), n.id);
  if (!chain.includes(n.id)) return undefined;
  return [{ code: "step-cycle", index, field, found: from, facts: { chain: [n.id, ...chain] } }];
}

/** The errors of a placed node's steps: none at all, or both ways along one axis. */
function amountErrors(n: DiagramNode, index: number): OpError[] {
  const errors: OpError[] = [];
  if (STEP_KEYS.every((k) => n[k] === undefined)) {
    errors.push({
      code: "missing-field",
      index,
      field: STEP_KEYS.join(","),
      found: "",
      facts: { node: n.id },
    });
  }
  for (const pair of [["down", "up"] as const, ["left", "right"] as const]) {
    if (n[pair[0]] === undefined || n[pair[1]] === undefined) continue;
    errors.push({
      code: "conflicting-position",
      index,
      field: pair.join(","),
      found: pair.join(","),
      facts: { node: n.id, max: 1 },
    });
  }
  return errors;
}
