import type { OpError } from "../../errors.ts";
import { stylesOf } from "../../theme/themes.ts";
import type { Diagram } from "../objects/diagram.ts";
import { everyNode } from "../objects/node.ts";
import { OWN_KEYS, type OwnSort } from "../objects/style.ts";
import { closest } from "../suggest.ts";
import { listOf, RESET } from "../words.ts";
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
/** The fields of a type or a style that hold numbers. */
export const NUMBERS = new Set<string>(
  STYLE_FIELDS.filter((f) => !["fill", "border", "color", "size"].includes(f)),
);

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
  const d = s.d;
  for (const [k, id] of op.ids.entries()) {
    const list = d.styles ?? [];
    const before = k > 0 ? undefined : op.before;
    const after = k > 0 ? op.ids[k - 1] : op.after;
    const at = list.findIndex((x) => x.id === id);
    if (at < 0) return [unknownStyle(d, id, i, "id")];
    const anchor = before ?? after;
    if (anchor === undefined) return [missingField("before,after", i)];
    if (anchor === id || !list.some((x) => x.id === anchor)) {
      return [unknownStyle(d, anchor, i, before !== undefined ? "before" : "after")];
    }
    const [moved] = list.splice(at, 1);
    const to = list.findIndex((x) => x.id === anchor) + (after !== undefined ? 1 : 0);
    list.splice(to, 0, moved as (typeof list)[number]);
    touch(s, id);
  }
  return [];
};

export const styleRemove: Run<"style.remove"> = (s, op, i) => {
  const d = s.d;
  for (const id of op.ids) {
    if (!(d.styles ?? []).some((x) => x.id === id)) return [unknownStyle(d, id, i, "id")];
    const left = (d.styles ?? []).filter((x) => x.id !== id);
    if (left.length > 0) d.styles = left;
    else delete d.styles;
    unname(d, "style", id);
    const clear = (o: { style?: string[] }) => {
      const rest = o.style?.filter((x) => x !== id);
      if (rest === undefined) return;
      if (rest.length > 0) o.style = rest;
      else delete o.style;
    };
    for (const o of [
      d,
      ...d.layers,
      ...everyNode(d),
      ...d.edges,
      ...(d.groups ?? []),
      ...(d.lanes ?? []),
      ...(d.columns ?? []),
    ])
      clear(o);
    for (const e of d.edges) {
      const rest = e.labelStyle?.filter((x) => x !== id);
      if (rest === undefined) continue;
      if (rest.length > 0) e.labelStyle = rest;
      else delete e.labelStyle;
    }
    touch(s, id);
  }
  return [];
};

export function unknownStyle(d: Diagram, id: string, i: number, field: string): OpError {
  return {
    code: "unknown-style",
    index: i,
    field,
    found: id,
    facts: {
      near: closest(
        id,
        stylesOf(d).map((x) => x.id),
        3,
      ),
    },
  };
}

/** Whether the diagram or its stylesheet names a style (specs/decisions, "Styles set spacing as CSS does, and a later style wins"). */
export const knownStyle = (d: Diagram, name: string) => stylesOf(d).some((x) => x.id === name);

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
  d: Diagram,
  raw: string,
  now: readonly string[] | undefined,
  i: number,
): string[] | undefined | OpError[] {
  const styles = marked(raw, now);
  for (const name of styles ?? []) {
    if (!knownStyle(d, name)) return [unknownStyle(d, name, i, "style")];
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
  const styles = markStyles(s.d, raw, o.style, i);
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

export const isStyleErrors = (x: string[] | undefined | OpError[]): x is OpError[] =>
  Array.isArray(x) && x.length > 0 && typeof x[0] !== "string";
