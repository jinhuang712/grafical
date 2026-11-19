// The command line a caller meets (specs/decisions, "Every noun is changed by `--set`, `--move` and `--remove`", "One
// name for each thing, and a name says what it is"): `grafical -f <file> edge --look <id>`. Inside, each verb stays a
// subcommand of its noun that takes the file first, so that commander parses its arguments, options and help. This file
// turns the words one way on the way in, and tells commander how to print a usage line and a list of verbs on the way
// out. The words of a help page are written as a caller types them.

import { type Command, Help, type HelpConfiguration } from "commander";

/** The nouns that hold verbs. */
export const NOUNS = [
  "diagram",
  "layer",
  "node",
  "edge",
  "group",
  "lane",
  "column",
  "wall",
  "note",
  "text",
  "label",
  "mark",
  "legend",
  "type",
  "style",
];

/** The commands of a file with no noun. */
export const FILE_COMMANDS = ["show", "diff", "check", "render", "view"];

/** A command's name as a caller writes it: `node move` is `node --move`, and one word stays one word. */
export function surfaceName(name: string): string {
  const [noun, verb] = name.split(" ");
  return noun !== undefined && verb !== undefined && NOUNS.includes(noun)
    ? `${noun} --${verb}`
    : name;
}

/** What a call needs and did not give. */
export interface Unread {
  field: string;
  found?: string;
  /** The command a caller meant, when the verb exists in the old form. */
  likely?: string;
}

const isHelp = (w: string | undefined) => w === "-h" || w === "--help";

/** Takes `-f <file>` out of the words and gives the file: none when not given, or a refusal when it has no value. */
function takeFile(words: string[]): string | undefined | Unread {
  const at = words.findIndex((w) => w === "-f" || w === "--file");
  if (at < 0) return undefined;
  const file = words[at + 1];
  if (file === undefined) return { field: "--file" };
  words.splice(at, 2);
  return file;
}

/**
 * The words as the parser reads them: the file after the verb, the verb a subcommand. A call's first flag after its
 * noun is its verb, so `edge --weight a --weight 2` has one verb and one value.
 */
export function inward(args: readonly string[]): string[] | Unread {
  const words = [...args];
  const file = takeFile(words);
  if (typeof file === "object") return file;
  const [first, ...rest] = words;
  if (first === undefined || isHelp(first) || first === "guide" || first === "library")
    return words;
  if (NOUNS.includes(first)) return nounWords(words, file);
  if (FILE_COMMANDS.includes(first)) {
    if (isHelp(rest[0])) return words;
    if (file === undefined) return { field: "--file" };
    return [first, file, ...rest];
  }
  return words;
}

/** A noun's call as the parser reads it: its first flag the verb, then the file, then the rest. */
function nounWords(words: string[], file: string | undefined): string[] | Unread {
  const [first, flag, ...after] = words as [string, ...string[]];
  if (flag === undefined || isHelp(flag)) return words;
  if (!flag.startsWith("--")) {
    const meant =
      known.get(first)?.has(flag) === true ? surfaceName(`${first} ${flag}`) : undefined;
    return { field: "verb", found: flag, ...(meant === undefined ? {} : { likely: meant }) };
  }
  const verb = flag.slice(2);
  if (isHelp(after[0])) return [first, verb, ...after];
  if (file === undefined) return { field: "--file" };
  return [first, verb, file, ...after];
}

/** Every verb a noun has, by its subcommand's name. */
const known = new Map<string, Set<string>>();

/** Tells this file which commands exist, so that a verb typed without its dashes is answered with the command meant. */
export function learn(names: readonly string[]): void {
  for (const name of names) {
    const [noun, verb] = name.split(" ");
    if (noun === undefined || verb === undefined) continue;
    known.set(noun, (known.get(noun) ?? new Set()).add(verb));
  }
}

/** The parser's own help, which names a command by its subcommands. */
const inner = new Help();

/** Whether a command sits on the program itself: a noun, or a command of a file. */
const atTop = (c: Command): boolean => c.parent !== null && c.parent.parent === null;

/** The noun of a verb, or undefined for a command that is no verb. */
const nounOf = (c: Command): string | undefined =>
  c.parent !== null && atTop(c.parent) && NOUNS.includes(c.parent.name())
    ? c.parent.name()
    : undefined;

/** The words a command takes after its file as the parser's usage writes them, such as ` <ids>`. */
const afterFile = (c: Command): string => c.usage().split("<file>")[1] ?? "";

/**
 * The parser's help in the form a command is typed: its usage line and its list of verbs. The pages' own words are
 * written in that form already. The program takes it before any command is added, since a command takes its parent's
 * help as it is made.
 */
export const SURFACE_HELP: HelpConfiguration = {
  commandUsage(c) {
    const name = c.name();
    const noun = nounOf(c);
    if (noun !== undefined) return `grafical -f <file> ${noun} --${name}${afterFile(c)} [options]`;
    if (atTop(c) && NOUNS.includes(name)) return `grafical -f <file> ${name} --<verb> [options]`;
    if (atTop(c) && FILE_COMMANDS.includes(name))
      return `grafical -f <file> ${name}${afterFile(c)} [options]`;
    return inner.commandUsage(c);
  },
  subcommandTerm(c) {
    if (nounOf(c) !== undefined) return `--${c.name()}${afterFile(c)}`;
    if (atTop(c) && FILE_COMMANDS.includes(c.name())) return `${c.name()}${afterFile(c)}`;
    return inner.subcommandTerm(c);
  },
  // A list's descriptions keep the column that the parser's own terms give them, which name the options and the file.
  longestSubcommandTermLength(c, helper) {
    return Math.max(
      0,
      ...helper.visibleCommands(c).map((x) => helper.displayWidth(inner.subcommandTerm(x))),
    );
  },
};
