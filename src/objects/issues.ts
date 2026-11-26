// Turns zod issues into OpErrors (DESIGNS.md, "Every write is checked, and each defect has an owner").

import type { z } from "zod";
import type { Facts, OpError } from "../core/errors.ts";
import { STEP_NUMBER_MAX, WEIGHT_MAX, WEIGHT_MIN } from "./edge.ts";
import { ID_NODE, ID_SUFFIX, STEP_NUMBER, WEIGHT } from "./file/fields.ts";
import { closest, editDistance } from "./file/suggest.ts";
import { MARK_TEXT_MAX } from "./mark.ts";

/** The characters an id may hold. */
const ID_CHARS = ["a-z", "0-9", ".", "_", "-"];

/** The longest a found value is shown in an error, so that a record stays one short line. */
const SHOW_MAX = 60;

/** What a value cut short to `SHOW_MAX` ends with. */
const SHOW_CUT = "...";

/** A found value counts as a misspelling of an allowed one when at most one letter in this many differs. */
const LETTERS_PER_SLIP = 3;

/** A value lowercased, with other characters than an id holds as hyphens, or nothing for a value that is no text. */
function idLike(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  return v
    .toLowerCase()
    .replace(/->/g, "-")
    .replace(/[^a-z0-9._-]+/g, "-");
}

/** The likely id offered for `v`: none when it is empty or the same as `v`. */
const offered = (v: unknown, id: string | undefined): string[] =>
  id === undefined || id === "" || id === v ? [] : [id];

/** The id an agent most likely meant: lowercase, with other characters as hyphens and none at the ends. */
const likelyId = (v: unknown): string[] => offered(v, idLike(v)?.replace(/^-+|-+$/g, ""));

/** The suffix an agent most likely meant: as an id, but keeping its hyphens at the ends. */
const likelySuffix = (v: unknown): string[] => offered(v, idLike(v));

/** A found value as an error shows it: text as it is, anything else as JSON, cut short past `SHOW_MAX`. */
export function show(v: unknown): string {
  if (v === undefined) return "";
  const s = typeof v === "string" ? v : (JSON.stringify(v) ?? String(v));
  return s.length > SHOW_MAX ? `${s.slice(0, SHOW_MAX - SHOW_CUT.length)}${SHOW_CUT}` : s;
}

/** The value at `path` in `raw`, or nothing where the path leads nowhere. */
function getPath(raw: unknown, path: readonly PropertyKey[]): unknown {
  let cur: unknown = raw;
  for (const key of path) {
    if (cur === null || typeof cur !== "object") return undefined;
    cur = (cur as Record<PropertyKey, unknown>)[key];
  }
  return cur;
}

/** `layers[0].nodes[1].kind`. */
export function fieldName(path: readonly PropertyKey[]): string {
  let out = "";
  for (const key of path) {
    if (typeof key === "number") out += `[${key}]`;
    else out += out === "" ? String(key) : `.${String(key)}`;
  }
  return out;
}

function expectedType(issue: z.core.$ZodIssue): string | undefined {
  const e = (issue as { expected?: unknown }).expected;
  return typeof e === "string" ? e : undefined;
}

/** How an error names the field of an issue at `path`, and of a key found there. */
interface Naming {
  field: (path: readonly PropertyKey[]) => string | undefined;
  key: (path: readonly PropertyKey[], key: string) => string;
}

/** A diagram's fields are named by their whole path, as `name` gives it: `layers[0].nodes[1].kind`. */
const byPath = (name: (path: readonly PropertyKey[]) => string): Naming => ({
  field: name,
  key: (path, key) => name([...path, key]),
});

/** An operation's fields are named by the last step of their path alone, as its flags are. */
const BY_LEAF: Naming = {
  field: (path) => (path.length ? String(path[path.length - 1]) : undefined),
  key: (_path, key) => key,
};

/**
 * The errors of a diagram's issues: `raw` is the whole input the schema was run on, `index` the operation index and
 * `name` the name of a place in it.
 */
