// What the fuzz asserts: the defects the engine owns (DECISIONS.md, "Defects owned by who can fix them"). Overflow
// and a missing glyph are the agent's to fix, with a shorter label or other text.
// An edge through text and a node inside a group it does not belong to are the
// engine's too (DECISIONS.md, "Layers unseen, groups as systems"); until the checker on this branch finds them,
// the layout's own geometry checks count them.

import type { DefectCode } from "../../src/core/error-codes.ts";
import type { Defect } from "../../src/core/errors.ts";
import type { Scene } from "../../src/layout/scene/scene.ts";
import { groupIntruders, textCrossings } from "../geometry/checks.ts";

export const ENGINE_OWNED: readonly DefectCode[] = [
  "node-overlap",
  "edge-through-node",
  "label-collision",
  "step-collision",
  "edge-overlap",
  "text-crossing",
  "group-intruder",
  "lane-stray",
];

export function failures(defects: Defect[]): Defect[] {
  return defects.filter((x) => ENGINE_OWNED.includes(x.code));
}

/** Text crossings and group intruders, from the layout's own checks, as defects. */
export function geometryFailures(s: Scene): Defect[] {
  const as = (code: DefectCode, found: string): Defect => ({
    code,
    owner: "engine",
    elements: [],
    found,
    facts: {},
  });
  return [
    ...textCrossings(s).map((x) => as("text-crossing", x)),
    ...groupIntruders(s).map((x) => as("group-intruder", x)),
  ];
}

/**
 * How long a sweep may take for each diagram it lays out before it counts as hung: ten times the slowest, the 1.4 s a
 * seed of the diff replays on the development machine on 2026-11-27. A busy machine is slow and not hung, so no sweep
 * is held to a speed.
 */
const HANG_MS_PER_DIAGRAM = 14_000;

/** The time limit of a sweep over `count` diagrams, which only catches a hang. */
export function hangGuard(count: number): number {
  return count * HANG_MS_PER_DIAGRAM;
}
