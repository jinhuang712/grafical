import type { OpError } from "../../core/errors.ts";
import { typeNames } from "../../objects/classes/type.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { hasLevel, WEIGHT_MAX, WEIGHT_MIN, weightValue } from "../../objects/edges/edge.ts";
import { closest } from "../../objects/file/suggest.ts";
import { numberOf } from "../../objects/file/words.ts";
import {
  type Legend,
  type LegendSort,
  type LegendWords,
  parseEntryId,
  weightKey,
  withList,
  withWords,
  wordsOf,
} from "../../objects/legend/legend.ts";
import { MARK_TEXT_MAX, markNameTooLong } from "../../objects/nodes/mark.ts";
import { builtInTypes } from "../../theme/paint.ts";
import { weightLevels } from "../../theme/themes.ts";
import { legendWeightProblem } from "../checks/legend.ts";
import type { OpOf } from "../ops.ts";
import { knownStyle, paintOf, unknownStyle } from "./find.ts";
import { onePlace } from "./place.ts";
import { badValue, type State, touch } from "./shared.ts";

/** A type or a style that goes takes its legend entry with it (specs/decisions, "The legend says only what the agent named"). */
export function unname(d: Diagram, sort: "type" | "style", id: string): void {
  const legend = withWords(d.legend, sort, id, undefined);
  if (legend === undefined) delete d.legend;
  else d.legend = legend;
}

/** An entry's address the legend does not take: what the four sorts are. */
const legendAddress = (id: string, i: number): OpError =>
  badValue("id", id, ["type:<type>", "style:<style>", "weight:<level>", "mark:<text>"], i);

/**
 * What an entry's name must be for the legend to name it (specs/decisions, "The legend says only what the agent
 * named"): a type or a style the diagram or its stylesheet has, a weight its stylesheet has, or a mark's name
 * that a mark can have. The weight's key is as the legend writes it. An error names the address.
 */
function legendName(s: State, at: { sort: LegendSort; id: string }, i: number): OpError[] | string {
  const { sort, id } = at;
  if (sort === "type") return typeName(typeNames(s.d.types, builtInTypes(paintOf(s))), { id, i });
  if (sort === "style") return knownStyle(s, id) ? id : [unknownStyle(s, id, i, "id")];
  if (sort === "weight") return weightName(s, id, i);
  return markName(id, i);
}

/** A type's name as the legend writes it, when it is one of the types the diagram and its stylesheet name. */
function typeName(types: string[], at: { id: string; i: number }): OpError[] | string {
  const { id, i } = at;
  if (types.includes(id)) return id;
  return [
    {
      code: "unknown-type",
      index: i,
      field: "id",
      found: id,
      facts: { near: closest(id, types) },
    },
  ];
}

