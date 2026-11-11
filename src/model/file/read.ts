import type { OpError } from "../../errors.ts";
import { OWN_KEYS, type OwnSort } from "../objects/style.ts";
import { SHAPE_KINDS, type Shape } from "../objects/type.ts";
import { kebab } from "./write.ts";

export interface Block {
  sort: string;
  id: string | undefined;
  line: number;
  attrs: Map<string, string | string[]>;
  /** The line each attribute sits on. */
  at: Map<string, number>;
}

/** The file's names of what a sort holds of a style's attributes itself. */
export const ownAttrs = (sort: OwnSort): string[] => OWN_KEYS[sort].map(kebab);

/** An edge the form cannot read, as the refusal of a file. */
export function bad(text: string, line: number): OpError {
  return {
    code: "bad-line",
    index: 0,
    found: (text.split("\n")[line - 1] ?? "").trim(),
    facts: { line },
  };
}

export function parseBlocks(text: string): Block[] | OpError {
  const blocks: Block[] = [];
  const lines = text.split("\n");
  let at: Block | undefined;
  let list: string[] | undefined;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] as string;
    if (line.trim() === "") continue;
    if (at === undefined) {
      const m = /^<([a-z]+)>(?: (\S+))? \{$/.exec(line);
      if (m === null) return bad(text, i + 1);
      at = { sort: m[1] as string, id: m[2], line: i + 1, attrs: new Map(), at: new Map() };
      list = undefined;
      continue;
    }
    if (line === "}") {
      blocks.push(at);
      at = undefined;
      continue;
    }
    if (line.startsWith("    ") && list !== undefined) {
      list.push(line.slice(4));
      continue;
    }
    const m = /^ {2}([a-zA-Z-]+):(?: (.*))?$/.exec(line);
    if (m === null || at.attrs.has(m[1] as string)) return bad(text, i + 1);
    at.at.set(m[1] as string, i + 1);
    if (m[2] === undefined) {
      list = [];
      at.attrs.set(m[1] as string, list);
    } else {
      list = undefined;
      at.attrs.set(m[1] as string, m[2]);
    }
  }
  if (at !== undefined) return bad(text, at.line);
  return blocks;
}

/** A value as the plain object holds it: a reference's ID, text, a number or a word. */
export function value(v: string): unknown {
  if (v.startsWith("@")) return v.slice(1);
  if (v.startsWith('"')) return JSON.parse(v);
  if (v === "true") return true;
  if (/^-?[0-9]+(\.[0-9]+)?$/.test(v)) return Number(v);
  return v;
}

export const list = (v: string | string[] | undefined) =>
  Array.isArray(v) ? v.map((x) => value(x) as string) : undefined;

/** An object's styles, a later one over an earlier one. */
export function styles(b: Block, o: Record<string, unknown>): void {
  const v = b.attrs.get("style");
  if (typeof v === "string") o.style = v.split(" ").map((x) => x.slice(1));
}

/** The kind that draws a type: its shape's, or its base's. */
function kindOf(types: Block[], id: string): string {
  const seen = new Set<string>();
  let at = id;
  for (;;) {
    const b = types.find((x) => x.id === at);
    if (b === undefined || seen.has(at)) return at;
    seen.add(at);
    const shape = b.attrs.get("shape");
    if (typeof shape === "string") return SHAPE_KINDS[shape as Shape] ?? at;
    at = value(b.attrs.get("base") as string) as string;
  }
}

/** An object's type: `kind` for the kind that draws it, and `type` when an agent defined it. */
export function typed(b: Block, types: Block[], o: Record<string, unknown>): void {
  const v = b.attrs.get("type");
  if (typeof v !== "string") return;
  const id = value(v) as string;
  o.kind = kindOf(types, id);
  if (types.some((x) => x.id === id)) o.type = id;
}

export function take(b: Block, map: Record<string, string>, o: Record<string, unknown>): void {
  for (const [key, field] of Object.entries(map)) {
    const v = b.attrs.get(key);
    if (typeof v === "string") o[field] = value(v);
  }
}

/** What a block holds of a style's attributes itself, as the model names them. */
export function takeOwn(b: Block, sort: OwnSort, o: Record<string, unknown>): void {
  take(b, Object.fromEntries(OWN_KEYS[sort].map((k) => [kebab(k), k])), o);
}
