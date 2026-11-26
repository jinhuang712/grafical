// The legend (specs/decisions, "The legend says only what the agent named"), checked over the whole diagram: what its
// entries name, held against the types, the weights of edges and the marks.

import type { Facts, OpError } from "../../core/errors.ts";
import { typeNames } from "../../objects/classes/type.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { WEIGHT_LEVEL, WEIGHT_MAX, WEIGHT_MIN } from "../../objects/edges/edge.ts";
import { closest } from "../../objects/file/suggest.ts";
import { LEGEND_LISTS, LEGEND_SORTS, WIDTH_KEY, wordsOf } from "../../objects/legend/legend.ts";
import { MARK_TEXT_MAX, markNameTooLong } from "../../objects/nodes/mark.ts";

/**
 * What a legend may name as a weight (specs/decisions, "The legend says only what the agent named"): a level other than thin, or a width in
 * pixels within the limits. Returns the facts of a refusal, or undefined. `levels` are
 * the levels the stylesheet has; whether a level exists is checked once it is read.
 */
export function legendWeightProblem(
  key: string,
  levels: readonly string[] = ["thick", "heavy"],
): Facts | undefined {
  const facts: Facts = {
    allowed: levels.filter((l) => l !== "thin"),
    min: WEIGHT_MIN,
    max: WEIGHT_MAX,
  };
  if (WIDTH_KEY.test(key)) {
    const w = Number(key);
    return w >= WEIGHT_MIN && w <= WEIGHT_MAX ? undefined : facts;
  }
  return key !== "thin" && WEIGHT_LEVEL.test(key) ? undefined : facts;
}

/**
 * Legend rules: no name twice in a list, a type that exists, a weight within limits and a mark no longer than a mark may
 * be. `builtIn` are the types the theme declares.
 */
export function checkLegend(d: Diagram, index: number, builtIn: readonly string[]): OpError[] {
  const errors: OpError[] = [];
  const types = typeNames(d.types, builtIn);
  for (const sort of LEGEND_SORTS) {
    const list = wordsOf(d.legend, sort);
    const field = `legend.${LEGEND_LISTS[sort]}`;
    const again = new Set<string>();
    for (const { id } of list) {
      if (again.has(id)) {
        errors.push({ code: "duplicate-id", index, field, found: id, facts: { is: "legend" } });
      }
      again.add(id);
      if (sort === "type" && !types.includes(id)) {
        errors.push({
          code: "unknown-type",
          index,
          field,
          found: id,
          facts: { near: closest(id, types) },
        });
      }
      if (sort === "weight") {
        const facts = legendWeightProblem(id);
        if (facts !== undefined) errors.push({ code: "bad-value", index, field, found: id, facts });
      }
      if (sort === "mark" && markNameTooLong(id)) {
        errors.push({
          code: "mark-too-long",
          index,
          field,
          found: id,
          facts: { max: MARK_TEXT_MAX },
        });
      }
    }
  }
  return errors;
}
