import type { OpError } from "../../errors.ts";
import { edgeWidth, WEIGHT_MAX, WEIGHT_MIN } from "../../theme/paint.ts";
import { themeOf } from "../../theme/themes.ts";
import type { Diagram } from "../objects/diagram.ts";
import { weightValue } from "../objects/edge.ts";
import {
  type Legend,
  type LegendSort,
  type LegendWords,
  legendWeightProblem,
  parseEntryId,
  weightKey,
  withList,
  withWords,
  wordsOf,
} from "../objects/legend.ts";
import { MARK_TEXT_MAX, markNameTooLong } from "../objects/mark.ts";
import { typeNames } from "../objects/type.ts";
import type { OpOf } from "../ops.ts";
import { closest } from "../suggest.ts";
import { numberOf } from "../words.ts";
import { onePlace } from "./place.ts";
import { badValue, type State, touch } from "./shared.ts";
import { knownStyle, unknownStyle } from "./style.ts";

/** A type or a style that goes takes its legend entry with it (specs/decisions, "A legend entry is named by the style or the type it explains"). */
export function unname(d: Diagram, sort: "type" | "style", id: string): void {
  const legend = withWords(d.legend, sort, id, undefined);
  if (legend === undefined) delete d.legend;
  else d.legend = legend;
}

/** An entry's address the legend does not take: what the four sorts are. */
const legendAddress = (id: string, i: number): OpError =>
  badValue("id", id, ["type:<type>", "style:<style>", "weight:<level>", "mark:<text>"], i);

/**
 * What an entry's name must be for the legend to name it (specs/decisions, "A legend entry is named by the style or the
 * type it explains"): a type or a style the diagram or its stylesheet has, a weight its stylesheet has, or a mark's name
 * that a mark can have. The weight's key is as the legend writes it. An error names the address.
 */
function legendName(
  d: Diagram,
  at: { sort: LegendSort; id: string },
  i: number,
): OpError[] | string {
  const { sort, id } = at;
  if (sort === "type") {
    if (typeNames(d).includes(id)) return id;
    return [
      {
        code: "unknown-type",
        index: i,
        field: "id",
        found: id,
        facts: { near: closest(id, typeNames(d), 3) },
      },
    ];
  }
  if (sort === "style") return knownStyle(d, id) ? id : [unknownStyle(d, id, i, "id")];
  if (sort === "weight") {
    const weight = numberOf(id);
    if (!weightValue.safeParse(weight).success) {
      const facts = { allowed: ["thick", "heavy"], min: WEIGHT_MIN, max: WEIGHT_MAX };
      return [{ code: "bad-value", index: i, field: "id", found: id, facts }];
    }
    const key = weightKey(weight);
    const P = themeOf(d).paint;
    const levels = ["thick", ...Object.keys(P.edge.weights)];
    const facts = legendWeightProblem(key, levels);
    if (facts !== undefined)
      return [{ code: "bad-value", index: i, field: "id", found: key, facts }];
    if (typeof weight === "string" && edgeWidth({ weight }, P) === undefined) {
      return [
        {
          code: "unknown-weight",
          index: i,
          field: "id",
          found: key,
          facts: { near: closest(key, levels), allowed: levels },
        },
      ];
    }
    return key;
  }
  if (markNameTooLong(id)) {
    return [
      {
        code: "mark-too-long",
        index: i,
        field: "id",
        found: id,
        facts: { max: MARK_TEXT_MAX },
      },
    ];
  }
  return id;
}

/**
 * Sets one legend entry's words, or without text takes them away, and with them the entry (specs/decisions, "A
 * legend for widths and marks", "The legend says only what the agent named"). The entry is named by its address,
 * `type:<type>`, `style:<style>`, `weight:<level>` or `mark:<text>`, and an error names the address. A new entry takes
 * the last place of its list, and new words keep an entry's place (specs/decisions, "A legend's entries keep the order
 * the agent gives them").
 */
export function setLegend(s: State, id: string, text: string | undefined, i: number): OpError[] {
  const at = parseEntryId(id);
  if (at === undefined) return [legendAddress(id, i)];
  const name = legendName(s.d, at, i);
  if (typeof name !== "string") return name;
  const legend = withWords(s.d.legend, at.sort, name, text);
  if (legend === undefined) delete s.d.legend;
  else s.d.legend = legend;
  touch(s, "legend");
  return [];
}

/** The error for an entry the legend does not hold. */
function unknownLegend(id: string, i: number, field: string): OpError {
  return { code: "unknown-legend", index: i, field, found: id, facts: {} };
}

/**
 * Puts legend entries in the order given within their list: first or last, or before or after another entry of the
 * list (specs/decisions, "A legend's entries keep the order the agent gives them", "Every region that has an order
 * moves by the same four places"). One move holds the entries of one sort.
 */
export function moveLegend(s: State, op: OpOf<"legend.move">, i: number): OpError[] {
  const placeErrors = onePlace(op, i);
  if (placeErrors.length > 0) return placeErrors;
  const named = op.ids.map((id) => ({ id, at: parseEntryId(id) }));
  const first = named[0]?.at;
  for (const { id, at } of named) {
    if (at === undefined) return [legendAddress(id, i)];
    if (at.sort !== first?.sort) {
      return [badValue("id", id, [`${first?.sort}:<${first?.sort}>`], i)];
    }
  }
  const sort = (first as { sort: LegendSort }).sort;
  const list = wordsOf(s.d.legend, sort);
  const ref = op.before ?? op.after;
  const field = op.before !== undefined ? "before" : "after";
  const keyOf = (id: string) => (parseEntryId(id) as { id: string }).id;
  const names = named.map((x) => keyOf(x.id));
  for (const [k, id] of op.ids.entries()) {
    if (!list.some((x) => x.id === names[k])) return [unknownLegend(id, i, "id")];
    if (names.indexOf(names[k] as string) !== k) {
      return [{ code: "bad-reference", index: i, field: "id", found: id, facts: {} }];
    }
  }
  let anchor: string | undefined;
  if (ref !== undefined) {
    const at = parseEntryId(ref);
    if (at === undefined) return [legendAddress(ref, i)];
    if (at.sort !== sort) return [badValue(field, ref, [`${sort}:<${sort}>`], i)];
    if (names.includes(at.id)) {
      return [{ code: "bad-reference", index: i, field, found: ref, facts: {} }];
    }
    if (!list.some((x) => x.id === at.id)) return [unknownLegend(ref, i, field)];
    anchor = at.id;
  }
  const moved = names.map((n) => list.find((x) => x.id === n) as LegendWords);
  const others = list.filter((x) => !names.includes(x.id));
  const at =
    op.first === true
      ? 0
      : anchor === undefined
        ? others.length
        : others.findIndex((x) => x.id === anchor) + (op.after !== undefined ? 1 : 0);
  const next = [...others.slice(0, at), ...moved, ...others.slice(at)];
  if (next.some((x, k) => x !== list[k])) {
    s.d.legend = withList(s.d.legend, sort, next) as Legend;
    touch(s, "legend");
  }
  return [];
}