export const issuesToErrors = (
  issues: readonly z.core.$ZodIssue[],
  raw: unknown,
  index: number,
  name: (path: readonly PropertyKey[]) => string = fieldName,
) => issues.flatMap((issue) => issueErrors(issue, raw, index, byPath(name)));

/** The errors of an operation's issues, each named by its field alone. */
export const opIssuesToErrors = (
  issues: readonly z.core.$ZodIssue[],
  raw: unknown,
  index: number,
) => issues.flatMap((issue) => issueErrors(issue, raw, index, BY_LEAF));

/** Where an issue lies: the operation's index, its field when it has one, and the value found there. */
interface IssueAt {
  index: number;
  base: { field?: string };
  found: unknown;
}

/** The errors of one issue, in the order its sort is tried. */
function issueErrors(
  issue: z.core.$ZodIssue,
  raw: unknown,
  index: number,
  naming: Naming,
): OpError[] {
  const path = issue.path;
  const field = naming.field(path);
  const at: IssueAt = {
    index,
    base: field === undefined || field === "" ? {} : { field },
    found: getPath(raw, path),
  };
  if (issue.code === "unrecognized_keys") return unknownKeys(issue, raw, at, naming);
  if (issue.code === "invalid_value") return [badChoice(issue, raw, at)];
  return [messageError(issue, at) ?? codeError(issue, at)];
}

/** A `bad-value` error with its facts. */
const badValue = (at: IssueAt, facts: Facts): OpError => ({
  code: "bad-value",
  index: at.index,
  ...at.base,
  found: show(at.found),
  facts,
});

/** An `unknown-field` error for each key the object at the issue's path does not take, with the keys it does. */
function unknownKeys(
  issue: z.core.$ZodIssue,
  raw: unknown,
  at: IssueAt,
  naming: Naming,
): OpError[] {
  const keys = (issue as { keys: string[] }).keys;
  const fields = knownKeys(raw, issue.path);
  return keys.map((key) => ({
    code: "unknown-field",
    index: at.index,
    field: naming.key(issue.path, key),
    found: key,
    facts: {
      allowed: fields,
      likely: closest(key, fields, 2),
    },
  }));
}

/** A value outside the allowed ones: a kind agents guess gives its likely meaning, as does a value a few letters off. */
function badChoice(issue: z.core.$ZodIssue, raw: unknown, at: IssueAt): OpError {
  const values = ((issue as { values?: unknown[] }).values ?? []).map(String);
  return choiceError(raw, issue.path, at, values);
}

/** The error of a value at `path` that is none of `values`. */
function choiceError(
  raw: unknown,
  path: readonly PropertyKey[],
  at: IssueAt,
  values: string[],
): OpError {
  const field = at.base.field;
  const facts =
    field === "kind" || field?.endsWith(".kind")
      ? guessedKind(raw, path, at.found, values)
      : { allowed: values };
  return badValue(
    at,
    facts.likely === undefined ? { ...facts, ...nearValue(at.found, values) } : facts,
  );
}

/**
 * The error of a diagram's value at `path` that is none of `values`, as the schema refuses a value it lists: for a
 * value whose list the theme gives, such as a node's type, which the schema cannot hold.
 */
export function badFileChoice(
  raw: unknown,
  path: readonly PropertyKey[],
  values: string[],
  index: number,
  name: (path: readonly PropertyKey[]) => string = fieldName,
): OpError {
  const field = name(path);
  const at: IssueAt = {
    index,
    base: field === undefined || field === "" ? {} : { field },
    found: getPath(raw, path),
  };
  return choiceError(raw, path, at, values);
}

