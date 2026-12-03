// What every noun's file uses: the shape of a noun and its verbs, and the flags that many verbs share.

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
