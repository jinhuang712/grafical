// The defects of a step's diagram, split by who must fix them: `grafical check --all --json` run on the diagram the
// grafical arm left, and its answer read.

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { type Arm, REPO, SOURCE_FILE } from "./arms.ts";

/** How long the defect check of a step's diagram may run: 2 minutes, in milliseconds. */
const CHECK_TIMEOUT_MS = 120_000;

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
export function defectsOf(dir: string, arm: Arm | "baseline"): DefectCheck {
  if (arm !== "grafical") return { split: null, note: "raw arm: no grafical diagram" };
  return checkAll(dir, SOURCE_FILE.grafical as string);
}
