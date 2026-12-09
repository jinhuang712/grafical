// What a check keeps one thing clear of, asked of the drawn things by which of the five things each is. Pure.

import type { Rect } from "../core/geometry.ts";
import { segmentCrossesRect } from "../core/geometry.ts";
import type { Thing } from "../layout/scene/things.ts";

/** Whether a line's runs pass through the open inside of r. */
export function lineCrosses(t: Thing, r: Rect): boolean {
  return (t.runs ?? []).some((s) => segmentCrossesRect(s, r));
}

/** The two ids of a pair of one sort in a fixed order, the seeker first otherwise. */
export function pairIds(a: Thing, b: Thing): string[] {
  return a.sort === b.sort ? [a.id, b.id].sort() : [a.id, b.id];
}

/** Adds a defect once: two parts of one thing may meet the same other thing. */
export function once<T extends { code: string; elements: string[]; facts: object }>(
  out: T[],
  seen: Set<string>,
  d: T,
): void {
  const key = JSON.stringify([d.code, d.elements, d.facts]);
  if (seen.has(key)) return;
  seen.add(key);
  out.push(d);
}