/** The error of an issue that a field's own check names by its message, or nothing for another issue. */
function messageError(issue: z.core.$ZodIssue, at: IssueAt): OpError | undefined {
  const message = issue.message;
  if (message === ID_NODE || message === ID_SUFFIX) {
    return {
      code: "bad-id",
      index: at.index,
      ...at.base,
      found: show(at.found),
      facts: {
        allowed: ID_CHARS,
        likely: message === ID_SUFFIX ? likelySuffix(at.found) : likelyId(at.found),
      },
    };
  }
  // The stylesheet's own levels are checked once it is read; these are the built-in ones.
  if (message === WEIGHT) {
    return badValue(at, { allowed: ["thin", "thick", "heavy"], min: WEIGHT_MIN, max: WEIGHT_MAX });
  }
  if (message === STEP_NUMBER) return badValue(at, { min: 1, max: STEP_NUMBER_MAX });
  if (issue.code === "invalid_union" || message === "mark-too-long") return markError(at);
  return undefined;
}

/** A mark is a text or a file: a string that is refused is too long (specs/decisions, "Marks of any kind"). */
function markError(at: IssueAt): OpError {
  if (typeof at.found === "string") {
    return {
      code: "mark-too-long",
      index: at.index,
      ...at.base,
      found: show(at.found),
      facts: { max: MARK_TEXT_MAX },
    };
  }
  return {
    code: "bad-mark",
    index: at.index,
    ...at.base,
    found: show(at.found),
    facts: { allowed: ["text", "file"], type: "string" },
  };
}

/** The error of an issue by its zod code: a wrong type, a number out of range or off its grid, or an empty value. */
function codeError(issue: z.core.$ZodIssue, at: IssueAt): OpError {
  if (issue.code === "invalid_type") return typeError(issue, at);
  // A number below its range, such as a border width of -1, is a wrong value and not an empty one.
  if (issue.code === "too_small" && issue.origin === "number") {
    return badValue(at, { min: Number(issue.minimum) });
  }
  if (issue.code === "too_big" && issue.origin === "number") {
    return badValue(at, { max: Number(issue.maximum) });
  }
  if (issue.code === "not_multiple_of" && Number.isFinite(Number(at.found))) {
    return offGrid(at, Number(issue.divisor));
  }
  if (issue.code === "too_small") {
    return {
      code: "empty-value",
      index: at.index,
      ...at.base,
      found: show(at.found),
      facts: { min: 1 },
    };
  }
  return { code: "invalid", index: at.index, ...at.base, found: show(at.found) };
}

/** A value of the wrong type, or a missing one, with the type the field takes. */
function typeError(issue: z.core.$ZodIssue, at: IssueAt): OpError {
  const type = expectedType(issue);
  return {
    code: at.found === undefined ? "missing-field" : "bad-type",
    index: at.index,
    ...at.base,
    found: show(at.found),
    ...(type !== undefined ? { facts: { type } } : {}),
  };
}

/**
 * A margin or a gap off its grid: the two values of the grid beside it, the nearer first. A flag's value comes as its
 * word, and a file's as a number.
 */
function offGrid(at: IssueAt, step: number): OpError {
  const value = Number(at.found);
  const below = Math.floor(value / step) * step;
  const beside = value - below <= step / 2 ? [below, below + step] : [below + step, below];
  return badValue(at, { likely: beside.map(String), allowed: [`multiples of ${step}`] });
}

/** An allowed value a few letters from the one found, as its likely meaning: servise is service. */
function nearValue(found: unknown, values: string[]): Facts {
  if (typeof found !== "string") return {};
  const [near] = closest(found, values, 1);
  if (near === undefined) return {};
  return editDistance(found, near) <= Math.max(1, Math.floor(found.length / LETTERS_PER_SLIP))
    ? { likely: [near] }
    : {};
}

