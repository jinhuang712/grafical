// What every noun's file uses: the shape of a noun and its verbs, the flags that many verbs share, and the pieces
// of a `show` line.

import { helpLine } from "../../objects/file/held.ts";
import { likeOf, STYLE_MARKS } from "../../objects/file/style-attributes.ts";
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

/** The `--style` flag of a noun: the styles it marks. */
export const STYLE: Flag = helpLine("style", STYLE_MARKS.help);

/** The `--like` flag of a noun: follow another one's look. */
export const like = (noun: string): Flag => helpLine("like", likeOf(noun).help);

/** The flags that place a new or moved object among its siblings: first, last, before or after one. */
export const place = (noun: string, made: string): Flag[] => [
  ["--first", `first ${made}`],
  ["--last", `last ${made}`],
  [`--before <${noun}>`, `before this ${noun}`],
  [`--after <${noun}>`, `after this ${noun}`],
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
  /** The style's attributes its object holds itself, which it also takes as flags of their own (specs/decisions, "Every attribute of a style may be set on the object itself"). */
  own?: readonly string[];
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

/** What an object holds of a style's attributes `own` itself, each as its flag and its value (specs/decisions, "Every attribute of a style may be set on the object itself"). */
export function owned(
  own: readonly string[],
  o: object | undefined,
  as = (k: string, v: unknown) => ` ${k}=${v}`,
) {
  const v = (o ?? {}) as Record<string, unknown>;
  return own
    .filter((k) => v[k] !== undefined)
    .map((k) => as(kebab(k), v[k]))
    .join("");
}

/** The styles an object marks, in the order it marks them (specs/decisions, "Styles set spacing as CSS does, and a later style wins"). */
export const styled = (o: { style?: string[] }) =>
  o.style === undefined ? "" : ` [style ${o.style.join(",")}]`;
