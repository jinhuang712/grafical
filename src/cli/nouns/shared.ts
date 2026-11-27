// What every noun's file uses: the shape of a noun and its verbs, the flags that many verbs share, and the pieces
// of a `show` line.

import { OWN_KEYS, type OwnSort } from "../../objects/file/style-attributes.ts";
import type { WriteMode } from "../../pipeline/pipeline.ts";

/** A command's options, by name. */
export type Opts = Record<string, unknown>;
/** Runs an operation built from a command's flags through the shared write path. */
export type Write = (
  file: string,
  raw: Record<string, unknown>,
  opts: Opts,
  mode?: WriteMode,
) => Promise<void>;

/** An option: its flag with its value, and what it says. */
export type Flag = [string, string];

export const STYLE: Flag = [
  "--style <styles>",
  "mark styles: a,b exactly these, +a adds one, -a takes one away, - clears them",
];

/** The `--like` flag of a noun: follow another one's look. */
export const like = (noun: string): Flag => [
  `--like <${noun}>`,
  `follow another ${noun}'s look; - lets go`,
];

/** The flags that place a new or moved object among its siblings: first, last, before or after one. */
export const place = (noun: string, made: string): Flag[] => [
  ["--first", `first ${made}`],
  ["--last", `last ${made}`],
  [`--before <${noun}>`, `before this ${noun}`],
  [`--after <${noun}>`, `after this ${noun}`],
];

/** The flags that attach a node to a side of another, both given together. */
export const ATTACH: Flag[] = [
  ["--attach <node>", "attached to a side of this node, in no layer, and moves with it"],
  ["--side <side>", "top-left, top, top-right, left, right, bottom-left, bottom or bottom-right"],
];

export const STEPS: Flag[] = [
  ["--from <node>", "placed by steps from this node, in no layer, and moves with it"],
  ["--down <n>", "steps down from --from, 1 to 10"],
  ["--up <n>", "steps up"],
  ["--left <n>", "steps left"],
  ["--right <n>", "steps right"],
];

/** Every verb: its noun, its name, what it says, its arguments and its flags. */
export interface Verb {
  noun: string;
  verb: string;
  about: string;
  /** The arguments after the file, each named as the operation's field. */
  args: [string, string][];
  flags: Flag[];
  /** Options the call cannot leave out. */
  required?: Flag[];
  /** The sort whose style attributes it also takes as flags of their own (specs/decisions, "Every attribute of a style may be set on the object itself"). */
  own?: OwnSort;
}

/** The `<ids>` argument of a command, with what the ids name. */
export const IDS = (what: string): [string, string] => ["<ids>", what];

/** One help page: the paragraph under the usage, and the sections after the options. */
export type Page = { about?: string; after?: string };

/** A noun: what it is, its verbs with their flags, and the help page of each verb. */
export interface Noun {
  name: string;
  about: string;
  verbs: Verb[];
  pages: Record<string, Page>;
}

/** A field as the command line names it: borderWidth is border-width. */
export const kebab = (k: string) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/** What an object holds of a style's attributes itself, each as its flag and its value (specs/decisions, "Every attribute of a style may be set on the object itself"). */
export function owned(
  sort: OwnSort,
  o: object | undefined,
  as = (k: string, v: unknown) => ` ${k}=${v}`,
) {
  const v = (o ?? {}) as Record<string, unknown>;
  return OWN_KEYS[sort]
    .filter((k) => v[k] !== undefined)
    .map((k) => as(kebab(k), v[k]))
    .join("");
}

/** The styles an object marks, in the order it marks them (specs/decisions, "Styles set spacing as CSS does, and a later style wins"). */
export const styled = (o: { style?: string[] }) =>
  o.style === undefined ? "" : ` [style ${o.style.join(",")}]`;
