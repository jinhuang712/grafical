// The working directory of one chain: the task's brief and the arm's tool, and nothing else
// (specs/benchmark.md).

import { chmodSync, copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type Arm, MMDC_HOME, REPO, type Task } from "./arms.ts";

/** The permission bits of a wrapper script: the owner may run and write it, others may run it. */
const EXECUTABLE = 0o755;

/** Where a chain's tool logs each command of the step that runs: among the steps, which hold the transcripts too. */
export const callLog = (dir: string): string => join(dir, "steps", "calls.jsonl");

/** Whether the grafical arm's tool prints its hint lines (DECISIONS.md, "Records over prose"). */
export type Hints = "shown" | "hidden";

/** Writes an executable script `bin/<name>` in the chain's directory. */
function wrapper(dir: string, name: string, body: string): void {
  mkdirSync(join(dir, "bin"), { recursive: true });
  const file = join(dir, "bin", name);
  writeFileSync(file, `#!/bin/sh\n${body}\n`);
  chmodSync(file, EXECUTABLE);
}

/** Copies the task's brief into the chain's directory. A loose request has none. */
function copyBrief(dir: string, task: Task | undefined): void {
  if (task?.request) return;
  const brief = task?.briefFile ?? join(REPO, "bench", "briefs", task?.brief ?? "catalog-sync.md");
  copyFileSync(brief, join(dir, "brief.md"));
}

/** The grafical arm's tool: the command line of the repository with a log, with or without its hint lines. */
function graficalWrapper(dir: string, hints: Hints): void {
  const tool = `node "${REPO}/bench/tool.ts" "${callLog(dir)}" "$@"`;
  mkdirSync(join(dir, "steps"), { recursive: true });
  if (hints === "shown") {
    wrapper(dir, "grafical", `exec ${tool}`);
    return;
  }
  wrapper(
    dir,
    "grafical",
    `out=$(${tool}); code=$?\n[ -n "$out" ] && printf '%s\\n' "$out" | grep -v '^hint: '\nexit $code`,
  );
}

/** The Mermaid arm's tool: mermaid-cli, installed outside the repository. */
function mermaidWrapper(dir: string): void {
  const mmdc = join(MMDC_HOME, "node_modules", ".bin", "mmdc");
  if (!existsSync(mmdc)) {
    throw new Error(
      `mermaid-cli is not installed in ${MMDC_HOME}: PUPPETEER_SKIP_DOWNLOAD=true npm install --prefix ${MMDC_HOME} @mermaid-js/mermaid-cli, then write ${join(MMDC_HOME, "puppeteer.json")} with the Chrome executablePath`,
    );
  }
  wrapper(dir, "mmdc", `exec "${mmdc}" -p "${join(MMDC_HOME, "puppeteer.json")}" "$@"`);
}

/**
 * A new, empty directory with the task's brief and the arm's tool, and nothing else.
 * With `hints` hidden, the grafical arm's tool prints no hint lines (DECISIONS.md, "Records over prose"), for comparing.
 */
export function prepareChainDir(dir: string, arm: Arm, task?: Task, hints: Hints = "shown"): void {
  if (existsSync(dir)) throw new Error(`run directory exists, refusing to reuse it: ${dir}`);
  mkdirSync(dir, { recursive: true });
  copyBrief(dir, task);
  if (arm === "grafical") graficalWrapper(dir, hints);
  if (arm === "mermaid") mermaidWrapper(dir);
}

/** The environment of a call in a chain's directory: its `bin` first on the path, unless the arm has no tool. */
export function chainEnv(dir: string, arm: Arm): NodeJS.ProcessEnv {
  const env = { ...process.env };
  if (arm !== "raw") env.PATH = `${join(dir, "bin")}:${process.env.PATH ?? ""}`;
  return env;
}