/** Kinds agents guess, and the kind each most likely means, for nodes and for edges. */
const NODE_GUESS: Record<string, string[]> = {
  // A flowchart's Start and End are terminals; a state machine's are initial and final.
  start: ["terminal", "initial"],
  end: ["terminal", "final"],
  process: ["service"],
  step: ["service"],
  task: ["service"],
  app: ["service"],
  database: ["store"],
  db: ["store"],
  cache: ["store"],
  topic: ["queue"],
  stream: ["queue"],
  user: ["actor"],
  person: ["actor"],
  question: ["decision"],
  condition: ["decision"],
};
const EDGE_GUESS: Record<string, string> = {
  request: "call",
  sync: "call",
  message: "async",
  event: "async",
  flow: "data",
  sometimes: "optional",
  relation: "link",
  // How the edges of a kind look, given as the kind.
  solid: "call",
  dashed: "async",
  dotted: "optional",
  plain: "link",
};

// How a group is drawn, given as the look.
const GROUP_GUESS: Record<string, string> = {
  dashed: "boundary",
  solid: "group",
};

const GUESSES: Record<"node" | "edge" | "group", Record<string, string | string[]>> = {
  node: NODE_GUESS,
  edge: EDGE_GUESS,
  group: GROUP_GUESS,
};

/** What an unknown type likely meant: a guess agents make, or a built-in or own name a few letters off. */
export function likelyType(
  found: string,
  kinds: readonly string[],
  own: string[],
  sort: "node" | "edge" | "group",
): string[] {
  const guess = GUESSES[sort][found.toLowerCase()];
  if (guess !== undefined) return typeof guess === "string" ? [guess] : guess;
  return closest(found, [...kinds, ...own], 1);
}

/** The kinds of the values allowed, with the kind a guess agents make likely meant, for an edge, a group or a node. */
function guessedKind(
  raw: unknown,
  path: readonly PropertyKey[],
  found: unknown,
  values: string[],
): Facts {
  const op = getPath(raw, ["op"]);
  const on = (sort: string) =>
    (typeof op === "string" && op.startsWith(`${sort}.`)) || path.includes(`${sort}s`);
  const key = typeof found === "string" ? found.toLowerCase() : undefined;
  const guesses = GUESSES[guessedSort(on)];
  const guess = key === undefined ? undefined : guesses[key];
  if (guess === undefined) return { allowed: values };
  return { allowed: values, likely: typeof guess === "string" ? [guess] : guess };
}

/** The sort a kind is guessed for: an edge's or a group's when the issue lies on one, and a node's otherwise. */
function guessedSort(on: (sort: string) => boolean): "node" | "edge" | "group" {
  if (on("edge")) return "edge";
  if (on("group")) return "group";
  return "node";
}

/** The keys a diagram's objects take, by the list that holds them, where an unknown key lists them. */
const FILE_KEYS: Record<string, string[]> = {
  groups: ["id", "label", "sublabel", "in"],
  layers: ["id", "label", "nodes"],
  edges: ["id", "from", "to", "kind", "label"],
};

/** The set of known keys of the object at `path`, found by its shape: an operation's or a diagram's object's. */
function knownKeys(raw: unknown, path: readonly PropertyKey[]): string[] {
  const op = (raw as { op?: unknown } | null)?.op;
  const opKeys = typeof op === "string" ? (OP_KEYS[op] ?? []) : undefined;
  if (path.length === 0 && opKeys !== undefined) return opKeys;
  return fileKeys(path) ?? opKeys ?? [];
}

/** The keys of the diagram's object at `path`, or nothing where its shape does not say. */
function fileKeys(path: readonly PropertyKey[]): string[] | undefined {
  if (path.length === 0) {
    return ["grafical", "title", "subtitle", "note", "layers", "groups", "edges"];
  }
  const last = path[path.length - 1];
  const parent = path[path.length - 2];
  if (parent === "nodes") {
    return ["id", "label", "kind", "sublabel", "size", "align", "group", "marks"];
  }
  if (last !== undefined && typeof last !== "number") return undefined;
  return typeof parent === "string" && Object.hasOwn(FILE_KEYS, parent)
    ? FILE_KEYS[parent]
    : undefined;
}

// Filled in by ops.ts, so that an unknown field in an operation lists the right fields.
export const OP_KEYS: Record<string, string[]> = {};
