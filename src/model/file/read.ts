import type { OpError } from "../../errors.ts";

export interface Block {
  sort: string;
  id: string | undefined;
  line: number;
  attrs: Map<string, string | string[]>;
  /** The line each attribute sits on. */
  at: Map<string, number>;
}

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

export function take(b: Block, map: Record<string, string>, o: Record<string, unknown>): void {
  for (const [key, field] of Object.entries(map)) {
    const v = b.attrs.get(key);
    if (typeof v === "string") o[field] = value(v);
  }
}

/** What the readers of the objects share: the file's blocks, the types and the labels by what they are on. */
export interface Read {
  text: string;
  blocks: Block[];
  /** The blocks of a sort, in file order. */
  of: (sort: string) => Block[];
  types: Block[];
  /** An object's type: the kind that draws it, and the type's ID when an agent defined it. */
  typed: (b: Block, o: Record<string, unknown>) => void;
  /** The label block of each object, by the ID of the object it is on. */
  labels: Map<string, Block>;
}

export function reading(
  text: string,
  blocks: Block[],
  typed: (b: Block, types: Block[], o: Record<string, unknown>) => void,
): Read {
  const of = (sort: string) => blocks.filter((b) => b.sort === sort);
  const types = of("type");
  return {
    text,
    blocks,
    of,
    types,
    typed: (b, o) => typed(b, types, o),
    labels: new Map(of("label").map((b) => [value(b.attrs.get("on") as string) as string, b])),
  };
}
