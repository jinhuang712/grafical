// A stylesheet is a .grafical file of looks: one <stylesheet> block, then <type>, <style> and <weight>
// blocks that say every value of a theme (specs/decisions, "A stylesheet is a .grafical file, and the built-in ones form a library").
// The built-in themes are stylesheets too, and a stylesheet an agent writes starts from one of them.

import type { OpError } from "../core/errors.ts";
import { EDGE_KINDS } from "../objects/edge.ts";
import { type Block, parseBlocks, value } from "../objects/file/read.ts";
import { SIZE_MULTIPLES } from "../objects/file/style-attributes.ts";
import type { Style } from "../objects/style.ts";
import type { Shape } from "../shapes/index.ts";
import { SIZE_STEPS } from "../shapes/sizes.ts";
import {
  type Attr,
  check,
  edgeKindAttrs,
  nodeKindAttrs,
  ownTypeAttrs,
  SIZE_ATTRS,
  SPACE_ATTRS,
  STYLE_LOOKS,
  WORDS,
  weightAttrs,
} from "./attrs.ts";

/** The types of node a stylesheet may set, each with the shape it draws, or "declared" for a sheet that declares them. */
type NodeTypes = Readonly<Record<string, Shape>> | "declared";

/**
 * The types of node a stylesheet may set: a built-in one declares them, each by the shape it draws, and a stylesheet of
 * the agent's sets only those of its base.
 */
export type NodeTypesOf =
  | "declared"
  | ((base: string | undefined) => Readonly<Record<string, Shape>>);

/** The attributes of a `<type>` block by its ID, among the types of node `nodes` names. Undefined: no such type. */
function typeAttrs(id: string, nodes: NodeTypes): Record<string, Attr> | undefined {
  const own = ownTypeAttrs(id);
  if (own !== undefined) return own;
  if ((EDGE_KINDS as readonly string[]).includes(id)) return edgeKindAttrs(id);
  if (nodes === "declared") return nodeKindAttrs(id, "declared");
  if (Object.hasOwn(nodes, id)) return nodeKindAttrs(id, nodes[id] as Shape);
  return undefined;
}

/** The attributes a block may hold, by its sort and ID, among the types of node `nodes` names. Undefined: no such block. */
export function attrsOf(
  sort: string,
  id: string | undefined,
  nodes: NodeTypes,
): Record<string, Attr> | undefined {
  if (id === undefined) return undefined;
  if (sort === "type") return typeAttrs(id, nodes);
  if (sort === "weight") return weightAttrs(id);
  return undefined;
}

/** A style's value as stored, or undefined when it is not one (specs/decisions, "Styles set spacing as CSS does, and a later style wins"). */
export function styleValue(name: string, raw: unknown): unknown {
  if (name in SPACE_ATTRS) return check("space", raw);
  if (name === "border-width") return check("width", raw);
  if (name in STYLE_LOOKS) return check("color", raw);
  if (name === "size") return (SIZE_STEPS as readonly unknown[]).includes(raw) ? raw : undefined;
  if (name in SIZE_ATTRS)
    return (SIZE_MULTIPLES as readonly unknown[]).includes(raw) ? raw : undefined;
  return undefined;
}

/** What a stylesheet says: its header, every value it sets by path, and the styles it names in their order. */
export interface Sheet {
  base: string | undefined;
  about: string | undefined;
  values: { path: string[]; value: unknown }[];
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

/** A stylesheet's text as what it says, among the types of node `nodes` gives, or an error for each block or value at fault. */
export function readSheet(text: string, nodes: NodeTypesOf): Sheet | OpError[] {
  const blocks = parseBlocks(text);
  if (!Array.isArray(blocks)) return [{ ...blocks, code: "bad-stylesheet" }];
  const head = blocks[0];
  if (head === undefined || !isHead(head)) {
    return [fail("stylesheet", head === undefined ? "-" : `<${head.sort}>`, head?.line ?? 1)];
  }
  const sheet: Sheet = { base: undefined, about: undefined, values: [], styles: [] };
  const errors = readHead(head, sheet);
  const known = nodes === "declared" ? nodes : nodes(sheet.base);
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
    });
  }
  return errors;
}

/** One block of a stylesheet after its header: a style, or a type or weight with its attributes. */
function readBlock(b: Block, at: { seen: Set<string>; known: NodeTypes }, sheet: Sheet): OpError[] {
  const { seen } = at;
  const name = `${b.sort} ${b.id ?? ""}`.trim();
  if (b.sort === "style" && b.id !== undefined && !seen.has(name)) {
    seen.add(name);
    return readStyle(b, sheet);
  }
  const attrs = attrsOf(b.sort, b.id, at.known);
  if (attrs === undefined || seen.has(name))
    return [fail(name, `<${b.sort}> ${b.id ?? ""}`.trim(), b.line)];
  seen.add(name);
  return readValues(b, name, attrs, sheet);
}

/** The attributes every type of node must say: its shape and its paint. Its dash and its radius may stay unsaid. */
const NODE_TYPE_MUST = ["shape", "fill", "border"];

/** Every path a full stylesheet sets, with the types of node it declares: the built-in default says each one. */
export function everyPath(nodes: readonly string[]): string[][] {
  const ids: [string, string][] = [
    ...["diagram", ...Object.keys(WORDS), "group", "band", "lane", "node", "edge"].map(
      (id) => ["type", id] as [string, string],
    ),
    ...EDGE_KINDS.map((id) => ["type", id] as [string, string]),
    ["weight", "thin"],
    ["weight", "thick"],
  ];
  return [
    ...ids.flatMap(([sort, id]) =>
      Object.values(attrsOf(sort, id, {}) ?? {})
        .filter((x) => x.kind !== "dash")
        .map((x) => x.path),
    ),
    ...nodes.flatMap((id) =>
      Object.entries(nodeKindAttrs(id, "declared"))
        .filter(([name]) => NODE_TYPE_MUST.includes(name))
        .map(([, x]) => x.path),
    ),
  ];
}

/** The types of node a theme's paint holds, in the order of their blocks. */
function nodeKindsOf(paint: unknown): string[] {
  return Object.keys((paint as { node?: { kinds?: object } } | undefined)?.node?.kinds ?? {});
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
  for (const v of sheet.values) put(out, v.path, v.value);
  const nodes = nodeKindsOf(out.paint);
  const fault = nodeTypeFault(out, nodes);
  if (fault !== undefined) throw new Error(fault);
  if (base === undefined) {
    const missing = everyPath(nodes).find((p) => got(out, p) === undefined);
    if (missing !== undefined) throw new Error(`the stylesheet leaves ${missing.join(".")} unsaid`);
  }
  return { paint: out.paint, type: out.type, space: out.space, styles: stylesOver(sheet, base) };
}

/**
 * What is wrong with a type of node of a theme, or nothing: a type of node is one because its chain of bases gives it
 * a shape, and only the round shape has corners of a radius of its type's own.
 */
function nodeTypeFault(out: Record<string, unknown>, nodes: string[]): string | undefined {
  const of = (id: string, attr: string) => got(out, ["paint", "node", "kinds", id, attr]);
  const shapeless = nodes.find((id) => of(id, "shape") === undefined);
  if (shapeless !== undefined) return `the type ${shapeless} draws no shape`;
  const square = nodes.find((id) => of(id, "radius") !== undefined && of(id, "shape") !== "round");
  return square === undefined ? undefined : `the type ${square} sets a radius its shape lacks`;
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
