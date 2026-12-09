// A stylesheet is a .grafical file of looks: one <stylesheet> block, then <type>, <style>, <weight> and <hue>
// blocks that say every value of a theme (DECISIONS.md, "A stylesheet is a .grafical file, and the built-in ones form a library").
// The built-in themes are stylesheets too, and a stylesheet an agent writes starts from one of them.

import type { OpError } from "../core/errors.ts";
import type { Style } from "../objects/classes/style.ts";
import type { TypeSort } from "../objects/classes/type.ts";
import { hueOf, type Shade } from "../objects/file/color.ts";
import { type Block, parseBlocks, value } from "../objects/file/read.ts";
import { SIZE_MULTIPLES } from "../objects/file/style-attributes.ts";
import { SIZE_STEPS } from "../shapes/sizes.ts";
import {
  type Attr,
  check,
  ownTypeAttrs,
  SIZE_ATTRS,
  SPACE_ATTRS,
  STYLE_LOOKS,
  shadeOf,
} from "./attrs.ts";
import { attrsOf, type Declared, everyPath, KINDS_AT, type Known, SORTS } from "./declared.ts";

/**
 * How a stylesheet is read: the types its base declares, which it may set, and whether it may declare types of its
 * own by their `base`, as only a built-in one may.
 */
export interface Reading {
  declares: boolean;
  of: (base: string | undefined) => Declared;
}

/** The attribute by which a type of a built-in stylesheet says the sort of object it is a type of: `base: @edge`. */
const BASE = "base";

/** A style's value as stored, or undefined when it is not one (DECISIONS.md, "Styles set spacing as CSS does, and a later style wins"). */
export function styleValue(name: string, raw: unknown): unknown {
  if (name in SPACE_ATTRS) return check("space", raw);
  if (name === "border-width") return check("width", raw);
  if (name in STYLE_LOOKS) return check("color", raw);
  if (name === "size") return (SIZE_STEPS as readonly unknown[]).includes(raw) ? raw : undefined;
  if (name in SIZE_ATTRS)
    return (SIZE_MULTIPLES as readonly unknown[]).includes(raw) ? raw : undefined;
  return undefined;
}

/**
 * What a stylesheet says: its header, the types it declares by where each lands in a theme, every value it sets by
 * path, and the styles it names in their order.
 */
export interface Sheet {
  base: string | undefined;
  about: string | undefined;
  declares: string[][];
  values: { path: string[]; value: unknown; shade: Shade }[];
  styles: Style[];
}

function fail(field: string, found: string, line: number): OpError {
  return { code: "bad-stylesheet", index: 0, field, found, facts: { line } };
}

/** Takes one value of a stylesheet's header into the sheet: false when the header may not say it. */
function takeHead(sheet: Sheet, name: string, v: unknown): boolean {
  if (name === "format") return v === 1;
  if (typeof v !== "string") return false;
  if (name === "base") sheet.base = v;
  else if (name === "about") sheet.about = v;
  else return false;
  return true;
}

/** What a stylesheet's header says: its format, base and about, or an error for each that is wrong. */
function readHead(head: Block, sheet: Sheet): OpError[] {
  const errors: OpError[] = [];
  for (const [name, raw] of head.attrs) {
    const v = typeof raw === "string" ? value(raw) : raw;
    if (takeHead(sheet, name, v)) continue;
    errors.push(fail(`stylesheet.${name}`, String(raw), head.at.get(name) ?? head.line));
  }
  if (!head.attrs.has("format")) errors.push(fail("stylesheet.format", "-", head.line));
  return errors;
}

/** Whether a block is the `<stylesheet>` block a sheet opens with. */
const isHead = (b: Block): boolean => b.sort === "stylesheet" && b.id === undefined;

