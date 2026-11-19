// `pnpm bench report`: one clean session draws one picture and writes down what got in its way
// (specs/benchmark.md, "A report run"). It is how a test picture gets made: the cost, the
// picture and the agent's own report end up on one page.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chainDir, type Task } from "./arms.ts";
import { type Change, loadChanges, loadIntents } from "./chain-script.ts";
import { runChain, type StepRecord } from "./run.ts";

export interface ReportPlan {
  round: string;
  model: string;
  task: Task | undefined;
  changes: Change[];
  /** One draft, each change, and the report. */
  calls: number;
}

/** The length of an ISO time down to the second: `2026-11-19T08:37:45`. */
const ISO_SECONDS = 19;
/** Decimals of a dollar amount on the page: a hundredth of a cent. */
const COST_DIGITS = 4;
/** Decimals of the seconds a step took: whole seconds. */
const WALL_DIGITS = 0;

/** A round's name from the clock, so that a report run never reuses a directory. */
export function reportRound(now: Date): string {
  const stamp = now.toISOString().slice(0, ISO_SECONDS).replace(/[-:]/g, "").replace("T", "-");
  return `report-${stamp}`;
}

/** What to draw: a brief, a loose request, or a prompt of bench/prompts/intent.yaml by its id. */
export function reportTask(o: {
  brief?: string | undefined;
  request?: string | undefined;
  intent?: string | undefined;
}): Task | undefined {
  if (o.request !== undefined) return { id: "request", request: o.request };
  if (o.intent !== undefined) {
    const found = loadIntents().find((x) => x.id === o.intent);
    if (found === undefined) throw new Error(`no intent ${o.intent} in bench/prompts/intent.yaml`);
    return found;
  }
  if (o.brief === undefined || o.brief === "catalog-sync") return undefined;
  return { id: o.brief, brief: `${o.brief}.md` };
}

/** What a report run does: its round, model, task, change requests and the number of calls. */
export function planReport(o: {
  round: string;
  model: string;
  task: Task | undefined;
  withChanges: boolean;
}): ReportPlan {
  const changes = o.withChanges ? loadChanges().filter((c) => c.phase1) : [];
  return { round: o.round, model: o.model, task: o.task, changes, calls: changes.length + 2 };
}

/** The dry run of a report run: what it is and the most it can cost. */
export function formatReportPlan(p: ReportPlan): string {
  return [
    `round=${p.round} model=${p.model} task=${p.task?.id ?? "catalog-sync"} changes=${p.changes.length} calls=${p.calls}`,
    `each call is capped at $1, so at most $${p.calls} in all`,
  ].join("\n");
}

/** The row of a step in the table of the report. */
function stepRow(s: StepRecord): string {
  const refused = s.grafical === null ? "-" : s.grafical.opErrors + s.grafical.defects;
  const done = s.complete ? "yes" : "no";
  return `| ${s.step} | $${s.costUsd.toFixed(COST_DIGITS)} | ${s.wallSeconds.toFixed(WALL_DIGITS)} s | ${s.turns} | ${s.toolCallTotal} | ${s.tokens.fresh} | ${refused} | ${s.imageReads} | ${done} |`;
}

/** The bullets about the last step's model and commit. */
function versionLines(last: StepRecord | undefined): string[] {
  return [
    `- **Model:** ${last?.model ?? "none"}`,
    `- **Commit:** ${last?.graficalCommit ?? "none"}`,
  ];
}

/** The bullets about the last step's defects and picture. */
function outcomeLines(last: StepRecord | undefined): string[] {
  return [
    `- **Defects:** engine ${last?.engineDefects ?? "unknown"}, agent ${last?.agentDefects ?? "unknown"}`,
    `- **Picture:** ${last?.diagramPng === true ? "diagram.png" : "none delivered"}`,
  ];
}

/** The bullets at the top of the report: the cost, then what the last step shows. */
function summaryLines(steps: StepRecord[], reflectionUsd: number | null): string[] {
  const report = reflectionUsd ?? 0;
  const cost = steps.reduce((sum, s) => sum + s.costUsd, 0) + report;
  return [
    `- **Cost:** $${cost.toFixed(COST_DIGITS)}, of which the report $${report.toFixed(COST_DIGITS)}`,
    ...versionLines(steps[steps.length - 1]),
    ...outcomeLines(steps[steps.length - 1]),
  ];
}

/** The report page: what the session cost and did, then the agent's own words. */
export function formatReport(o: {
  name: string;
  steps: StepRecord[];
  reflectionUsd: number | null;
  reflection: string;
}): string {
  const reflection = o.reflection.trim();
  return [
    `# ${o.name}`,
    "",
    ...summaryLines(o.steps, o.reflectionUsd),
    "",
    "| Step | Cost | Wall | Turns | Tools | Fresh tokens | Refused | Images read | Delivered |",
    "|---|---|---|---|---|---|---|---|---|",
    ...o.steps.map(stepRow),
    "",
    reflection === "" ? "(no report)" : reflection,
    "",
  ].join("\n");
}

/** Runs the session and writes `report.md` beside its picture. Returns the page's path. */
export function runReport(p: ReportPlan): string {
  const arm = "grafical";
  const { steps, reflectionUsd } = runChain({
    round: p.round,
    arm,
    model: p.model,
    run: 1,
    changes: p.changes,
    ...(p.task === undefined ? {} : { task: p.task }),
  });
  const dir = chainDir(p.round, arm, p.model, 1, p.task);
  const file = join(dir, "reflection", "reflection.md");
  const reflection = existsSync(file) ? readFileSync(file, "utf8") : "";
  const out = join(dir, "report.md");
  writeFileSync(
    out,
    formatReport({
      name: `${p.round}: ${p.task?.id ?? "catalog-sync"}`,
      steps,
      reflectionUsd,
      reflection,
    }),
  );
  return out;
}
