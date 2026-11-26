import type { OpError } from "../../core/errors.ts";

/** A block of the file: its sort, its id, the line it opens on and its attributes. */
export interface Block {
  sort: string;
  id: string | undefined;
  line: number;
  attrs: Map<string, string | string[]>;
  /** The line each attribute sits on. */
  at: Map<string, number>;
}

/** A line the form cannot read, as the refusal of a file. */
export function bad(text: string, line: number): OpError {
  return {
    code: "bad-line",
    index: 0,
    found: (text.split("\n")[line - 1] ?? "").trim(),
    facts: { line },
  };
}

/** How deep a list's items sit, one on each line, under their attribute: four spaces. */
const LIST_INDENT = "    ";

/** The blocks of a .grafical file in file order, or the refusal of the first line the form cannot read. */
export function parseBlocks(text: string): Block[] | OpError {
  const blocks: Block[] = [];
  const lines = text.split("\n");
  let at: Block | undefined;
  let list: string[] | undefined;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] as string;
    if (line.trim() === "") continue;
    if (at === undefined) {
      at = blockStart(line, i + 1);
      if (at === undefined) return bad(text, i + 1);
      list = undefined;
    } else if (line === "}") {
      blocks.push(at);
      at = undefined;
    } else if (line.startsWith(LIST_INDENT) && list !== undefined) {
      list.push(line.slice(LIST_INDENT.length));
    } else {
      const read = attributeLine(at, line, i + 1);
      if (read === undefined) return bad(text, i + 1);
      list = read.list;
    }
  }
  if (at !== undefined) return bad(text, at.line);
  return blocks;
}

/** The block a line opens, `<sort> id {`, on line `n`, or nothing when the line opens none. */
function blockStart(line: string, n: number): Block | undefined {
  const m = /^<([a-z]+)>(?: (\S+))? \{$/.exec(line);
  if (m === null) return undefined;
  return { sort: m[1] as string, id: m[2], line: n, attrs: new Map(), at: new Map() };
}

/**
 * Reads an attribute's line, on line `n`, into its block: a value after the colon, or nothing there for a list whose
 * items follow. Gives the list to fill, or nothing when the line is no attribute or names one the block already has.
 */
function attributeLine(
  at: Block,
  line: string,
  n: number,
): { list: string[] | undefined } | undefined {
  const m = /^ {2}([a-zA-Z-]+):(?: (.*))?$/.exec(line);
  if (m === null || at.attrs.has(m[1] as string)) return undefined;
  const name = m[1] as string;
  at.at.set(name, n);
  if (m[2] !== undefined) {
    at.attrs.set(name, m[2]);
    return { list: undefined };
  }
  const list: string[] = [];
  at.attrs.set(name, list);
  return { list };
}

/** A value as the plain object holds it: a reference's ID, text, a number or a word. */
export function value(v: string): unknown {
  if (v.startsWith("@")) return v.slice(1);
  if (v.startsWith('"')) return JSON.parse(v);
  if (v === "true") return true;
  if (/^-?[0-9]+(\.[0-9]+)?$/.test(v)) return Number(v);
  return v;
}

/** A list attribute's items as values, or nothing when the attribute is not a list. */
export const list = (v: string | string[] | undefined) =>
  Array.isArray(v) ? v.map((x) => value(x) as string) : undefined;

/** An object's styles, a later one over an earlier one. */
export function styles(b: Block, o: Record<string, unknown>): void {
  const v = b.attrs.get("style");
  if (typeof v === "string") o.style = v.split(" ").map((x) => x.slice(1));
}

/** Copies the attributes `map` names, by their names in the file, into the fields it gives them. */
export function take(b: Block, map: Record<string, string>, o: Record<string, unknown>): void {
  for (const [key, field] of Object.entries(map)) {
    const v = b.attrs.get(key);
    if (typeof v === "string") o[field] = value(v);
  }
}

/**
 * The blocks of a sort whose label runs along its head, a column's or a lane's: the id of each and what it holds of
 * the table's attributes. `t` is the sort's table, as `table` gives it.
 */
export function readHeads(
  r: Read,
  sort: string,
  t: { take(b: Block, o: Record<string, unknown>): void },
): Record<string, unknown>[] {
  return r.of(sort).map((b) => {
    const o: Record<string, unknown> = { id: b.id };
    t.take(b, o);
    return o;
  });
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

/** The readers' shared view of a parsed file: its text, its blocks by sort, the types and the labels. */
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
