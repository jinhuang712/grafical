// `pnpm bench <command>`: the entry point of the benchmark harness.
//
//   baseline --model haiku [--round <name>]   the empty task, once per model (about $0.005 on Haiku)
//   smoke --dry-run [--round <name>]          print every command the smoke test would run
//   smoke --approved [--round <name>]         run it. Only after the owner approved the cost.
//   report [--brief <name> | --intent <id> | --request <text>] [--model haiku] [--changes] --dry-run | --approved
//                                             one clean session draws one picture and writes report.md: how test pictures are made
//   chain --arm <arm> [--model haiku] [--run 1] [--round <name>]
//                                             one draft and its change requests, to measure a
//                                             cell's cost before the owner approves a round.
//   summary --round <name>                    write bench/results/<round>.md
//   gallery --round <name> [--title <text>]   blind pictures for the owner's rating page
//   geometry --round <name>                   mechanical defects: check every step's picture's geometry
//   lines --round <name>                      measure each final diagram's edges, and the agent's tries (specs/decisions, "Records over prose")
//   reflections --round <name>                every chain's reflection, as one Markdown document (specs/benchmark.md)
//   diff <ref> [--seeds 2000] [--render <dir>]
//                                             what the working tree's engine changes against <ref>, over the fixtures and fuzz seeds; costs nothing
//   routes [--write] [--render <dir>]         every routing case against its baseline; costs nothing
//   speed                                     speed: time one operation and one command
//   sheet --out <png> [--title <text>] [--blind] --row [<title>] [--note <text>] [--crop x,y,w,h] <label>=<file> ...
//                                             pictures side by side on one sheet, a row each; a .grafical is rendered first;
//                                             --blind shuffles the cells and writes <name>.key.txt beside it; costs nothing
//   stage1 --part <e1e2|opus|scale|intent|mvp|hints|nohints|hints2|hints3|hints4|help|brief|help2|help3|records|reflect> --dry-run | --approved [--only <chain>] [--round <name>]
//                                             the end of stage 1, one part at a time; --round runs it again into a new round

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { type Arm, chainName, RUNS } from "./arms.ts";
import { prepareChainDir } from "./chain-dir.ts";
import { loadChanges } from "./chain-script.ts";
import { runDiff } from "./diff.ts";
import { buildGallery, SITE } from "./gallery.ts";
import { checkRound } from "./geometry.ts";
import { formatLines, measureLines } from "./lines.ts";
import { err, out } from "./out.ts";
import { formatReportPlan, planReport, reportRound, reportTask, runReport } from "./report.ts";
import { runRoutes } from "./routes.ts";
import { type ChainResult, collectReflections, runChain, runStep } from "./run.ts";
import { runSheet } from "./sheet.ts";
import { SheetError } from "./sheet-args.ts";
import { formatPlan, planSmoke } from "./smoke.ts";
import { measureSpeed } from "./speed.ts";
import { formatPart, PARTS, type Part, planPart } from "./stage1.ts";
import { writeSummary } from "./summary.ts";

/** The exit code for a command line that cannot run: a missing option, an unknown command or part. */
const EXIT_USAGE = 2;
/** Decimals of a dollar amount in a chain's one-line cost: a tenth of a cent. */
const COST_DIGITS = 3;
/** Decimals of a dollar amount in a step's line, where Haiku steps cost a fraction of a cent. */
const STEP_COST_DIGITS = 4;
/** The number of fuzz seeds `diff` lays out when `--seeds` is not given. */
const DEFAULT_SEEDS = 2000;
/** The round of a command that takes no `--round`. */
const DEFAULT_ROUND = "smoke";
const NOT_APPROVED =
  'Real runs cost money and the owner approves them (CONTRIBUTING.md, "Benchmark rounds").\n' +
  "Use --dry-run to see the plan, or --approved once the owner has approved the total.";

/** A command's handler gets its arguments after the command and the round it works on. */
type Handler = (args: string[], round: string) => void;

function flag(args: string[], name: string): string | undefined {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
}

/** Prints a message to the standard error and ends the process, with the exit code for a bad command line unless another is given. */
function usage(message: string, code = EXIT_USAGE): never {
  err(message);
  process.exit(code);
}

/** Ends the process unless the owner's approval of a cost came with `--approved`. */
function requireApproval(args: string[]): void {
  if (!args.includes("--approved")) usage(NOT_APPROVED);
}

