import type { Gap, Plan } from "./types.ts";

/** The key of a gap: its layer and the node it lies left of. */
export const gapKey = (g: Gap) => `${g.layer}:${g.k}`;

/** The track a path takes through the last of `gaps`: shared by bundle members with the same way so far. */
export function trackKey(pl: Plan, gaps: Gap[]): string {
  if (pl.bundle === undefined) return pl.edge.id;
  return `${pl.bundle.id}|${gaps.map(gapKey).join(",")}`;
}

/**
 * The members of one bundle that have passed the same gaps before gutter j share the
 * run in gutter j, and the trunk through the next gap they share.
 */
export function trunkKey(pl: Plan, j: number): string | undefined {
  if (pl.bundle === undefined) return undefined;
  const passed = pl.gaps.slice(0, j).map(gapKey);
  return `${pl.bundle.id}|${passed.join(",")}`;
}
