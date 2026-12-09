// Runs one chain of headless Claude Code calls: an E1 draft, then E2 change
// requests that resume the same session, then a reflection that resumes it once
// more with no tools (specs/benchmark.md).
//
// A chain is (task, arm, model, run number). Its directory holds the brief, the
// tool and every step's files:
//   bench/runs/<round>/[<task>.]<arm>-<model>-r<n>/steps/<step>/{transcript.jsonl,metrics.json,diagram.png}
//   bench/runs/<round>/[<task>.]<arm>-<model>-r<n>/reflection/{prompt.txt,transcript.jsonl,reflection.md,cost.json}
// The task prefix is left out for the public catalog-sync brief, the E1 and E2 task.

import { execFileSync, type SpawnSyncReturns, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { ALLOWED_TOOLS, type Arm, chainName, REPO, RUNS, SOURCE_FILE, type Task } from "./arms.ts";
import { callLog, chainEnv, prepareChainDir } from "./chain-dir.ts";
import {
  type Change,
  chainSteps,
  claudeArgs,
  reflectArgs,
  reflectPrompt,
  type StepSpec,
} from "./chain-script.ts";
import { parseCalls, type ToolCall } from "./grafical-calls.ts";
import { computeMetrics, type Metrics, stepTotal } from "./metrics.ts";
import { parseTranscript } from "./transcript.ts";

/** How long the defect check of a step's diagram may run: 2 minutes, in milliseconds. */
const CHECK_TIMEOUT_MS = 120_000;
/** How long one headless call may run before it is cut off: 15 minutes in milliseconds, since a step takes minutes. */
const CALL_TIMEOUT_MS = 900_000;
/** How much output of one headless call is kept: 256 MiB in bytes, for the transcript of a long step. */
const CALL_MAX_BUFFER = 268_435_456;
/** Decimals of a dollar amount in the heading of the reflections: a tenth of a cent. */
const COST_DIGITS = 3;

/** The SHA-256 of a file's bytes, in hex. */
export function sha256(file: string): string {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

/** The SHA-256 of a file, or null when there is none to read. */
function hashOf(file: string | null): string | null {
  return file !== null && existsSync(file) ? sha256(file) : null;
}

/** The versions of Claude Code and of grafical (its commit) that a step ran with. */
export function versions(): { claude: string; grafical: string } {
  const claude = execFileSync("claude", ["--version"], { encoding: "utf8" }).trim();
  const grafical = execFileSync("git", ["rev-parse", "--short", "HEAD"], {
    cwd: REPO,
    encoding: "utf8",
  }).trim();
  return { claude, grafical };
}

/** The defects of a diagram, split by who must fix them. */
export interface DefectSplit {
  engineDefects: number;
  agentDefects: number;
}

/** The part of `grafical check <file> --all --json`'s answer that the split reads. */
interface CheckAnswer {
  outcome?: string;
  problems?: { kind?: string; detail?: { owner?: string } }[];
}

/**
 * Reads the output of `grafical check <file> --all --json`: its problems of kind DEFECT, each with its owner in its
 * detail. An answer with no problems has none. null when it is not that answer.
 */
export function parseCheckAll(stdout: string): DefectSplit | null {
  let j: CheckAnswer;
  try {
    j = JSON.parse(stdout);
  } catch (e) {
    if (e instanceof SyntaxError) return null;
    throw e;
  }
  if (typeof j.outcome !== "string") return null;
  const defects = (j.problems ?? [])
    .filter((p) => p.kind === "DEFECT")
    .map((p) => ({ owner: p.detail?.owner }));
  if (defects.some((d) => d.owner !== "agent" && d.owner !== "engine")) return null;
  const engineDefects = defects.filter((d) => d.owner === "engine").length;
  return { engineDefects, agentDefects: defects.length - engineDefects };
}

/** The defect counts of a step's diagram, or null and the reason when they cannot be had. */
interface DefectCheck {
  split: DefectSplit | null;
  note: string | null;
}

/** Runs the check on the step's diagram. null counts, and the reason, when it cannot. */
function checkAll(dir: string, file: string): DefectCheck {
  if (!existsSync(join(dir, file))) return { split: null, note: `no ${file}` };
  // The command line itself, since the chain's tool would log the check as a command of the agent.
  const args = [join(REPO, "src", "cli", "main.ts"), "-f", file, "check", "--all", "--json"];
  const res = spawnSync("node", args, {
    cwd: dir,
    encoding: "utf8",
    timeout: CHECK_TIMEOUT_MS,
  });
  const split = parseCheckAll(res.stdout ?? "");
  if (split) return { split, note: null };
  const why = (res.stderr ?? "").trim().split("\n")[0] ?? "";
  return { split: null, note: `check --all not available: ${why || `exit ${res.status}`}` };
}

/** The defects of a step's diagram: only the grafical arm keeps one to check. */
function defectsOf(dir: string, arm: Arm | "baseline"): DefectCheck {
  if (arm !== "grafical") return { split: null, note: "raw arm: no grafical diagram" };
  return checkAll(dir, SOURCE_FILE.grafical as string);
}

export interface StepRecord extends Metrics {
  step: string;
  /** Whether `diagram.png` existed when the step ended. False means the step did not deliver. */
  diagramPng: boolean;
  /** The picture is new: it did not exist before the step, or the step changed it. */
  diagramPngUpdated: boolean;
  /** Finished with no error and a new picture. */
  complete: boolean;
  /**
   * The arm's diagram file (grafical's YAML, Mermaid's .mmd) changed during the
   * step. A change step that leaves it untouched made no edit, whatever the
   * agent reported. null for the raw arm.
   */
  diagramChanged: boolean | null;
  /** `owner: "engine"` defects in the step's diagram. null for the raw arm, or if the check was unavailable. */
  engineDefects: number | null;
  /** `owner: "agent"` defects in the step's diagram. */
  agentDefects: number | null;
  /** Why the two counts above are null, when they are. */
  defectCheckNote: string | null;
  arm: Arm | "baseline";
  modelAlias: string;
  claudeVersion: string;
  graficalCommit: string;
  hashes: Record<string, string>;
}

/** One headless call of `claude` in a chain's directory. */
function runClaude(dir: string, args: string[], env: NodeJS.ProcessEnv): SpawnSyncReturns<string> {
  return spawnSync("claude", args, {
    cwd: dir,
    env,
    encoding: "utf8",
    maxBuffer: CALL_MAX_BUFFER,
    timeout: CALL_TIMEOUT_MS,
  });
}

/** Writes a call's transcript, and its standard error when it has any. Returns the transcript's path. */
function writeCallOutput(dir: string, res: SpawnSyncReturns<string>): string {
  const transcript = join(dir, "transcript.jsonl");
  writeFileSync(transcript, res.stdout ?? "");
  if (res.stderr) writeFileSync(join(dir, "stderr.txt"), res.stderr);
  return transcript;
}

/**
 * Keeps what the agent made at this step, since the next step overwrites diagram.png. An
 * agent may name its grafical file as it likes, `<name>.grafical`. Returns the hash of each file kept.
 */
function keepStepFiles(dir: string, stepDir: string): Record<string, string> {
  const hashes: Record<string, string> = {};
  const named = readdirSync(dir).filter((f) => f.endsWith(".grafical"));
  const kept = new Set(["diagram.png", "diagram.svg", "diagram.mmd", ...named]);
  for (const f of kept) {
    const src = join(dir, f);
    if (existsSync(src)) {
      copyFileSync(src, join(stepDir, f));
      hashes[f] = sha256(src);
    }
  }
  return hashes;
}

/** What one headless call is: where, with which arm and model, and what it says. */
export interface StepOptions {
  dir: string;
  arm: Arm | "baseline";
  model: string;
  spec: StepSpec;
  resume?: string;
  /** The session's running totals after the previous step; omit for a first step. */
  previous?: { costUsd: number; apiSeconds: number };
  persist: boolean;
}

/** The files a step may change, and their hashes before it runs: the picture and the arm's source file. */
interface Watched {
  pngFile: string;
  pngBefore: string | null;
  sourceFile: string | null;
  sourceBefore: string | null;
}

function watch(o: StepOptions): Watched {
  const pngFile = join(o.dir, "diagram.png");
  const source = o.arm === "baseline" ? null : SOURCE_FILE[o.arm];
  const sourceFile = source === null ? null : join(o.dir, source);
  return { pngFile, pngBefore: hashOf(pngFile), sourceFile, sourceBefore: hashOf(sourceFile) };
}

/** Calls `claude` for a step and writes its transcript into the step's directory. Returns the transcript's path. */
function callStep(o: StepOptions, stepDir: string): string {
  const args = claudeArgs({
    prompt: o.spec.prompt,
    model: o.model,
    tools: o.arm === "baseline" ? [] : ALLOWED_TOOLS[o.arm],
    persist: o.persist,
    ...(o.resume ? { resume: o.resume } : {}),
  });
  const env = o.arm === "baseline" ? process.env : chainEnv(o.dir, o.arm);
  return writeCallOutput(stepDir, runClaude(o.dir, args, env));
}

/** Keeps the log of the step's commands in the step's directory, and gives the commands: none when none ran. */
function keepCalls(dir: string, stepDir: string): ToolCall[] {
  const log = callLog(dir);
  if (!existsSync(log)) return [];
  const kept = join(stepDir, "calls.jsonl");
  renameSync(log, kept);
  return parseCalls(readFileSync(kept, "utf8"));
}

/** The record of a finished step: its metrics, what became of the picture and the source file, and its defects. */
function stepRecord(
  o: StepOptions,
  metrics: Metrics,
  watched: Watched,
  hashes: Record<string, string>,
): StepRecord {
  const diagramPng = existsSync(watched.pngFile);
  const diagramPngUpdated = diagramPng && sha256(watched.pngFile) !== watched.pngBefore;
  const defects = defectsOf(o.dir, o.arm);
  const v = versions();
  return {
    ...metrics,
    diagramPng,
    diagramPngUpdated,
    complete: metrics.finished && !metrics.isError && diagramPngUpdated,
    diagramChanged:
      watched.sourceFile === null ? null : hashOf(watched.sourceFile) !== watched.sourceBefore,
    engineDefects: defects.split?.engineDefects ?? null,
    agentDefects: defects.split?.agentDefects ?? null,
    defectCheckNote: defects.note,
    step: o.spec.step,
    arm: o.arm,
    modelAlias: o.model,
    claudeVersion: v.claude,
    graficalCommit: v.grafical,
    hashes,
  };
}

/** Runs one headless call in `dir`, then stores its transcript, metrics, picture and hashes. */
export function runStep(o: StepOptions): StepRecord {
  const watched = watch(o);
  const stepDir = join(o.dir, "steps", o.spec.step);
  mkdirSync(stepDir, { recursive: true });
  // The exact prompt, so the rating page can show the request as the agent saw it.
  writeFileSync(join(stepDir, "prompt.txt"), o.spec.prompt);
  const transcript = callStep(o, stepDir);
  const hashes = { transcript: sha256(transcript), ...keepStepFiles(o.dir, stepDir) };
  const events = parseTranscript(readFileSync(transcript, "utf8"));
  const metrics = computeMetrics(events, {
    arm: o.arm === "baseline" ? "raw" : o.arm,
    kind: o.spec.kind,
    calls: keepCalls(o.dir, stepDir),
    ...(o.previous ? { previous: o.previous } : {}),
  });
  const record = stepRecord(o, metrics, watched, hashes);
  writeFileSync(join(stepDir, "metrics.json"), `${JSON.stringify(record, null, 2)}\n`);
  return record;
}

/**
 * Asks the chain's agent to reflect, and keeps its report in `<chain>/reflection/`, outside
 * the steps that every metric reads. Returns the call's own cost.
 */
export function runReflection(o: {
  dir: string;
  arm: Arm;
  model: string;
  session: string;
  /** The session's running cost after the chain's last step. */
  previousCostUsd: number;
}): number {
  const out = join(o.dir, "reflection");
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "prompt.txt"), reflectPrompt(o.arm));
  const res = runClaude(o.dir, reflectArgs(o.arm, o.model, o.session), chainEnv(o.dir, o.arm));
  writeCallOutput(out, res);
  const result = [...parseTranscript(res.stdout ?? "")].reverse().find((e) => e.type === "result");
  const report: string = typeof result?.result === "string" ? result.result.trim() : "";
  writeFileSync(join(out, "reflection.md"), `${report}\n`);
  const sessionCostUsd: number = result?.total_cost_usd ?? 0;
  const costUsd = stepTotal(sessionCostUsd, o.previousCostUsd);
  writeFileSync(
    join(out, "cost.json"),
    `${JSON.stringify({ costUsd, sessionCostUsd, isError: result?.is_error === true }, null, 2)}\n`,
  );
  return costUsd;
}

