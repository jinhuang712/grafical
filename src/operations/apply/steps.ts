// A node's steps from another node (specs/decisions, "Steps from another node"): what an operation gives, what refuses
// them, and how they are set on a node.

import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { type DiagramNode, STEP_KEYS, stepChain } from "../../objects/nodes/node.ts";
import { findNode, steppedNodes } from "../../objects/places.ts";
import type { Attaching } from "./attach.ts";
import { unknownNode } from "./find.ts";
import { conflicting, type Place } from "./place.ts";
import { missingField } from "./shared.ts";

type StepKey = (typeof STEP_KEYS)[number];

/** The steps a node takes from another, as numbers, each way at most once. */
export type StepSet = Partial<Record<StepKey, number>>;

/** Where a node goes: a layer and a place in it, a side of another node, or steps from another node (specs/decisions, "Steps from another node"). */
export interface NodePlace extends Place, StepSet, Attaching {
  id: string;
  layer?: string | undefined;
  from?: string | undefined;
}

/** A node placed by steps: its id, the node it steps from and its steps. */
interface Stepping {
  id: string;
  from: string | undefined;
  steps: StepSet;
}

/** The ways that go against each other, of which a node takes at most one. */
const OPPOSITE_WAYS = [["down", "up"] as const, ["left", "right"] as const];

/** The steps an operation gives, as numbers. */
export function stepsGiven(op: Partial<Record<StepKey, string>>): StepSet {
  const out: StepSet = {};
  for (const k of STEP_KEYS) {
    const v = op[k];
    if (v !== undefined) out[k] = Number(v);
  }
  return out;
}

/** Whether an operation places its node by steps: it names a node to step from, or a step. */
export const stepped = (op: { from?: string } & Partial<Record<StepKey, string>>) =>
  op.from !== undefined || STEP_KEYS.some((k) => op[k] !== undefined);

/** Whether a place puts its node by steps: it names a node to step from, or a step. */
export const givesSteps = (p: NodePlace) =>
  p.from !== undefined || STEP_KEYS.some((k) => p[k] !== undefined);

/**
 * The errors of placing a node by steps (specs/decisions, "Steps from another node"): the node it steps from exists
 * and does not step from it, through others or not; at least one step, and one way across and one way down; and none
 * of `others`, the options that would say where the node is too.
 */
export function stepErrors(d: Diagram, st: Stepping, others: string[], i: number): OpError[] {
  return [
    ...others.map((f) => conflicting(i, ["from", f])),
    ...fromErrors(d, st, i),
    ...wayErrors(st.steps, i),
  ];
}

/** The errors of the node a node steps from: none named, one the diagram lacks, or one that steps from it. */
function fromErrors(d: Diagram, st: Stepping, i: number): OpError[] {
  const from = st.from;
  if (from === undefined) return [missingField("from", i)];
  if (!findNode(d, from)) return [unknownNode(d, from, i, "from")];
  const chain = [from, ...stepChain(steppedNodes(d), from)];
  const k = chain.indexOf(st.id);
  if (k < 0) return [];
  return [
    {
      code: "step-cycle",
      index: i,
      field: "from",
      found: from,
      facts: { chain: [st.id, ...chain.slice(0, k + 1)] },
    },
  ];
}

/** The errors of the steps themselves: none given, or both ways of a pair that go against each other. */
function wayErrors(steps: StepSet, i: number): OpError[] {
  const errors: OpError[] = [];
  if (!STEP_KEYS.some((k) => steps[k] !== undefined)) {
    errors.push({
      code: "missing-field",
      index: i,
      field: "steps",
      found: "",
      facts: { allowed: [...STEP_KEYS] },
    });
  }
  for (const pair of OPPOSITE_WAYS) {
    if (steps[pair[0]] === undefined || steps[pair[1]] === undefined) continue;
    errors.push(conflicting(i, [...pair]));
  }
  return errors;
}

/** The options besides steps that say where a node is. */
export function placeOptions(p: NodePlace & { align?: string | undefined }): string[] {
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
export function setSteps(node: DiagramNode, from: string | undefined, steps: StepSet) {
  if (from === undefined) delete node.from;
  else node.from = from;
  for (const k of STEP_KEYS) {
    const v = steps[k];
    if (v === undefined) delete node[k];
    else node[k] = v;
  }
}

/** The steps a place gives, or a node's own when it gives none. */
export function stepsOf(p: StepSet, own: StepSet): StepSet {
  const given = STEP_KEYS.some((k) => p[k] !== undefined) ? p : own;
  const out: StepSet = {};
  for (const k of STEP_KEYS) if (given[k] !== undefined) out[k] = given[k];
  return out;
}
