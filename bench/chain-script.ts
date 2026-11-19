// What a chain says to the agent and how it calls `claude`: the prompts of bench/prompts/, the
// change requests of bench/changes/ and the arguments of each call (specs/benchmark.md).

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { type Arm, REPO, type Task } from "./arms.ts";
import type { StepKind } from "./metrics.ts";

const PROMPTS = join(REPO, "bench", "prompts");

/** What one call of a headless session may spend, in dollars (`--max-budget-usd`). */
const MAX_BUDGET_USD = "1";

export interface Change {
  id: string;
  type: string;
  phase1: boolean;
  request: string;
}

export interface StepSpec {
  /** "e1", or "e2-<change id>". */
  step: string;
  kind: StepKind;
  prompt: string;
}

/** The arguments of one `claude` call. Every flag here was checked against `claude --help` (2.1.296). */
export function claudeArgs(o: {
  prompt: string;
  model: string;
  tools: string[];
  /** Session to continue. Set for E2 steps. */
  resume?: string;
  /** Keep the session on disk so a later step can resume it. */
  persist: boolean;
}): string[] {
  // The prompt comes first: --allowedTools takes several values and must not swallow it.
  const args = [
    "-p",
    o.prompt,
    // stream-json in print mode is refused without --verbose.
    "--output-format",
    "stream-json",
    "--verbose",
    "--model",
    o.model,
    "--max-budget-usd",
    MAX_BUDGET_USD,
    "--effort",
    "medium",
    // No CLAUDE.md, skills, MCP servers or hooks from the host: every run sees the same setup.
    "--safe-mode",
    // Anything not in the allow list is denied: never asked, never auto-approved.
    "--permission-mode",
    "dontAsk",
    "--permission-prompts",
    "none",
  ];
  if (o.tools.length > 0) args.push("--allowedTools", o.tools.join(","));
  if (o.resume) args.push("--resume", o.resume);
  if (!o.persist) args.push("--no-session-persistence");
  return args;
}

/** Fills each `{{NAME}}` of a template from `vars`, and leaves a name with no value as it is. */
export function render(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, k: string) => vars[k] ?? `{{${k}}}`);
}

function prompt(name: string): string {
  return readFileSync(join(PROMPTS, name), "utf8").trim();
}

/** The E1 prompt. The arms differ only in the line that names the tool. */
export function draftPrompt(arm: Arm): string {
  return render(prompt("first-draft.md"), { TOOL_LINE: prompt(`tool-${arm}.md`) });
}

/** The E3 prompt: the loose request, then the same tool line and deliverable as a draft. */
export function intentPrompt(arm: Arm, request: string): string {
  return render(prompt("intent.md"), { REQUEST: request, TOOL_LINE: prompt(`tool-${arm}.md`) });
}

/** The 10 loose prompts of E3, from bench/prompts/intent.yaml. */
export function loadIntents(file = "intent.yaml"): Task[] {
  const list = parse(readFileSync(join(PROMPTS, file), "utf8")) as {
    id: string;
    prompt: string;
  }[];
  return list.map((x) => ({ id: x.id, request: x.prompt }));
}

/** The prompt of change request `n` of `total`. */
export function changePrompt(n: number, total: number, request: string): string {
  return render(prompt("change.md"), { N: String(n), TOTAL: String(total), REQUEST: request });
}

/** What the reflection calls the arm's tool. */
const TOOL_NAME: Record<Arm, string> = {
  grafical: "grafical",
  mermaid: "mmdc",
  raw: "the tools you used",
};

/**
 * The reflection asked after a chain's last step: how the agent drew, why it changed its
 * draft, and where the tool got in the way (specs/benchmark.md).
 */
export function reflectPrompt(arm: Arm): string {
  return render(prompt("reflect.md"), { TOOL: TOOL_NAME[arm] });
}

/** The reflection's call: it resumes the chain's session with no tools, so nothing can change. */
export function reflectArgs(arm: Arm, model: string, session: string): string[] {
  return claudeArgs({
    prompt: reflectPrompt(arm),
    model,
    tools: [],
    persist: false,
    resume: session,
  });
}

/** Reads `bench/changes/<name>.yaml`: a flat list of `key: value` items. */
export function parseChanges(text: string): Change[] {
  const items: Record<string, string>[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trimEnd();
    if (line === "" || line.trimStart().startsWith("#")) continue;
    const m = /^(- | {2})(\w+): ?(.*)$/.exec(line);
    if (!m) throw new Error(`cannot read changes line: ${line}`);
    if (m[1] === "- ") items.push({});
    const item = items[items.length - 1];
    if (!item) throw new Error(`value before the first item: ${line}`);
    item[m[2] as string] = (m[3] as string).trim();
  }
  return items.map((it) => {
    const { id, type, phase1, request } = it;
    if (!id || !type || !phase1 || !request) throw new Error(`incomplete change item: ${id}`);
    return { id, type, phase1: phase1 === "true", request };
  });
}

/** The change requests of the public brief, from bench/changes/catalog-sync.yaml. */
export function loadChanges(): Change[] {
  return parseChanges(readFileSync(join(REPO, "bench", "changes", "catalog-sync.yaml"), "utf8"));
}

/** The steps of one chain: the draft, then the change requests (the E2 part), in order. */
export function chainSteps(arm: Arm, changes: Change[], task?: Task): StepSpec[] {
  const first = task?.request ? intentPrompt(arm, task.request) : draftPrompt(arm);
  const steps: StepSpec[] = [{ step: "e1", kind: "draft", prompt: first }];
  changes.forEach((c, i) => {
    steps.push({
      step: `e2-${c.id}`,
      kind: "change",
      prompt: changePrompt(i + 1, changes.length, c.request),
    });
  });
  return steps;
}
