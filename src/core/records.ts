// What grafical prints, as records (specs/decisions, "Records over prose"): one line each, a word that names
// the record, then key=value fields, in the logfmt style. The fields are the JSON's,
// under the same names, so the text and --json say the same thing in the same words. A problem
// prints as a block instead (specs/decisions, "Refusals say what happened and which commands
// can change it"), and an answer puts its parts in sections, each in a tag.

/** A field's value: none is "-", a list is comma separated, a count by name is "name:n". */
export type Value =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly string[]
  | { readonly [k: string]: number | string | undefined };

/** A thing and its number, such as {id: "api", edges: 3}, as api:3; counts by name, such as {top: 1, bottom: 2}, as top:1,bottom:2. */
function countsText(o: { readonly [k: string]: number | string | undefined }): string {
  if (typeof o.id === "string") {
    const rest = Object.entries(o).filter(([k]) => k !== "id");
    return `${quote(o.id, /[\s"=,]/)}:${rest.map(([, x]) => String(x)).join(":")}`;
  }
  const parts = Object.entries(o).filter(([, x]) => x !== undefined);
  return parts.length === 0 ? "-" : parts.map(([k, x]) => `${k}:${String(x)}`).join(",");
}

/** A field's value as the line writes it. */
function text(v: Value): string {
  if (v === null || v === undefined) return "-";
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (typeof v === "string") return v === "" ? "-" : quote(v, /[\s"=]/);
  if (Array.isArray(v)) return v.length === 0 ? "-" : v.map((x) => quote(x, /[\s"=,]/)).join(",");
  return countsText(v as { readonly [k: string]: number | string | undefined });
}

/**
 * A value with a space, a quote or an equals sign is quoted as JSON quotes it, and so is
 * an item of a list that holds a comma.
 */
function quote(s: string, special: RegExp): string {
  return special.test(s) ? JSON.stringify(s) : s;
}

/** Fields as key=value, in the order given, with no name before them. */
export function fields(f: { readonly [k: string]: Value }): string {
  return Object.entries(f)
    .map(([k, v]) => `${k}=${text(v)}`)
    .join(" ");
}

/** One record: its name, then each field as key=value, in the order given. */
export function record(name: string, f: { readonly [k: string]: Value }): string {
  const parts = fields(f);
  return parts === "" ? name : `${name} ${parts}`;
}

/** A value in a block's detail: as it reads, on one line; a list comma separated; none is "-". */
function plain(v: Value): string {
  if (typeof v === "string") return v.trim() === "" ? "-" : oneLine(v);
  if (Array.isArray(v)) {
    if (v.length === 0) return "-";
    // An item that holds the separator, or none, is quoted as JSON quotes it.
    return v.map((x) => (x.includes(", ") || x === "" ? JSON.stringify(x) : oneLine(x))).join(", ");
  }
  return text(v);
}

/** Text on one line: any run of spaces and line breaks as one space. */
export function oneLine(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

/**
 * One problem as a block (specs/decisions, "Refusals say what happened and which commands can change it"): its kind in
 * capitals and its code, then indented under them its code's sentence, its source, its facts one per line, and the
 * commands that can change it. The lines come back unindented as a whole, for the section that holds them.
 */
export function block(b: {
  kind: string;
  code: string;
  description: string;
  source?: string;
  detail: { readonly [k: string]: Value };
  next: readonly string[];
}): string[] {
  const lines = [`${b.kind.toUpperCase()} ${b.code}`, `  description: ${b.description}`];
  if (b.source !== undefined) lines.push(`  source: ${oneLine(b.source)}`);
  const facts = Object.entries(b.detail).filter(([, v]) => v !== undefined);
  if (facts.length === 0) lines.push("  detail: -");
  else lines.push("  detail:", ...facts.map(([k, v]) => `    ${k}: ${plain(v)}`));
  lines.push(`  next: ${b.next.length === 0 ? "-" : b.next.join(", ")}`);
  return lines;
}

/** A section of an answer: its name in a tag, then each line two spaces in, then the closing tag. */
export function section(name: string, lines: readonly string[]): string[] {
  return [`<${name}>`, ...lines.map((l) => (l === "" ? "" : `  ${l}`)), `</${name}>`];
}
