// How the .grafical file writes a value, an attribute and a block (specs/grafical-file.md).

/** A text as the file writes it: in double quotes, escaped as JSON. */
export const quote = (s: string) => JSON.stringify(s);

/** A reference to another object, as the file writes it: its id after `@`. */
export const ref = (id: string) => `@${id}`;

/** An attribute as a block writes it: its name and its value, a list for one item on each line, or none. */
export type Attr = [string, string | string[] | undefined];

/** A block: its sort, its ID and its attributes, in the order given. A list takes one item on each line. */
export function block(sort: string, id: string | undefined, attrs: Attr[]): string {
  const out = [`<${sort}>${id === undefined ? "" : ` ${id}`} {`];
  for (const [key, value] of attrs) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      out.push(`  ${key}:`, ...value.map((v) => `    ${v}`));
    } else out.push(`  ${key}: ${value}`);
  }
  out.push("}");
  return out.join("\n");
}

/** The blocks of a sort whose label runs along its head, which hold its id and the table's attributes. */
export function writeHeads<H extends { id: string }>(
  sort: string,
  heads: readonly H[],
  t: { write(o: NoInfer<H>): Attr[] },
): string[] {
  return heads.map((h) => block(sort, h.id, t.write(h)));
}

/** A value that may be absent, written by `f`, a reference unless told otherwise. */
export const opt = (v: string | undefined, f: (s: string) => string = ref) =>
  v === undefined ? undefined : f(v);

/** A number that may be absent, as the file writes it. */
export const num = (v: number | undefined) => (v === undefined ? undefined : String(v));

/** The styles an object marks, as references on one line. */
export const marks = (v: string[] | undefined) =>
  v === undefined ? undefined : v.map(ref).join(" ");

/** A field as the file names it: borderWidth is border-width. */
export const kebab = (k: string) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
