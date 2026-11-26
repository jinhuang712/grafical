// What the tests of one subject share, split from one long file.

import { parse } from "yaml";
import type { Point } from "../../src/core/geometry.ts";
import { validateDiagram } from "../../src/pipeline/apply.ts";
import { createMeasurer } from "../../src/text/index.ts";

/** The plain object a file holds, checked as the schema checks it. */
export const fromYaml = (text: string) => validateDiagram(parse(text));

export const m = await createMeasurer();

/** A node of the plain object, in the layer `layer`. */
export const node = (id: string, kind: string, layer: string) =>
  `{id: ${id}, label: ${id}, kind: ${kind}, layer: ${layer}}`;

export function bends(points: Point[]): number {
  let n = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1] as Point;
    const b = points[i] as Point;
    const c = points[i + 1] as Point;
    if ((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) !== 0) n++;
  }
  return n;
}
