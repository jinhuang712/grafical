// The nouns and their verbs (specs/decisions, "Every noun is changed by `--set`, `--move` and `--remove`", "One command is one write, and running it
// twice changes nothing"): every noun has --set, which makes an object or changes the attributes it names, and
// --remove, and some have --move and a verb of their own. One flag sets one attribute, named as the file's.

import { type Command, Option } from "commander";
import { STYLE_ATTRIBUTES, type StyleKey } from "../../objects/file/style-attributes.ts";
import type { OpName } from "../../operations/ops.ts";
import type { Disk } from "../../pipeline/disk.ts";
import { column } from "./column.ts";
import { diagram } from "./diagram.ts";
import { edge } from "./edge.ts";
import { group } from "./group.ts";
import { label } from "./label.ts";
import { lane } from "./lane.ts";
import { layer } from "./layer.ts";
import { legend } from "./legend.ts";
import { mark } from "./mark.ts";
import { node } from "./node.ts";
import { note } from "./note.ts";
import type { Noun, Opts, Write } from "./shared.ts";
import { style } from "./style.ts";
import { text } from "./text.ts";
import { type } from "./type.ts";
import { wall } from "./wall.ts";

export const NOUNS: Noun[] = [
  diagram,
  layer,
  node,
  edge,
  group,
  lane,
  column,
  wall,
  note,
  text,
  label,
  mark,
  legend,
  type,
  style,
];

const VERBS = NOUNS.flatMap((n) => n.verbs);
const NOUN_ABOUT = Object.fromEntries(NOUNS.map((n) => [n.name, n.about]));

/** A field as its flag: borderWidth is --border-width. */
const kebab = (k: string) => `--${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;

/** What a style attribute's flag takes, as the style's table names its words. */
const ownWords = (k: string) => `<${STYLE_ATTRIBUTES.fields[k as StyleKey].help?.words}>`;

/** The width the help wraps at. */
const HELP_WIDTH = 80;

/**
 * The one line of a page that names the style flags a noun takes, each as `style --set` takes it and over the styles
 * its object marks; they are left out of the options so that the page stays short.
 */
function ownLine(noun: string, own: readonly string[]): string {
  const head =
    noun === "label"
      ? "Style flags of an edge's label, as style --set takes them, over its styles:"
      : "Style flags, as style --set takes them, over its styles:";
  const words = [...head.split(" "), ...own.map(kebab)];
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line === "" ? w : `${line} ${w}`;
    if (next.length > HELP_WIDTH && line !== "") {
      lines.push(line);
      line = `  ${w}`;
    } else line = next;
  }
  lines.push(line);
  return lines.join("\n");
}

const camel = (flag: string) =>
  flag
    .replace(/^--/, "")
    .replace(/ .*$/, "")
    .replace(/-([a-z])/g, (_, x: string) => x.toUpperCase());

/** A noun's command on the program, made the first time with the list of its verbs. */
function nounCommand(program: Command, nouns: Map<string, Command>, name: string): Command {
  const found = nouns.get(name);
  if (found !== undefined) return found;
  const verbs = VERBS.filter((x) => x.noun === name).map((x) => x.verb);
  const noun = program.command(name).description(`${NOUN_ABOUT[name]}: ${verbs.join(", ")}`);
  nouns.set(name, noun);
  return noun;
}

/** The operation a verb's call says: its arguments, then the flags given, each under its field. */
function rawOf(
  op: OpName,
  args: readonly (readonly [string, string])[],
  fields: string[],
  rest: unknown[],
): Record<string, unknown> {
  const opts = rest[args.length] as Opts;
  const raw: Record<string, unknown> = { op };
  args.forEach(([name], i) => {
    const key = camel(name.replace(/[<>[\].]/g, ""));
    const given = rest[i] as string;
    raw[key] = key === "ids" ? split(given) : given;
  });
  for (const f of fields) {
    const given = opts[f];
    if (given === undefined || given === false) continue;
    raw[f] = f === "nodes" ? split(given as string) : given;
  }
  return raw;
}

/**
 * Adds the attributes a verb's object holds itself as options left out of the help, with one line after it that
 * names them, and gives their fields.
 */
function addOwn(c: Command, v: (typeof VERBS)[number]): readonly string[] {
  const own = v.own;
  if (own === undefined) return [];
  for (const k of own) {
    c.addOption(new Option(`${kebab(k)} ${ownWords(k)}`).hideHelp());
  }
  c.addHelpText("after", `\n${ownLine(v.noun, own)}`);
  return own;
}

/** The nouns, each with its verbs, on the program. */
export function addNouns(
  program: Command,
  write: Write,
  json: (c: Command) => Command,
  disk: Disk,
): void {
  const nouns = new Map<string, Command>();
  for (const v of VERBS) {
    const noun = nounCommand(program, nouns, v.noun);
    const c = noun.command(v.verb).description(v.about).argument("<file>");
    for (const [name, what] of v.args) c.argument(name, what);
    for (const [flag, what] of v.flags) c.option(flag, what);
    for (const [flag, what] of v.required ?? []) c.requiredOption(flag, what);
    const own = addOwn(c, v);
    const fields = [...v.flags, ...(v.required ?? [])].map(([flag]) => camel(flag)).concat(own);
    const op = `${v.noun}.${v.verb}` as OpName;
    json(c).action(async (file: string, ...rest: unknown[]) => {
      const opts = rest[v.args.length] as Opts;
      const raw = rawOf(op, v.args, fields, rest);
      await write(
        file,
        raw,
        opts,
        op === "diagram.set" && !disk.exists(file) ? "create" : "change",
      );
    });
  }
}

function split(s: string): string[] {
  return s
    .split(",")
    .map((x) => x.trim())
    .filter((x) => x !== "");
}
