// What a step's commands of grafical did, read from the log that bench/tool.ts writes: how each command ended, what the
// agent read before it first wrote, and how often it retried (specs/benchmark.md).

import { ratio } from "./ratio.ts";
import { bashCommand, type TranscriptEvent, toolResults, toolUses } from "./transcript.ts";

/** One command of grafical as the log holds it: the words after `grafical`, its exit code and all it printed. */
export interface ToolCall {
  words: string[];
  code: number;
  said: string;
}

export interface GraficalStats {
  /** Commands of grafical that ran, each counted by itself however many one Bash call chains. */
  calls: number;
  /** Commands that grafical accepted. */
  successes: number;
  /** Successes that changed the diagram: any command but help, show, check, render and the other reads. */
  editSuccesses: number;
  /** Commands that grafical refused with an operation error (or a non-zero exit with no report). */
  opErrors: number;
  /** Commands that grafical refused with a defect. */
  defects: number;
  /** Bash calls that name grafical and that Claude Code refused to run. */
  permissionDenials: number;
  /** (opErrors + defects) / calls: how often grafical said no. */
  rejectedShare: number;
  /** Successful edits whose previous edit on the same diagram failed. */
  retries: number;
  /** Failed edits that a later edit on the same diagram followed with a success. */
  recovered: number;
  /** What the agent read before it first tried to write. */
  beforeWrite: BeforeWrite;
}

/** Counted up to the first command that tries to change a file, refused or not. */
export interface BeforeWrite {
  /** Commands with `--help` or `-h`, a wrong one included. */
  help: number;
  /** `grafical guide` commands. */
  guides: number;
  /** Commands refused as `unknown-command`. */
  unknownCommands: number;
}

/** The commands of a log, one on each line. */
export function parseCalls(log: string): ToolCall[] {
  return log
    .split("\n")
    .filter((line) => line !== "")
    .map((line): ToolCall => JSON.parse(line));
}

/** The flags that name the diagram file. */
const FILE_FLAGS = ["-f", "--file"];
/** The commands that change no file. */
const READ_COMMANDS = new Set(["show", "check", "render", "view", "diff", "guide", "library"]);

/** The diagram file a command works on; "?" when it names none. */
function diagramOf(words: string[]): string {
  const at = words.findIndex((w) => FILE_FLAGS.includes(w));
  return (at < 0 ? undefined : words[at + 1]) ?? "?";
}

/** The noun or the command the words name; undefined for the entry page. */
function commandOf(words: string[]): string | undefined {
  return words.find((w, i) => !w.startsWith("-") && !FILE_FLAGS.includes(words[i - 1] ?? ""));
}

/** What a command asks for: a help page, a guide, a write, or another read such as a write tried with --try. */
function kindOf(words: string[]): "help" | "guide" | "write" | "read" {
  if (words.includes("--help") || words.includes("-h")) return "help";
  const command = commandOf(words);
  if (command === "guide") return "guide";
  if (command === undefined || READ_COMMANDS.has(command) || words.includes("--try")) return "read";
  return "write";
}

export type Outcome = "success" | "opError" | "defect";

/**
 * How one command ended, by the first keyword of its answer and the blocks `ERROR <code>` and `DEFECT <code>`
 * (DECISIONS.md, "An answer says what happened, and a write reports only what it changed"), or by the same words of its
 * JSON. A warning is a success. A command that said no outcome is judged by its exit code.
 */
export function classify({ said, code }: Pick<ToolCall, "said" | "code">): Outcome {
  if (/^REFUSED$/m.test(said) || said.includes('"outcome":"REFUSED"')) {
    const error = /^\s*ERROR [a-z]/m.test(said) || said.includes('"kind":"ERROR"');
    const defect = /^\s*DEFECT [a-z]/m.test(said) || said.includes('"kind":"DEFECT"');
    return defect && !error ? "defect" : "opError";
  }
  // An answer cut off by `| head` ends the process with a code of its own, after the command did its work.
  return code === 0 || said !== "" ? "success" : "opError";
}

/** What a step read before its first write (DECISIONS.md, "Help for the tool, guides for best practice"). */
function beforeWrite(calls: ToolCall[]): BeforeWrite {
  const seen: BeforeWrite = { help: 0, guides: 0, unknownCommands: 0 };
  for (const call of calls) {
    const kind = kindOf(call.words);
    // A refused name changes nothing, so the command is no write.
    const unknown = call.said.includes("unknown-command") && classify(call) === "opError";
    if (unknown) seen.unknownCommands++;
    if (kind === "help") seen.help++;
    else if (kind === "guide") seen.guides++;
    else if (kind === "write" && !unknown) return seen;
  }
  return seen;
}

/**
 * The retries and recoveries of the edits: a success right after a failure on the same diagram
 * is a retry, and the failures a later success follows are recovered. A `show` after a failure
 * retries nothing.
 */
function retriesAndRecoveries(edits: ToolCall[]): { retries: number; recovered: number } {
  let retries = 0;
  let recovered = 0;
  const last = new Map<string, Outcome>();
  const openFailures = new Map<string, number>();
  for (const edit of edits) {
    const diagram = diagramOf(edit.words);
    const outcome = classify(edit);
    const before = last.get(diagram);
    if (outcome === "success") {
      if (before !== undefined && before !== "success") retries++;
      recovered += openFailures.get(diagram) ?? 0;
      openFailures.delete(diagram);
    } else {
      openFailures.set(diagram, (openFailures.get(diagram) ?? 0) + 1);
    }
    last.set(diagram, outcome);
  }
  return { retries, recovered };
}

/** The Bash calls of a step that name grafical and that Claude Code refused to run, which reach no log. */
function denials(events: TranscriptEvent[]): number {
  const results = toolResults(events);
  return toolUses(events).filter(
    (t) =>
      bashCommand(t)?.includes("grafical") === true &&
      results.get(t.id)?.text.trimStart().startsWith("Permission to use") === true,
  ).length;
}

/** The counts of a step's commands of grafical. */
export function graficalStats(calls: ToolCall[], events: TranscriptEvent[]): GraficalStats {
  const outcomes = calls.map(classify);
  const count = (o: Outcome) => outcomes.filter((x) => x === o).length;
  const edits = calls.filter((c) => kindOf(c.words) === "write");
  return {
    calls: calls.length,
    successes: count("success"),
    editSuccesses: edits.filter((c) => classify(c) === "success").length,
    opErrors: count("opError"),
    defects: count("defect"),
    permissionDenials: denials(events),
    rejectedShare: ratio(count("opError") + count("defect"), calls.length),
    ...retriesAndRecoveries(edits),
    beforeWrite: beforeWrite(calls),
  };
}