/** A stylesheet's text as what it says, read as `reading` says, or an error for each block or value at fault. */
export function readSheet(text: string, reading: Reading): Sheet | OpError[] {
  const blocks = parseBlocks(text);
  if (!Array.isArray(blocks)) return [{ ...blocks, code: "bad-stylesheet" }];
  const head = blocks[0];
  if (head === undefined || !isHead(head)) {
    return [fail("stylesheet", head === undefined ? "-" : `<${head.sort}>`, head?.line ?? 1)];
  }
  const sheet: Sheet = { base: undefined, about: undefined, declares: [], values: [], styles: [] };
  const errors = readHead(head, sheet);
  const known: Known = { declares: reading.declares, types: reading.of(sheet.base) };
  const seen = new Set<string>();
  for (const b of blocks.slice(1)) errors.push(...readBlock(b, { seen, known }, sheet));
  return errors.length > 0 ? errors : sheet;
}

/** A named style of a stylesheet, which a diagram may mark as one of its own. */
function readStyle(b: Block, sheet: Sheet): OpError[] {
  const name = `style ${b.id}`;
  const style: Record<string, unknown> = { id: b.id };
  const errors: OpError[] = [];
  for (const [key, raw] of b.attrs) {
    const field =
      (SPACE_ATTRS as Record<string, string>)[key] ??
      (STYLE_LOOKS as Record<string, string>)[key] ??
      (SIZE_ATTRS as Record<string, string>)[key];
    const v = typeof raw === "string" ? styleValue(key, value(raw)) : undefined;
    if (field === undefined || v === undefined) {
      errors.push(fail(`${name}.${key}`, String(raw), b.at.get(key) ?? b.line));
      continue;
    }
    style[field] = v;
  }
  sheet.styles.push(style as unknown as Style);
  return errors;
}

/** The values of a block of a known sort, each stored by its path in the sheet, and an error for each that is wrong. */
function readValues(b: Block, name: string, attrs: Record<string, Attr>, sheet: Sheet): OpError[] {
  const errors: OpError[] = [];
  for (const [key, raw] of b.attrs) {
    const line = b.at.get(key) ?? b.line;
    const attr = attrs[key];
    const v =
      attr === undefined || typeof raw !== "string" ? undefined : check(attr.kind, value(raw));
    if (attr === undefined || v === undefined) {
      errors.push(fail(`${name}.${key}`, String(raw), line));
      continue;
    }
    sheet.values.push({
      path: attr.path,
      value: attr.scale === undefined ? v : (v as number) * attr.scale,
      shade: shadeOf(key),
    });
  }
  return errors;
}

/**
 * The sort a block of a built-in stylesheet declares its type of by its `base`, which then is no value of the theme;
 * undefined where the block declares no type, and an error for a base that names no sort.
 */
function declaredSort(b: Block, known: Known, name: string): TypeSort | undefined | OpError {
  const raw = b.attrs.get(BASE);
  if (!known.declares || b.sort !== "type" || raw === undefined || b.id === undefined) {
    return undefined;
  }
  if (ownTypeAttrs(b.id) !== undefined) return undefined;
  const sort = typeof raw === "string" ? value(raw) : undefined;
  if (SORTS.includes(sort as TypeSort)) return sort as TypeSort;
  return fail(`${name}.${BASE}`, String(raw), b.at.get(BASE) ?? b.line);
}

/** The block without its `base`, which declared its sort. */
function withoutBase(b: Block): Block {
  const attrs = new Map(b.attrs);
  attrs.delete(BASE);
  return { ...b, attrs };
}

/** One block of a stylesheet after its header: a style, or a type or weight with its attributes. */
function readBlock(b: Block, at: { seen: Set<string>; known: Known }, sheet: Sheet): OpError[] {
  const { seen } = at;
  const name = `${b.sort} ${b.id ?? ""}`.trim();
  if (b.sort === "style" && b.id !== undefined && !seen.has(name)) {
    seen.add(name);
    return readStyle(b, sheet);
  }
  const declared = declaredSort(b, at.known, name);
  if (typeof declared === "object") return [declared];
  const attrs = attrsOf(b, declared, at.known);
  if (attrs === undefined || seen.has(name))
    return [fail(name, `<${b.sort}> ${b.id ?? ""}`.trim(), b.line)];
  seen.add(name);
  if (declared === undefined) return readValues(b, name, attrs, sheet);
  sheet.declares.push([...KINDS_AT[declared], b.id as string]);
  return readValues(withoutBase(b), name, attrs, sheet);
}

