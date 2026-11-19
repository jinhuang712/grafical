// The nouns and their verbs (specs/decisions, "Every noun is changed by `--set`, `--move` and `--remove`", "One command is one write, and running it
// twice changes nothing"): every noun has --set, which makes an object or changes the attributes it names, and
// --remove, and some have --move and a verb of their own. One flag sets one attribute, named as the file's.

import { existsSync } from "node:fs";
import { type Command, Option } from "commander";
import { OWN_KEYS, type OwnSort } from "../../model/objects/style.ts";
import type { OpName } from "../../model/ops.ts";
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

/** What each style attribute's flag takes. */
const OWN_VALUE: Record<string, string> = {
  fill: "<color>",
  border: "<color>",
  borderWidth: "<n>",
  color: "<color>",
};

/** The width the help wraps at. */
const HELP_WIDTH = 80;

/**
 * The one line of a page that names the style flags a noun takes, each as `style --set` takes it and over the styles
 * its object marks; they are left out of the options so that the page stays short.
 */
function ownLine(sort: OwnSort): string {
  const head =
    sort === "label"
      ? "Style flags of an edge's label, as style --set takes them, over its styles:"
      : "Style flags, as style --set takes them, over its styles:";
  const words = [...head.split(" "), ...OWN_KEYS[sort].map(kebab)];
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

/** The nouns, each with its verbs, on the program. */
export function addNouns(program: Command, write: Write, json: (c: Command) => Command): void {
  const nouns = new Map<string, Command>();
  for (const v of VERBS) {
    let noun = nouns.get(v.noun);
    if (noun === undefined) {
      const verbs = VERBS.filter((x) => x.noun === v.noun).map((x) => x.verb);
      noun = program.command(v.noun).description(`${NOUN_ABOUT[v.noun]}: ${verbs.join(", ")}`);
      nouns.set(v.noun, noun);
    }
    const c = noun.command(v.verb).description(v.about).argument("<file>");
    for (const [name, what] of v.args) c.argument(name, what);
    for (const [flag, what] of v.flags) c.option(flag, what);
    for (const [flag, what] of v.required ?? []) c.requiredOption(flag, what);
    const own = v.own === undefined ? [] : OWN_KEYS[v.own];
    for (const k of own) {
      c.addOption(new Option(`${kebab(k)} ${OWN_VALUE[k] ?? "<px>"}`).hideHelp());
    }
    if (v.own !== undefined) c.addHelpText("after", `\n${ownLine(v.own)}`);
    const fields = [...v.flags, ...(v.required ?? [])].map(([flag]) => camel(flag)).concat(own);
    const op = `${v.noun}.${v.verb}` as OpName;
    json(c).action(async (file: string, ...rest: unknown[]) => {
      const opts = rest[v.args.length] as Opts;
      const raw: Record<string, unknown> = { op };
      v.args.forEach(([name], i) => {
        const key = camel(name.replace(/[<>[\].]/g, ""));
        const given = rest[i] as string;
        raw[key] = key === "ids" ? split(given) : given;
      });
      for (const f of fields) {
        const given = opts[f];
        if (given === undefined || given === false) continue;
        raw[f] = f === "nodes" ? split(given as string) : given;
      }
      await write(file, raw, opts, op === "diagram.set" && !existsSync(file) ? "create" : "change");
    });
  }
}

function split(s: string): string[] {
  return s
    .split(",")
    .map((x) => x.trim())
    .filter((x) => x !== "");
}
