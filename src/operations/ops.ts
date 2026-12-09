// Operations as data, one for each command (DESIGNS.md, "Operations are the only way a diagram changes",
// DECISIONS.md, "Operations over whole-file rewrites", "One command is one write, and running it twice changes
// nothing"). Each noun has `set`, which makes an object or changes the attributes it names, and `remove`, and some
// have `move` and a verb of their own. A field is a flag in camelCase and holds the flag's words as typed: `-` resets
// an attribute, a switch is `on` or `off`, and a list is comma separated. Each operation's schema checks the words
// against the value they stand for, and apply.ts carries the operation out. No operation takes a coordinate.

import { z } from "zod";
import type { OpError } from "../core/errors.ts";
import { STYLE_OPS } from "../objects/classes/style.ts";
import { TYPE_OPS } from "../objects/classes/type.ts";
import { DIAGRAM_OPS } from "../objects/diagram.ts";
import { EDGE_OPS } from "../objects/edges/edge.ts";
import { closest } from "../objects/file/suggest.ts";
import {
  flagOf,
  isWords,
  listOf,
  numberOf,
  RESET,
  type Spec,
  type Words,
} from "../objects/file/words.ts";
import { OP_KEYS } from "../objects/file-fields.ts";
import { opIssuesToErrors, show } from "../objects/issues.ts";
import { LEGEND_OPS } from "../objects/legend/legend.ts";
import { MARK_OPS } from "../objects/nodes/mark.ts";
import { NODE_OPS } from "../objects/nodes/node.ts";
import { COLUMN_OPS } from "../objects/regions/column.ts";
import { GROUP_OPS } from "../objects/regions/group.ts";
import { LANE_OPS } from "../objects/regions/lane.ts";
import { LAYER_OPS } from "../objects/regions/layer.ts";
import { WALL_OPS } from "../objects/regions/wall.ts";
import { LABEL_OPS } from "../objects/texts/label.ts";
import { NOTE_OPS } from "../objects/texts/note.ts";
import { TEXT_OPS } from "../objects/texts/text.ts";

/** Each operation, by name, in the order the help lists the nouns. */
const SPECS = {
  ...DIAGRAM_OPS,
  ...LAYER_OPS,
  ...NODE_OPS,
  ...EDGE_OPS,
  ...GROUP_OPS,
  ...LANE_OPS,
  ...COLUMN_OPS,
  ...WALL_OPS,
  ...NOTE_OPS,
  ...TEXT_OPS,
  ...LABEL_OPS,
  ...MARK_OPS,
  ...LEGEND_OPS,
  ...TYPE_OPS,
  ...STYLE_OPS,
};

export type OpName = keyof typeof SPECS;
export const OP_NAMES = Object.keys(SPECS) as OpName[];

/** What an operation's field holds: words, ids, or a switch without words. */
type Value<F> = F extends Words ? string : F extends z.ZodType ? z.output<F> : never;

type SpecOf<N extends OpName> = (typeof SPECS)[N];
type Needed<N extends OpName> = SpecOf<N>["required"][number];

/** One operation: its name, the ids it names, and its flags. */
export type OpOf<N extends OpName> = { op: N } & (SpecOf<N> extends { ids: Words }
  ? { ids: string[] }
  : unknown) & {
    -readonly [K in keyof SpecOf<N>["fields"] as K extends Needed<N> ? K : never]: Value<
      SpecOf<N>["fields"][K]
    >;
  } & {
    -readonly [K in keyof SpecOf<N>["fields"] as K extends Needed<N> ? never : K]?: Value<
      SpecOf<N>["fields"][K]
    >;
  };

export type Op = { [N in OpName]: OpOf<N> }[OpName];

/** The schema of an operation's shape: which fields it takes, and of what type. */
function shape(name: string, s: Spec): z.ZodType {
  const fields: Record<string, z.ZodType> = { op: z.literal(name) };
  if (s.ids !== undefined) fields.ids = z.array(z.string()).min(1);
  for (const [k, f] of Object.entries(s.fields)) {
    const t = isWords(f) ? z.string() : f;
    fields[k] = s.required.includes(k) ? t : t.optional();
  }
  return z.strictObject(fields);
}

