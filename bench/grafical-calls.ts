// What a step's calls of grafical did, read from its transcript (bench/transcript.ts): how each
// call ended, what the agent read before it first wrote, and how often it retried (specs/benchmark.md).

import { ratio } from "./ratio.ts";
import {
  bashCommand,
  type ToolResult,
  type TranscriptEvent,
  toolResults,
  toolUses,
} from "./transcript.ts";

export interface GraficalStats {
  /** Tool calls that ran grafical: one per call, however many grafical commands it chains. */
  calls: number;
  /** Calls that grafical accepted. */
  successes: number;
  /** Successes that changed the diagram: any command but help, show, check, render and the other reads. */
  editSuccesses: number;
  /** Calls that grafical refused with an operation error (or a non-zero exit with no report). */
  opErrors: number;
  /** Calls that grafical refused with a defect. */
  defects: number;
  /** Calls the harness refused before grafical ran: the result starts with "Permission to use". */
  permissionDenials: number;
  /** (opErrors + defects) / (calls - permissionDenials): how often grafical itself said no. */
  rejectedShare: number;
  /** Successful calls whose previous call on the same diagram failed, for any reason. */
  retries: number;
  /** Failed calls that a later call on the same diagram followed with a success. */
  recovered: number;
  /** What the agent read before it first tried to write. */
  beforeWrite: BeforeWrite;
}

/** Counted up to the first grafical command that tries to change a file, refused or not. */
export interface BeforeWrite {
  /** Commands with `--help` or `-h`, a wrong one included. */
  help: number;
  /** `grafical guide` commands. */
  guides: number;
  /** Calls refused as `unknown-command`. */
  unknownCommands: number;
}

/** The parts of a Bash command, split at `&&`, `||`, `;` and a new line. */
function partsOf(command: string): string[] {
  return command.split(/&&|\|\||;|\n/);
}

/** The grafical subcommand of each `&&`/`;`/newline part of a Bash command that starts with grafical. */
function graficalCommands(command: string): string[] {
  const found: string[] = [];
  for (const part of partsOf(command)) {
    const m = /^\s*grafical\s+(?:(?:-f|--file)\s+\S+\s+)?(\w+)/.exec(part);
    if (m) found.push(m[1] as string);
  }
  return found;
}

