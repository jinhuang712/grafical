#!/usr/bin/env node
// The grafical command line (DESIGNS.md, "The command line comes first, and it holds all an agent needs"). Exit codes: 0 success, 1 an
// operation error or a defect, 2 a usage error.

import { Command, CommanderError } from "commander";
import { USAGE_CODES, type UsageCode } from "../core/error-codes.ts";
import { closest, editDistance } from "../objects/file/suggest.ts";
import { diskAt } from "../pipeline/disk.ts";
import { commandLine } from "../pipeline/source.ts";
import { type Answer, answerJson, answerText } from "./answer.ts";
import {
  addCheck,
  addDiff,
  addGuide,
  addLibrary,
  addRender,
  addShow,
  addView,
} from "./commands.ts";
import type { Context } from "./context.ts";
import { opCommands } from "./diff.ts";
import { PAGES, PROGRAM_ABOUT, PROGRAM_AFTER } from "./help.ts";
import { addNouns } from "./nouns/index.ts";
import { type Block, usageBlock } from "./problems.ts";
import { type Speaker, speaker, UsageError, usage } from "./speaker.ts";
import { inward, learn, SURFACE_HELP, surfaceName } from "./surface.ts";

/** A page's paragraph as the agent reads it: one line a paragraph, so that the help wraps it at 80 columns as it prints it. */
const paragraph = (text: string) => text.replace(/(\S)\n(?=\S)/g, "$1 ");

/**
 * Gives each command its help page (DECISIONS.md, "Help for the tool, guides for best practice"): the one-line description
 * stays the summary in its parent's list, and the page's paragraph and its sections show on its own help.
 */
function givePages(parent: Command, path: string[] = []): void {
  for (const c of parent.commands) {
    const at = [...path, c.name()];
    const page = PAGES[at.join(" ")];
    if (page?.about !== undefined) c.summary(c.description()).description(paragraph(page.about));
    if (page?.after !== undefined) c.addHelpText("after", page.after.trimEnd());
    givePages(c, at);
  }
}

/** Help prints this many columns wide on every terminal, so that it is the same text for every agent. */
const HELP_WIDTH = 80;

/** The command line for a run, every command and its help, with how its commands answer. */
function assemble(ctx: Context): { program: Command; io: Speaker } {
  const program = new Command("grafical").configureHelp(SURFACE_HELP);
  program
    .exitOverride()
    .configureOutput({
      writeOut: ctx.out,
      writeErr: ctx.err,
      // The same help on every terminal, so that it is the same text for every agent.
      getOutHelpWidth: () => HELP_WIDTH,
      getErrHelpWidth: () => HELP_WIDTH,
      // Plain text whatever the streams are, so that a run does not ask the process what its streams are.
      getOutHasColors: () => false,
      getErrHasColors: () => false,
      // The parser's sentence is replaced by a record in run().
      outputError: () => {},
    })
    .showHelpAfterError(false)
    .addHelpText("after", PROGRAM_AFTER.trimEnd());

  const json = (c: Command): Command => c.option("--json", "print the report as JSON");
  const disk = diskAt(ctx.cwd);
  const io = speaker(ctx, disk);
  addNouns(program, io.write, json, disk);
  addShow(program, json, io);
  addDiff(program, json, io, ctx);
  addCheck(program, json, io);
  addRender(program, json, io);
  addView(program, io);
  addGuide(program, io);
  addLibrary(program, io);

  // Every command that writes may be tried first: with --try it writes nothing and prints the counts before and after.
  for (const [, c] of opCommands(program)) {
    c.option("--try", "print the counts before and after, and write nothing");
  }
  // The help says commands as the command line takes them, so it learns their names first.
  learn(program.commands.flatMap((c) => c.commands.map((s) => `${c.name()} ${s.name()}`)));
  program.description(paragraph(PROGRAM_ABOUT));
  givePages(program);
  // A command's page is <command> --help, the one way to it: commander's own help command would be a second, which
  // takes one word and prints the entry page for a wrong one.
  for (const c of [program, ...program.commands]) c.helpCommand(false);
  return { program, io };
}

/**
 * The command line of a run, every command and its help; the tests read it too. Each problem names the run's words as
 * its source where nothing else caused it.
 */
export function build(ctx: Context): Command {
  return assemble(ctx).program;
}

/**
 * Prints a usage error as any refusal is said (DECISIONS.md, "Refusals say what happened and which commands can
 * change it"): with --json its object on standard output, else its text on standard error.
 */
function sayUsage(ctx: Context, b: Block) {
  const words = ctx.words;
  const end = words.indexOf("--");
  const json = (end < 0 ? words : words.slice(0, end)).includes("--json");
  const answer: Answer = { outcome: "REFUSED", problems: [b] };
  if (json) ctx.out(`${JSON.stringify(answerJson(answer))}\n`);
  else ctx.err(answerText(answer));
}

/** The arguments a command takes, as its usage names them: <file>, [at], <nodes...>. */
function takes(c: Command): string[] {
  return c.registeredArguments
    .filter((a) => a.name() !== "file")
    .map((a) => {
      const name = `${a.name()}${a.variadic ? "..." : ""}`;
      return a.required ? `<${name}>` : `[${name}]`;
    });
}

/**
 * The parser's refusal as a block: its code in kebab case, and what its sentence names. A missing argument or option
 * is the field; extra arguments are what was found, with the arguments the command takes.
 */