/** The types of each sort a theme holds, in the order of their blocks. */
function kindsIn(out: Record<string, unknown>): Record<TypeSort, string[]> {
  const keys = (sort: TypeSort) => Object.keys((got(out, KINDS_AT[sort]) as object) ?? {});
  return { node: keys("node"), edge: keys("edge"), group: keys("group") };
}

/** Makes the place of each type a sheet declares, so that a type that sets nothing more is one too. */
function declare(out: Record<string, unknown>, sheet: Sheet): void {
  for (const path of sheet.declares) if (got(out, path) === undefined) put(out, path, {});
}

function put(o: Record<string, unknown>, path: string[], v: unknown): void {
  let at = o;
  for (const k of path.slice(0, -1)) {
    if (typeof at[k] !== "object" || at[k] === null) at[k] = {};
    at = at[k] as Record<string, unknown>;
  }
  at[path[path.length - 1] as string] = v;
}

function got(o: unknown, path: string[]): unknown {
  return path.reduce<unknown>((x, k) => (x as Record<string, unknown> | undefined)?.[k], o);
}

/** Gives each value of a sheet that names a hue the shade the theme draws it in, once the theme holds its hues. */
function drawHues(out: Record<string, unknown>, sheet: Sheet): void {
  for (const { path, value: v, shade } of sheet.values) {
    const hue = typeof v === "string" ? hueOf(v) : undefined;
    if (hue !== undefined) put(out, path, got(out, ["paint", "hues", hue, shade]));
  }
}

/** What a theme is made of. */
export interface ThemeParts {
  paint: unknown;
  type: unknown;
  space: unknown;
  styles: Style[];
}

/**
 * A theme's paint, type ramp, spacing and styles from what a stylesheet says, over its base's. With no base it must
 * say every value, as the built-in default does. A style of the sheet takes the place of its base's of the same name.
 */
export function themeFrom(sheet: Sheet, base: ThemeParts | undefined): ThemeParts {
  const out: Record<string, unknown> =
    base === undefined
      ? {}
      : {
          paint: structuredClone(base.paint),
          type: structuredClone(base.type),
          space: structuredClone(base.space),
        };
  declare(out, sheet);
  for (const v of sheet.values) put(out, v.path, v.value);
  drawHues(out, sheet);
  const kinds = kindsIn(out);
  const fault = nodeTypeFault(out, kinds.node);
  if (fault !== undefined) throw new Error(fault);
  if (base === undefined) {
    const missing = everyPath(kinds).find((p) => got(out, p) === undefined);
    if (missing !== undefined) throw new Error(`the stylesheet leaves ${missing.join(".")} unsaid`);
  }
  return { paint: out.paint, type: out.type, space: out.space, styles: stylesOver(sheet, base) };
}

/** What is wrong with a type of node of a theme, or nothing: a type of node draws a shape. */
function nodeTypeFault(out: Record<string, unknown>, nodes: string[]): string | undefined {
  const shapeless = nodes.find(
    (id) => got(out, ["paint", "node", "kinds", id, "shape"]) === undefined,
  );
  return shapeless === undefined ? undefined : `the type ${shapeless} draws no shape`;
}

/** A sheet's styles over its base's: one of the sheet takes the place of its base's of the same name. */
function stylesOver(sheet: Sheet, base: ThemeParts | undefined): Style[] {
  const styles = [...(base?.styles ?? [])];
  for (const st of sheet.styles) {
    const at = styles.findIndex((x) => x.id === st.id);
    if (at >= 0) styles[at] = st;
    else styles.push(st);
  }
  return styles;
}
