import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { OWN_KEYS, type OwnSort } from "../../objects/file/style-attributes.ts";
import { listOf, RESET } from "../../objects/file/words.ts";
import { labelOf, setLabel } from "../../objects/labels.ts";
import { everyNode } from "../../objects/places.ts";
import { knownStyle, unknownStyle } from "./find.ts";
import { unname } from "./legend.ts";
import { conflicting } from "./place.ts";
import { missingField, type Run, type State, touch } from "./shared.ts";

const STYLE_FIELDS = [
  "fill",
  "border",
  "borderWidth",
  "color",
  "marginTop",
  "marginRight",
  "marginBottom",
  "marginLeft",
  "rowGap",
  "columnGap",
  "size",
  "width",
  "height",
] as const;
/** The fields of a type or a style that hold numbers: a type's radius, and a style's sizes. */
export const NUMBERS = new Set<string>([
  "radius",
  ...STYLE_FIELDS.filter((f) => !["fill", "border", "color", "size"].includes(f)),
]);

export type Fields = Record<string, unknown>;

/** What a type or a style held, with what the operation names: `-` takes an attribute away. */
export function merged(
  now: Fields | undefined,
  op: Fields,
  fields: readonly string[],
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...(now ?? {}) };
  for (const f of fields) {
    const v = op[f];
    if (typeof v !== "string") continue;
    if (v === RESET) delete out[f];
    else out[f] = NUMBERS.has(f) ? Number(v) : v;
  }
  return out;
}

/** Named looks and spacing (specs/decisions, "Styles set spacing as CSS does, and a later style wins"). */
export const styleSet: Run<"style.set"> = (s, op) => {
  for (const id of op.ids) {
    const list = s.d.styles ?? [];
    const at = list.findIndex((x) => x.id === id);
    const style = {
      ...merged(list[at] as unknown as Fields, op as Fields, STYLE_FIELDS),
      id,
    } as NonNullable<Diagram["styles"]>[number];
    if (at >= 0) list[at] = style;
    else list.push(style);
    s.d.styles = list;
    touch(s, id);
  }
  return [];
};

/** A style's place among the styles, which decides between two that say one thing. */
export const styleMove: Run<"style.move"> = (s, op, i) => {
  if (op.before !== undefined && op.after !== undefined)
    return [conflicting(i, ["before", "after"])];
  for (const [k, id] of op.ids.entries()) {
    const place =
      k > 0 ? { before: undefined, after: op.ids[k - 1] } : { before: op.before, after: op.after };
    const errors = moveStyle(s, id, place, i);
    if (errors.length > 0) return errors;
  }
  return [];
};

/** Moves the style `id` before or after another style. */
function moveStyle(
  s: State,
  id: string,
  place: { before: string | undefined; after: string | undefined },
  i: number,
): OpError[] {
  const d = s.d;
  const { before, after } = place;
  const list = d.styles ?? [];
  const at = list.findIndex((x) => x.id === id);
  if (at < 0) return [unknownStyle(s, id, i, "id")];
  const anchor = before ?? after;
  if (anchor === undefined) return [missingField("before,after", i)];
  if (anchor === id || !list.some((x) => x.id === anchor)) {
    return [unknownStyle(s, anchor, i, before !== undefined ? "before" : "after")];
  }
  const [moved] = list.splice(at, 1);
  const to = list.findIndex((x) => x.id === anchor) + (after !== undefined ? 1 : 0);
  list.splice(to, 0, moved as (typeof list)[number]);
  touch(s, id);
  return [];
}

/** Takes the style `id` out of the styles an object marks; the list goes when it empties. */
function unmark(o: { style?: string[] }, id: string) {
  const rest = o.style?.filter((x) => x !== id);
  if (rest === undefined) return;
  if (rest.length > 0) o.style = rest;
  else delete o.style;
}