/** A weight's key as the legend writes it, when it is a weight and the stylesheet has its level. */
function weightName(s: State, id: string, i: number): OpError[] | string {
  const weight = numberOf(id);
  if (!weightValue.safeParse(weight).success) {
    const facts = { allowed: ["thick", "heavy"], min: WEIGHT_MIN, max: WEIGHT_MAX };
    return [{ code: "bad-value", index: i, field: "id", found: id, facts }];
  }
  const key = weightKey(weight);
  const sheet = weightLevels(s.themes.of(s.d.stylesheet));
  const levels = ["thick", ...sheet];
  const facts = legendWeightProblem(key, levels);
  if (facts !== undefined) return [{ code: "bad-value", index: i, field: "id", found: key, facts }];
  if (typeof weight === "string" && !hasLevel(weight, sheet)) {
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

/** A mark's name as the legend writes it, when a mark can have it. */
function markName(id: string, i: number): OpError[] | string {
  if (!markNameTooLong(id)) return id;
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

/**
 * Sets one legend entry's words, or without text takes them away, and with them the entry (specs/decisions, "The legend
 * says only what the agent named"). The entry is named by its address, `type:<type>`, `style:<style>`, `weight:<level>`
 * or `mark:<text>`, and an error names the address. A new entry takes the last place of its list, and new words keep an
 * entry's place (specs/decisions, "The legend says only what the agent named").
 */
export function setLegend(s: State, id: string, text: string | undefined, i: number): OpError[] {
  const at = parseEntryId(id);
  if (at === undefined) return [legendAddress(id, i)];
  const name = legendName(s, at, i);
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
 * list (specs/decisions, "The legend says only what the agent named", "Every noun is changed by
 * `--set`, `--move` and `--remove`"). One move holds the entries of one sort.
 */
export function moveLegend(s: State, op: OpOf<"legend.move">, i: number): OpError[] {
  const placeErrors = onePlace(op, i);
  if (placeErrors.length > 0) return placeErrors;
  const sort = sortOf(op.ids, i);
  if (typeof sort !== "string") return [sort];
  const list = wordsOf(s.d.legend, sort);
  const names = op.ids.map((id) => (parseEntryId(id) as { id: string }).id);
  const wrong = unheldEntry(op.ids, names, list, i);
  if (wrong !== undefined) return [wrong];
  const anchor = anchorOf(op, { sort, names, list }, i);
  if (typeof anchor === "object") return [anchor];
  const moved = names.map((n) => list.find((x) => x.id === n) as LegendWords);
  const others = list.filter((x) => !names.includes(x.id));
  const at = slotAmong(op, others, anchor);
  const next = [...others.slice(0, at), ...moved, ...others.slice(at)];
  if (next.some((x, k) => x !== list[k])) {
    s.d.legend = withList(s.d.legend, sort, next) as Legend;
    touch(s, "legend");
  }
  return [];
}

/** The one sort of the moved entries, or the refusal of an address the legend does not take or of another sort. */
function sortOf(ids: readonly string[], i: number): LegendSort | OpError {
  const first = parseEntryId(ids[0] as string);
  for (const id of ids) {
    const at = parseEntryId(id);
    if (at === undefined) return legendAddress(id, i);
    if (at.sort !== first?.sort) return badValue("id", id, [`${first?.sort}:<${first?.sort}>`], i);
  }
  return (first as { sort: LegendSort }).sort;
}

/** The refusal of a moved entry the list does not hold, or that the move names twice. */
function unheldEntry(
  ids: readonly string[],
  names: readonly string[],
  list: readonly LegendWords[],
  i: number,
): OpError | undefined {
  for (const [k, id] of ids.entries()) {
    if (!list.some((x) => x.id === names[k])) return unknownLegend(id, i, "id");
    if (names.indexOf(names[k] as string) !== k) {
      return { code: "bad-reference", index: i, field: "id", found: id, facts: {} };
    }
  }
  return undefined;
}

/** The moved entries' sort, their names and the list they are moved in. */
interface Moving {
  sort: LegendSort;
  names: readonly string[];
  list: readonly LegendWords[];
}

/** The name of the entry the move goes before or after, nothing when it names none, or its refusal. */
function anchorOf(op: OpOf<"legend.move">, m: Moving, i: number): string | undefined | OpError {
  const ref = op.before ?? op.after;
  if (ref === undefined) return undefined;
  const field = op.before !== undefined ? "before" : "after";
  const at = parseEntryId(ref);
  if (at === undefined) return legendAddress(ref, i);
  if (at.sort !== m.sort) return badValue(field, ref, [`${m.sort}:<${m.sort}>`], i);
  if (m.names.includes(at.id))
    return { code: "bad-reference", index: i, field, found: ref, facts: {} };
  if (!m.list.some((x) => x.id === at.id)) return unknownLegend(ref, i, field);
  return at.id;
}

/** Where the moved entries go among the others: first, last, or before or after the anchor. */
function slotAmong(
  op: OpOf<"legend.move">,
  others: readonly LegendWords[],
  anchor: string | undefined,
): number {
  if (op.first === true) return 0;
  if (anchor === undefined) return others.length;
  const k = others.findIndex((x) => x.id === anchor);
  return op.after !== undefined ? k + 1 : k;
}