/** The diagram file a grafical call works on; "?" when the command does not name one. */
function diagramOf(command: string): string {
  for (const part of partsOf(command)) {
    if (!/^\s*grafical\s/.test(part)) continue;
    const m = /(\S+\.grafical)(?:\s|$)/.exec(part);
    if (m) return (m[1] as string).replace(/^["']|["']$/g, "");
  }
  return "?";
}

/** The grafical commands that change no file. */
const READ_COMMANDS = new Set(["show", "check", "render", "view", "diff", "guide", "library"]);
/** A part that only reads: its help, or a write tried with --try (FEATURES.md, "Trying a change"). */
const READS_ONLY = /\s(--help|-h|--try)(\s|$)/;
/** A part that asks for a command's help. */
const ASKS_HELP = /\s(--help|-h)(\s|$)/;

/** What one grafical part of a call asks for: a command's help, a guide, a write, or another read. */
function kindOf(part: string): "help" | "guide" | "write" | "read" {
  const word = /^\s*grafical\s+(?:(?:-f|--file)\s+\S+\s+)?([\w-]+)/.exec(part)?.[1];
  if (ASKS_HELP.test(part)) return "help";
  if (word === "guide") return "guide";
  const writes = word !== undefined && !READ_COMMANDS.has(word) && !READS_ONLY.test(part);
  return writes ? "write" : "read";
}

/** What a step read before its first write (specs/decisions, "Help for the tool, guides for best practice"). */
function beforeWrite(events: TranscriptEvent[]): BeforeWrite {
  const results = toolResults(events);
  const seen: BeforeWrite = { help: 0, guides: 0, unknownCommands: 0 };
  for (const t of toolUses(events)) {
    const command = bashCommand(t);
    if (command === undefined) continue;
    const parts = partsOf(command).filter((part) => /^\s*grafical(\s|$)/.test(part));
    // A refused name changes nothing, so the call is no write.
    const unknown = results.get(t.id)?.text.includes("unknown-command") === true;
    if (unknown) seen.unknownCommands++;
    for (const part of parts) {
      const kind = kindOf(part);
      if (kind === "help") seen.help++;
      else if (kind === "guide") seen.guides++;
      else if (kind === "write" && !unknown) return seen;
    }
  }
  return seen;
}

export type Outcome = "success" | "opError" | "defect" | "denied";

/** What grafical's JSON answer holds that decides how a call ended. */
interface JsonAnswer {
  problems?: { kind?: string }[];
  outcome?: unknown;
}

/** How a call ended by its JSON answer, or undefined when the text holds none that says. */
function classifyJson(text: string): Outcome | undefined {
  const start = text.indexOf("{");
  if (start < 0) return undefined;
  try {
    const j: JsonAnswer = JSON.parse(text.slice(start));
    const kinds = Array.isArray(j.problems) ? j.problems.map((p) => p.kind) : [];
    if (kinds.includes("ERROR")) return "opError";
    if (kinds.includes("DEFECT")) return "defect";
    if (j.outcome === "REFUSED") return "opError";
    if (typeof j.outcome === "string") return "success";
  } catch {
    // Not JSON (the agent did not pass --json): read the plain lines.
  }
  return undefined;
}

/**
 * How one grafical call ended. The harness's refusal comes first: its text starts with
 * "Permission to use". Then grafical's own answer, as JSON or as plain text: the blocks `ERROR <code>` and
 * `DEFECT <code>` (specs/decisions, "An answer says what happened, and a write reports only what it changed"). A warning
 * is a success. A refusal with neither is an operation error. The help quotes these lines with placeholders, so a line
 * counts only with a real code.
 */
export function classify(result: ToolResult): Outcome {
  const { text, isError } = result;
  if (text.trimStart().startsWith("Permission to use")) return "denied";
  const fromJson = classifyJson(text);
  if (fromJson !== undefined) return fromJson;
  if (/^\s*ERROR [a-z]/m.test(text)) return "opError";
  if (/^\s*DEFECT [a-z]/m.test(text)) return "defect";
  if (/^REFUSED$/m.test(text)) return "opError";
  return isError ? "opError" : "success";
}

/** One finished call of grafical in a step. */
interface GraficalCall {
  outcome: Outcome;
  diagram: string;
  /** The call changes the diagram: reading a command's help or trying a write changes nothing. */
  edit: boolean;
}

/** The finished calls that ran grafical, in order. A run cut off before the result left no finished call. */
function graficalCalls(events: TranscriptEvent[]): GraficalCall[] {
  const results = toolResults(events);
  const calls: GraficalCall[] = [];
  for (const t of toolUses(events)) {
    const command = bashCommand(t);
    if (command === undefined) continue;
    const subcommands = graficalCommands(command);
    const r = results.get(t.id);
    if (subcommands.length === 0 || !r) continue;
    calls.push({
      outcome: classify(r),
      diagram: diagramOf(command),
      edit: subcommands.some((c) => !READ_COMMANDS.has(c)) && !READS_ONLY.test(command),
    });
  }
  return calls;
}

/**
 * The retries and recoveries of the edits: a success right after a failure on the same diagram
 * is a retry, and the failures a later success follows are recovered. A `show` after a failure
 * retries nothing.
 */
function retriesAndRecoveries(calls: GraficalCall[]): { retries: number; recovered: number } {
  let retries = 0;
  let recovered = 0;
  const last = new Map<string, Outcome>();
  const openFailures = new Map<string, number>();
  for (const c of calls.filter((c) => c.edit)) {
    const before = last.get(c.diagram);
    if (c.outcome === "success") {
      if (before !== undefined && before !== "success") retries++;
      recovered += openFailures.get(c.diagram) ?? 0;
      openFailures.delete(c.diagram);
    } else {
      openFailures.set(c.diagram, (openFailures.get(c.diagram) ?? 0) + 1);
    }
    last.set(c.diagram, c.outcome);
  }
  return { retries, recovered };
}

/** The counts of a step's calls of grafical. */
export function graficalStats(events: TranscriptEvent[]): GraficalStats {
  const calls = graficalCalls(events);
  const count = (o: Outcome) => calls.filter((c) => c.outcome === o).length;
  const rejected = count("opError") + count("defect");
  return {
    calls: calls.length,
    successes: count("success"),
    editSuccesses: calls.filter((c) => c.edit && c.outcome === "success").length,
    opErrors: count("opError"),
    defects: count("defect"),
    permissionDenials: count("denied"),
    rejectedShare: ratio(rejected, calls.length - count("denied")),
    ...retriesAndRecoveries(calls),
    beforeWrite: beforeWrite(events),
  };
}
