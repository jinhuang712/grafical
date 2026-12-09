// How a command says its answer: the format an answer prints in, the usage error a command line that cannot be read
// raises, and the speaker that prints answers and runs writes for one command line as typed.

import { CommanderError } from "commander";
import type { UsageCode } from "../core/error-codes.ts";
import type { Facts } from "../core/errors.ts";
import { parseOp } from "../operations/ops.ts";
import type { Disk } from "../pipeline/disk.ts";
import type { WriteMode } from "../pipeline/pipeline.ts";
import { failure } from "../pipeline/pipeline.ts";
import { commandLine, type Origin } from "../pipeline/source.ts";
import { type Answer, answerJson, answerText, exitOf } from "./answer.ts";
import type { Context } from "./context.ts";
import type { Opts } from "./nouns/shared.ts";
import { type Block, usageBlock } from "./problems.ts";
import { refused, runWrite, tryWrite } from "./write.ts";

/** How an answer is printed: as text, or as one JSON object with --json. */
export type Format = "text" | "json";

/** The format a command's options ask for. */
export function formatOf(opts: Opts): Format {
  return opts.json === true ? "json" : "text";
}

/** A command line grafical cannot read: exit 2, with its block in place of anything else. */
export class UsageError extends CommanderError {
  readonly problem: Block;
  constructor(problem: Block) {
    super(2, "grafical.usage", problem.code);
    this.problem = problem;
  }
}

/** A usage error of a code, with what was given and its facts. */
export function usage(code: UsageCode, given: { field?: string; found?: string }, facts?: Facts) {
  return new UsageError(usageBlock(code, given, facts));
}

/** How the commands answer, for one command line as typed. */
export interface Speaker {
  /** The disk as the run sees it. */
  disk: Disk;
  /** Writes to standard output. */
  out: (text: string) => void;
  /** Prints the answer in the format and sets the exit code. */
  say: (a: Answer, format: Format) => void;
  /** Runs an operation built from flags through the shared write path. */
  write: (
    file: string,
    raw: Record<string, unknown>,
    opts: Opts,
    mode?: WriteMode,
  ) => Promise<void>;
  /** The exit code the answers so far set: 0 until one sets another. */
  code: () => number;
}

/**
 * How the commands answer for a run: each problem with the command line as typed as its source where nothing else
 * caused it, every path read against the run's folder.
 */
export function speaker(ctx: Context, disk: Disk): Speaker {
  const typed = ctx.words;
  let code = 0;
  const asTyped = (): Origin => ({ command: commandLine(typed) });
  const own = (a: Answer): Answer => {
    if (a.problems === undefined) return a;
    const command = commandLine(typed);
    return {
      ...a,
      problems: a.problems.map((b) => (b.source !== undefined ? b : { ...b, source: command })),
    };
  };
  const say = (a: Answer, format: Format) => {
    const mine = own(a);
    ctx.out(format === "json" ? `${JSON.stringify(answerJson(mine))}\n` : answerText(mine));
    code = exitOf(mine);
  };
  /**
   * With --try (FEATURES.md, "Trying a change") it writes nothing, and a command it would refuse is refused as the
   * write would refuse it.
   */
  const write = async (
    file: string,
    raw: Record<string, unknown>,
    opts: Opts,
    mode: WriteMode = "change",
  ) => {
    const format = formatOf(opts);
    const op = parseOp(raw, 0);
    if (Array.isArray(op)) say(refused(failure(op)), format);
    else if (opts.try === true) say(await tryWrite(disk, file, op, asTyped()), format);
    else say(await runWrite(disk, file, op, asTyped(), mode), format);
  };
  return { disk, out: ctx.out, say, write, code: () => code };
}