const SHAPES = Object.fromEntries(
  Object.entries(SPECS).map(([name, s]) => [name, shape(name, s as Spec)]),
) as Record<OpName, z.ZodType>;

for (const [name, schema] of Object.entries(SHAPES)) {
  OP_KEYS[name] = Object.keys((schema as z.ZodObject).shape);
}

/** The errors of one value of a field, named by the field. */
function checkOne(w: Words, field: string, v: string, index: number): OpError[] {
  const r = w.check.safeParse(w.number ? numberOf(v) : v);
  if (r.success) return [];
  const issues = r.error.issues.map((x) => ({ ...x, path: [field] }));
  return opIssuesToErrors(issues, { [field]: v }, index);
}

/** The errors of a field's words. */
function checkWords(w: Words, field: string, v: string, index: number): OpError[] {
  if (w.reset && v === RESET) return [];
  if (w.marks) {
    if (v === RESET) return [];
    const items = listOf(v);
    const signed = items.filter((x) => x.startsWith("+") || x.startsWith("-"));
    if (items.length === 0 || (signed.length > 0 && signed.length < items.length)) {
      return [
        { code: "bad-value", index, field, found: v, facts: { allowed: ["a,b", "+a", "-a", "-"] } },
      ];
    }
    return items.flatMap((x) => checkOne(w, field, signed.length > 0 ? x.slice(1) : x, index));
  }
  if (w.list) {
    const items = listOf(v);
    if (items.length === 0)
      return [{ code: "empty-value", index, field, found: v, facts: { min: 1 } }];
    return items.flatMap((x) => checkOne(w, field, x, index));
  }
  return checkOne(w, field, v, index);
}

/** A shell's "a\\nb" stays two characters, and a text holds no backslash-n by intent. */
const TEXTS = ["label", "sublabel", "text", "title", "subtitle", "caption"];

/** Parses one operation, reporting errors with the operation's index and its fields named as flags. */
export function parseOp(raw: unknown, index: number): Op | OpError[] {
  const name = opName(raw, index);
  if (typeof name !== "string") return name;
  const parsed = SHAPES[name].safeParse(raw);
  if (!parsed.success) return asFlags(opIssuesToErrors(parsed.error.issues, raw, index));
  const op = Object.fromEntries(
    Object.entries(parsed.data as Record<string, unknown>).filter(([, v]) => v !== undefined),
  );
  const errors = wordErrors(SPECS[name] as Spec, op, index);
  if (errors.length > 0) return asFlags(errors);
  for (const k of TEXTS) {
    const v = op[k];
    if (typeof v === "string") op[k] = v.replaceAll("\\n", "\n");
  }
  return op as Op;
}

/** The name of the operation `raw` asks for, or the refusal of one that names none or an unknown one. */
function opName(raw: unknown, index: number): OpName | OpError[] {
  const name = (raw as { op?: unknown } | null)?.op;
  if (raw === null || typeof raw !== "object" || Array.isArray(raw) || typeof name !== "string") {
    return [{ code: "bad-op", index, field: "op", found: show(raw), facts: { allowed: OP_NAMES } }];
  }
  if (!(name in SPECS)) {
    return [
      {
        code: "unknown-op",
        index,
        field: "op",
        found: name,
        facts: { likely: closest(name, OP_NAMES, 2) },
      },
    ];
  }
  return name as OpName;
}

/** Errors with their fields named as the flags that set them. */
const asFlags = (errors: OpError[]) =>
  errors.map((e) => (e.field === undefined ? e : { ...e, field: flagOf(e.field) }));

/** The errors of the words an operation's ids and fields hold, ids first. */
function wordErrors(s: Spec, op: Record<string, unknown>, index: number): OpError[] {
  const errors: OpError[] = [];
  if (s.ids !== undefined) {
    for (const id of op.ids as string[]) errors.push(...checkWords(s.ids, "id", id, index));
  }
  for (const [k, f] of Object.entries(s.fields)) {
    const v = op[k];
    if (typeof v === "string" && isWords(f)) errors.push(...checkWords(f, k, v, index));
  }
  return errors;
}