/** Takes the style `id` out of the styles the label on `owner` marks; the list goes when it empties. */
function unmarkLabel(d: Diagram, owner: string, id: string) {
  const rest = labelOf(d, owner)?.style?.filter((x) => x !== id);
  if (rest === undefined) return;
  setLabel(d, owner, { style: rest.length > 0 ? rest : undefined });
}

/** Removes styles of the diagram's own, and takes them off every object and label that marks them. */
export const styleRemove: Run<"style.remove"> = (s, op, i) => {
  const d = s.d;
  for (const id of op.ids) {
    if (!(d.styles ?? []).some((x) => x.id === id)) return [unknownStyle(s, id, i, "id")];
    const left = (d.styles ?? []).filter((x) => x.id !== id);
    if (left.length > 0) d.styles = left;
    else delete d.styles;
    unname(d, "style", id);
    unmarkAll(d, id);
    touch(s, id);
  }
  return [];
};

/** Takes the style `id` off the diagram, every object and every edge's label. */
function unmarkAll(d: Diagram, id: string) {
  for (const o of [
    d,
    ...d.layers,
    ...everyNode(d),
    ...d.edges,
    ...(d.groups ?? []),
    ...(d.lanes ?? []),
    ...(d.columns ?? []),
  ])
    unmark(o, id);
  for (const e of d.edges) unmarkLabel(d, e.id, id);
}

/**
 * The styles an object marks after `--style` (specs/decisions, "Styles set spacing as CSS does, and a later style
 * wins"): `a,b` marks exactly these, `+a` adds one, `-a` takes one away, and `-` clears them. Undefined: none.
 */
function marked(raw: string, now: readonly string[] | undefined): string[] | undefined {
  if (raw === RESET) return undefined;
  const items = listOf(raw);
  const signed = items.filter((x) => x.startsWith("+") || x.startsWith("-"));
  if (signed.length === 0) return [...new Set(items)];
  const out = [...(now ?? [])];
  for (const x of signed) {
    const name = x.slice(1);
    const at = out.indexOf(name);
    if (x.startsWith("+") && at < 0) out.push(name);
    if (x.startsWith("-") && at >= 0) out.splice(at, 1);
  }
  return out.length > 0 ? out : undefined;
}

/** The styles an object marks, after `--style`; every one it names must exist. */
export function markStyles(
  s: State,
  raw: string,
  now: readonly string[] | undefined,
  i: number,
): string[] | undefined | OpError[] {
  const styles = marked(raw, now);
  for (const name of styles ?? []) {
    if (!knownStyle(s, name)) return [unknownStyle(s, name, i, "style")];
  }
  return styles;
}

/** Sets the styles an object marks, or takes them away. */
export function styleOf(
  s: State,
  o: { style?: string[] },
  id: string,
  raw: string,
  i: number,
): OpError[] {
  const styles = markStyles(s, raw, o.style, i);
  if (isStyleErrors(styles)) return styles;
  if (styles === undefined) delete o.style;
  else o.style = styles;
  touch(s, id);
  return [];
}

/**
 * What an object holds of a style's attributes itself, over the styles it marks; `-` gives one back to them
 * (specs/decisions, "Every attribute of a style may be set on the object itself").
 */
export function ownOf(s: State, sort: OwnSort, o: object, id: string, op: object): void {
  const given = op as Record<string, unknown>;
  const to = o as Record<string, unknown>;
  for (const k of OWN_KEYS[sort]) {
    const v = given[k];
    if (typeof v !== "string") continue;
    if (v === RESET) delete to[k];
    else to[k] = NUMBERS.has(k) ? Number(v) : v;
    touch(s, id);
  }
}

/** Whether an operation names any of a style's attributes a sort holds itself. */
export const namesOwn = (sort: OwnSort, op: object) =>
  OWN_KEYS[sort].some((k) => (op as Record<string, unknown>)[k] !== undefined);

/** Whether what reading a list of styles gave is its errors rather than the styles. */
export const isStyleErrors = (x: string[] | undefined | OpError[]): x is OpError[] =>
  Array.isArray(x) && x.length > 0 && typeof x[0] !== "string";