/** What a chain cost: its steps' own costs and its reflection. */
function chainCost({ steps, reflectionUsd }: ChainResult): number {
  return steps.reduce((sum, r) => sum + r.costUsd, 0) + (reflectionUsd ?? 0);
}

/** The note on a chain's line when some steps left no new picture, or nothing. */
function missingPictures({ steps }: ChainResult): string {
  const missing = steps.filter((r) => !r.diagramPngUpdated).map((r) => r.step);
  return missing.length > 0 ? `; no new diagram.png at ${missing.join(", ")}` : "";
}

function baseline(args: string[], round: string): void {
  const model = flag(args, "model") ?? "haiku";
  const dir = join(RUNS, round, `baseline-${model}`);
  prepareChainDir(dir, "raw");
  const prompt = readFileSync(join(import.meta.dirname, "prompts", "baseline.md"), "utf8").trim();
  const rec = runStep({
    dir,
    arm: "baseline",
    model,
    spec: { step: "baseline", kind: "draft", prompt },
    persist: false,
  });
  out(JSON.stringify({ ...rec, perTurn: undefined }, null, 2));
}

function smoke(args: string[], round: string): void {
  const plan = planSmoke(round);
  if (args.includes("--dry-run")) {
    out(formatPlan(plan));
    return;
  }
  requireApproval(args);
  mkdirSync(join(RUNS, round), { recursive: true });
  const changes = loadChanges().filter((c) => c.phase1);
  for (const chain of plan.chains) {
    const result = runChain({ round, ...chain, changes });
    // Each step's own cost; their sum and the reflection's is the chain's cost (the session total).
    const steps = result.steps.map((r) => `${r.step} $${r.costUsd.toFixed(COST_DIGITS)}`);
    const reflection = (result.reflectionUsd ?? 0).toFixed(COST_DIGITS);
    const total = chainCost(result).toFixed(COST_DIGITS);
    out(
      `${chain.arm} r${chain.run}: ${steps.join(", ")}, reflection $${reflection}; total $${total}${missingPictures(result)}`,
    );
  }
}

function report(args: string[]): void {
  const plan = planReport({
    round: flag(args, "round") ?? reportRound(new Date()),
    model: flag(args, "model") ?? "haiku",
    task: reportTask({
      brief: flag(args, "brief"),
      intent: flag(args, "intent"),
      request: flag(args, "request"),
    }),
    withChanges: args.includes("--changes"),
  });
  out(formatReportPlan(plan));
  if (!args.includes("--approved")) {
    out("nothing ran: --approved runs it");
    return;
  }
  mkdirSync(join(RUNS, plan.round), { recursive: true });
  out(`report=${runReport(plan)}`);
}

/** The arms that `chain` runs: the grafical arm and the raw one. */
function isChainArm(arm: string | undefined): arm is Arm {
  return arm === "grafical" || arm === "raw";
}

function chain(args: string[], round: string): void {
  const arm = flag(args, "arm");
  if (!isChainArm(arm)) usage("chain needs --arm grafical or --arm raw");
  const model = flag(args, "model") ?? "haiku";
  const run = Number(flag(args, "run") ?? 1);
  mkdirSync(join(RUNS, round), { recursive: true });
  const changes = loadChanges().filter((c) => c.phase1);
  const result = runChain({ round, arm, model, run, changes });
  for (const r of result.steps) {
    const cost = r.costUsd.toFixed(STEP_COST_DIGITS);
    const session = r.sessionCostUsd.toFixed(STEP_COST_DIGITS);
    out(
      `${r.step}: $${cost} (session $${session}), ${r.wallSeconds.toFixed(0)} s, ${r.turns} turns, error ${r.isError}, new diagram.png ${r.diagramPngUpdated}`,
    );
  }
  out(`reflection: $${(result.reflectionUsd ?? 0).toFixed(STEP_COST_DIGITS)}`);
  out(`total: $${chainCost(result).toFixed(STEP_COST_DIGITS)}`);
}

function gallery(args: string[], round: string): void {
  const g = buildGallery(round, flag(args, "title") ?? round);
  out(
    `gallery ${g.id}: ${g.diagrams.length} diagrams, ${g.tasks.length} tasks, in ${SITE}; key in ${join(RUNS, round, "gallery-key.json")}`,
  );
}