/**
 * Every chain's reflection in a round's directory, as one Markdown document: a heading per
 * chain, in name order, then its report, and what the reflections cost together.
 */
export function collectReflections(roundDir: string): string {
  const chains = existsSync(roundDir) ? readdirSync(roundDir).sort() : [];
  const parts: string[] = [];
  let cost = 0;
  for (const chain of chains) {
    const file = join(roundDir, chain, "reflection", "reflection.md");
    if (!existsSync(file)) continue;
    const costFile = join(roundDir, chain, "reflection", "cost.json");
    if (existsSync(costFile)) cost += JSON.parse(readFileSync(costFile, "utf8")).costUsd ?? 0;
    // A chain's report keeps its own headings, one level down.
    const report = readFileSync(file, "utf8").trim().replace(/^## /gm, "### ");
    parts.push(`## ${chain}\n\n${report || "(no report)"}`);
  }
  return [
    `# Reflections: ${parts.length} chain${parts.length === 1 ? "" : "s"}, $${cost.toFixed(COST_DIGITS)}`,
    ...parts,
  ].join("\n\n");
}

/** A chain's steps, and what its reflection cost, or null when no session was left to resume. */
export interface ChainResult {
  steps: StepRecord[];
  reflectionUsd: number | null;
}

/** What one chain is: its round, arm, model and run, the change requests after its draft, and its task. */
export interface ChainOptions {
  round: string;
  arm: Arm;
  model: string;
  run: number;
  changes: Change[];
  task?: Task;
  /** Where the round's directory lives, when not under bench/runs (private briefs). */
  runs?: string;
  /** false: the grafical tool prints no hints (DECISIONS.md, "Records over prose"). */
  hints?: boolean;
}

/**
 * Runs the draft and then each change request, resuming the draft's session. Stops at the first
 * step that leaves no session id to resume. Returns the records, the session and its running cost.
 */
function runSteps(
  dir: string,
  o: ChainOptions,
): { records: StepRecord[]; session: string | undefined; sessionCostUsd: number } {
  const records: StepRecord[] = [];
  let session: string | undefined;
  let previous: { costUsd: number; apiSeconds: number } | undefined;
  for (const spec of chainSteps(o.arm, o.changes, o.task)) {
    // Every step is resumed by the next or by the reflection, so it must stay on disk.
    const rec = runStep({
      dir,
      arm: o.arm,
      model: o.model,
      spec,
      persist: true,
      ...(session ? { resume: session } : {}),
      ...(previous ? { previous } : {}),
    });
    records.push(rec);
    previous = { costUsd: rec.sessionCostUsd, apiSeconds: rec.sessionApiSeconds };
    session ??= rec.sessionId ?? undefined;
    if (!session) break; // no session id: a resume is impossible, report the failure instead
  }
  return { records, session, sessionCostUsd: previous?.costUsd ?? 0 };
}

/** Runs the draft and then each change request, resuming the draft's session, then the reflection. */
export function runChain(o: ChainOptions): ChainResult {
  const dir = join(o.runs ?? RUNS, o.round, chainName(o.arm, o.model, o.run, o.task));
  prepareChainDir(dir, o.arm, o.task, o.hints === false ? "hidden" : "shown");
  const { records, session, sessionCostUsd } = runSteps(dir, o);
  const reflectionUsd =
    session === undefined
      ? null
      : runReflection({
          dir,
          arm: o.arm,
          model: o.model,
          session,
          previousCostUsd: sessionCostUsd,
        });
  return { steps: records, reflectionUsd };
}
