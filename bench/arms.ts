// What a chain is and where it lives: its arm, its task, the tools the arm may use, and the
// directories of the repository, of the runs and of the Mermaid arm (specs/benchmark.md).

import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export type Arm = "grafical" | "raw" | "mermaid";
export const ARMS: Arm[] = ["grafical", "raw", "mermaid"];

/**
 * What a chain draws. Without a task: the public catalog-sync brief (E1, E2).
 * With `brief`: another brief in bench/briefs/ (E4). With `request`: a loose
 * prompt and no brief at all (E3). `briefFile` is an absolute path to a brief
 * kept outside the repository, such as the private reference brief.
 */
export interface Task {
  id: string;
  brief?: string;
  briefFile?: string;
  request?: string;
}

/** Where mermaid-cli is installed for the Mermaid arm: outside the repository, with a puppeteer config. */
export const MMDC_HOME =
  process.env.GRAFICAL_BENCH_MMDC ?? join(homedir(), ".cache", "grafical-bench", "mermaid");

export const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const RUNS = join(REPO, "bench", "runs");

/**
 * The tools each arm may use: the same for both, so the comparison is fair. A narrower Bash
 * made don't-ask mode refuse a chain such as `grafical … ; echo $?`, and the agent fell back
 * to one command per call. The grafical arm's prompt says to draw only with grafical, and the
 * `offTool` metric audits that it did (hypothesis H4).
 */
const BOTH_ARMS_TOOLS = ["Bash", "Read", "Write", "Edit"];
export const ALLOWED_TOOLS: Record<Arm, string[]> = {
  grafical: BOTH_ARMS_TOOLS,
  raw: BOTH_ARMS_TOOLS,
  mermaid: BOTH_ARMS_TOOLS,
};

/** The file each arm keeps its diagram in, whose change tells whether a change step edited it. */
export const SOURCE_FILE: Record<Arm, string | null> = {
  grafical: "diagram.grafical",
  raw: null,
  mermaid: "diagram.mmd",
};

/** A chain's directory name: `[<task>.]<arm>-<model>-r<run>`. */
export function chainName(arm: Arm, model: string, run: number, task?: Task): string {
  return `${task ? `${task.id}.` : ""}${arm}-${model}-r${run}`;
}

/** The directory of one chain in a round. */
export function chainDir(round: string, arm: Arm, model: string, run: number, task?: Task): string {
  return join(RUNS, round, chainName(arm, model, run, task));
}