function geometry(_args: string[], round: string): void {
  checkRound(round).then((found) => {
    const counts = new Map<string, number>();
    for (const g of found.values()) {
      for (const d of g.defects) counts.set(d.code, (counts.get(d.code) ?? 0) + 1);
    }
    const failed = [...found].filter(([, g]) => g.error !== undefined).map(([k]) => k);
    const withDefect = [...found.values()].filter((g) => g.defects.length > 0).length;
    out(
      `${found.size} pictures checked, ${withDefect} with a defect: ${JSON.stringify(Object.fromEntries(counts))}`,
    );
    if (failed.length > 0) out(`not checked: ${failed.join(", ")}`);
  });
}

function lines(_args: string[], round: string): void {
  measureLines(round).then((rows) => out(formatLines(round, rows)));
}

function stage1(args: string[]): void {
  const part = flag(args, "part") as Part | undefined;
  if (part === undefined || !PARTS.includes(part)) usage(`stage1 needs --part ${PARTS.join("|")}`);
  const plan = planPart(part);
  // A part run again goes into a round of its own: a round's directory is never reused.
  const again = flag(args, "round");
  if (again !== undefined) plan.round = again;
  const only = flag(args, "only");
  if (only !== undefined) {
    plan.chains = plan.chains.filter((c) => chainName(c.arm, c.model, c.run, c.task) === only);
    if (plan.chains.length === 0) usage(`no chain ${only} in part ${part}; --dry-run lists them`);
  }
  if (args.includes("--dry-run")) {
    out(formatPart(plan));
    return;
  }
  requireApproval(args);
  mkdirSync(join(plan.runs, plan.round), { recursive: true });
  let spent = 0;
  for (const c of plan.chains) {
    const result = runChain({
      round: plan.round,
      runs: plan.runs,
      ...c,
      ...(plan.hints === false ? { hints: false } : {}),
    });
    const total = chainCost(result);
    spent += total;
    out(
      `${chainName(c.arm, c.model, c.run, c.task)}: $${total.toFixed(COST_DIGITS)} in ${result.steps.length} steps and a reflection${missingPictures(result)}`,
    );
  }
  out(`part ${part}: $${spent.toFixed(COST_DIGITS)} spent`);
}

function reflections(_args: string[], round: string): void {
  out(collectReflections(join(RUNS, round)));
}

function diff(args: string[]): void {
  const ref = args[0];
  if (ref === undefined || ref.startsWith("--")) {
    usage("usage: pnpm bench diff <ref> [--seeds <n>] [--render <dir>]");
  }
  runDiff({
    ref,
    seeds: Number(flag(args, "seeds") ?? DEFAULT_SEEDS),
    renderDir: flag(args, "render"),
    cwd: process.cwd(),
  }).then((rows) => out(rows.join("\n")));
}

function routes(args: string[]): void {
  const render = flag(args, "render");
  runRoutes({ write: args.includes("--write"), ...(render === undefined ? {} : { render }) });
}

function speed(): void {
  measureSpeed().then((rows) => out(rows.join("\n")));
}

function sheet(args: string[]): void {
  runSheet(args).then(out, (e: unknown) => {
    if (!(e instanceof SheetError)) throw e;
    usage(e.message, e.code);
  });
}

function summary(_args: string[], round: string): void {
  const written = writeSummary(round);
  mkdirSync(dirname(written.path), { recursive: true });
  writeFileSync(written.path, written.text);
  out(`wrote ${written.path}`);
}

const COMMANDS = new Map<string, Handler>([
  ["baseline", baseline],
  ["smoke", smoke],
  ["report", report],
  ["chain", chain],
  ["gallery", gallery],
  ["geometry", geometry],
  ["lines", lines],
  ["stage1", stage1],
  ["reflections", reflections],
  ["diff", diff],
  ["routes", routes],
  ["speed", speed],
  ["sheet", sheet],
  ["summary", summary],
]);

function main(argv: string[]): void {
  const [command, ...args] = argv;
  const handler = COMMANDS.get(command ?? "");
  if (handler === undefined) {
    usage(
      "usage: pnpm bench <baseline|smoke|chain|gallery|geometry|lines|speed|sheet|stage1|summary> [options]",
    );
  }
  handler(args, flag(args, "round") ?? DEFAULT_ROUND);
}

main(process.argv.slice(2));
