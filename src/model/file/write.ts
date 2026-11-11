export const quote = (s: string) => JSON.stringify(s);

export const ref = (id: string) => `@${id}`;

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

export const opt = (v: string | undefined, f: (s: string) => string = ref) =>
  v === undefined ? undefined : f(v);

export const flag = (v: boolean | undefined) => (v === true ? "true" : undefined);

export const num = (v: number | undefined) => (v === undefined ? undefined : String(v));

export const marks = (v: string[] | undefined) =>
  v === undefined ? undefined : v.map(ref).join(" ");

/** A field as the file names it: borderWidth is border-width. */
export const kebab = (k: string) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