function parserError(err: CommanderError, program: Command, args: string[]): Block {
  const code = err.code
    .slice("commander.".length)
    .replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`) as UsageCode;
  const quoted = /'([^']*)'/.exec(err.message)?.[1];
  const said = quoted ?? "";
  switch (code) {
    case "missing-argument":
      return usageBlock(code, { field: said });
    case "option-missing-argument":
    case "missing-mandatory-option-value":
      return usageBlock(code, {
        field: said.split(/[\s,]+/).find((w) => w.startsWith("--")) ?? said,
      });
    case "excess-arguments":
      return excessBlock(err, program, args);
    case "unknown-option":
      return unknownOptionBlock(err, said);
    default:
      return usageBlock(USAGE_CODES.includes(code) ? code : "unknown-command", { found: said });
  }
}

/** Extra arguments, as what was found, with the arguments the command takes. */
function excessBlock(err: CommanderError, program: Command, args: string[]): Block {
  const [command] = follow(
    program,
    args.filter((a) => !a.startsWith("-")),
  );
  const m = /Expected (\d+) arguments? but got \d+: (.*)\.$/.exec(err.message);
  const extra = m === null ? [] : (m[2] ?? "").split(", ").slice(Number(m[1]));
  return usageBlock("excess-arguments", { found: extra }, { takes: takes(command) });
}

/** An option the command lacks, with the one the parser thinks was meant. */
function unknownOptionBlock(err: CommanderError, found: string): Block {
  const likely = /Did you mean (\S+?)\?/.exec(err.message)?.[1];
  return usageBlock("unknown-option", { found }, likely === undefined ? {} : { likely: [likely] });
}

/** The commands the words name below a command, as far as they name one, and the last of them. */
function follow(from: Command, words: string[]): [Command, string[]] {
  let at = from;
  const path: string[] = [];
  for (const w of words) {
    const next = at.commands.find((c) => c.name() === w || c.aliases().includes(w));
    if (next === undefined) break;
    at = next;
    path.push(w);
  }
  return [at, path];
}

/** A word is a likely misspelling of a name it is at most one edit in this many letters away from, and one edit at least. */
const LETTERS_PER_EDIT = 3;

/**
 * A word where a command belongs that names none, as a block that gives the word it most likely means as a value
 * (DECISIONS.md, "Refusals say what happened and which commands can change it"): "help" means --help, "node set" or
 * node.set is two names in one word, and nodee a misspelling. Undefined when the command line names commands only;
 * commander reads the rest. Commander would print the entry page for a wrong name with --help, and say nothing of
 * what was meant.
 */
export function wrongCommand(program: Command, args: string[]): Block | undefined {
  // The program and its groups take no option with a value, so every other word up to a command is a command's name.
  const words = args.filter((a) => !a.startsWith("-"));
  const [at, path] = follow(program, words);
  const word = words[path.length];
  if (at.commands.length === 0 || word === undefined) return undefined;
  let likely: string | undefined;
  const parts = word.split(/[\s.]+/);
  const named = follow(at, parts)[1];
  if (word === "help") likely = "--help";
  else if (parts.length > 1 && named.length === parts.length) likely = surfaceName(named.join(" "));
  else {
    const [near] = closest(
      word,
      at.commands.map((c) => c.name()),
      1,
    );
    if (
      near !== undefined &&
      editDistance(word, near) <= Math.max(1, Math.floor(word.length / LETTERS_PER_EDIT))
    )
      likely = near;
  }
  return usageBlock(
    "unknown-command",
    { found: word },
    likely === undefined ? {} : { likely: [likely] },
  );
}

/**
 * Runs the command line once and gives its exit code: 0 success, 1 an operation error or a defect, 2 a usage error,
 * said as a block. Help exits 0.
 */
export async function run(ctx: Context): Promise<number> {
  const typed = ctx.words;
  const { program, io } = assemble(ctx);
  try {
    const words = inward(typed);
    if (!Array.isArray(words)) {
      const code = words.field === "verb" ? "unknown-command" : "missing-argument";
      const facts = words.likely === undefined ? undefined : { likely: [words.likely] };
      throw usage(code, words, facts);
    }
    const wrong = wrongCommand(program, words);
    if (wrong !== undefined) throw new UsageError(wrong);
    await program.parseAsync(words, { from: "user" });
  } catch (err) {
    if (!(err instanceof CommanderError)) throw err;
    return commanderExit(ctx, err, program);
  }
  return io.code();
}

/**
 * Says what commander stopped on and gives the exit code: 0 for help, else 2, with a usage error as a block
 * (DECISIONS.md, "Refusals say what happened and which commands can change it") in place of commander's sentence.
 */
function commanderExit(ctx: Context, err: CommanderError, program: Command): number {
  if (err.code === "commander.helpDisplayed" || err.code === "commander.version") return 0;
  const words = ctx.words;
  const source = commandLine(words);
  if (err instanceof UsageError) sayUsage(ctx, { ...err.problem, source });
  else if (err.code.startsWith("commander.") && err.code !== "commander.help") {
    const inner = inward([...words]);
    const read = Array.isArray(inner) ? inner : [...words];
    sayUsage(ctx, { ...parserError(err, program, read), source });
  }
  return 2;
}

// Run only as the command, not when a test imports the command line to read it.
if (import.meta.main) {
  process.exitCode = await run({
    words: process.argv.slice(2),
    cwd: process.cwd(),
    env: process.env,
    out: (s) => process.stdout.write(s),
    err: (s) => process.stderr.write(s),
  });
}
