// GOALS.md, "Speed": the time in process to apply, lay out and check
// one operation on diagrams of about 50 nodes, as a write does it with what it answers, and the wall time of one
// command.
// Diagrams come from the fuzz generator's fixed seeds, so every run measures the
// same ones. Costs nothing: no agent runs.

import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { drawing } from "../src/check/drawing.ts";
import { check } from "../src/check/index.ts";
import { warningsOf } from "../src/check/warnings.ts";
import { changesOf, warningMoves } from "../src/cli/answer.ts";
import { layout } from "../src/layout/index.ts";
import type { Diagram } from "../src/objects/index.ts";
import { writeDiagram } from "../src/objects/io.ts";
import { nodesIn } from "../src/objects/places.ts";
import type { Op } from "../src/operations/ops.ts";
import { applyOps } from "../src/pipeline/apply.ts";
import { createMeasurer } from "../src/text/index.ts";
import type { Measurer } from "../src/text/types.ts";
import { generate } from "../test/fuzz/gen.ts";

const MAIN = join(import.meta.dirname, "..", "src", "cli", "main.ts");

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor((s.length - 1) / 2)] ?? 0;
};

/** The operations timed on each diagram: one of each common kind. */
function operations(d: Diagram): Record<string, Op[]> {
  const nodes = d.layers.flatMap((l) => nodesIn(d, l).map((n) => n.id));
  const layer = d.layers[1]?.id ?? d.layers[0]?.id ?? "";
  return {
    rename: [{ op: "node.set", ids: [nodes[3] ?? ""], label: "renamed node" }],
    "add, placed": [{ op: "node.set", ids: ["zz"], layer, label: "new node", last: true }],
    "add, with a line": [
      { op: "node.set", ids: ["zz"], layer, label: "new node", last: true },
      { op: "edge.set", ids: ["zz-edge"], from: "zz", to: nodes[0] ?? "" },
    ],
    "edge add": [
      {
        op: "edge.set",
        ids: ["new-edge"],
        from: nodes[1] ?? "",
        to: nodes[nodes.length - 2] ?? "",
      },
    ],
  };
}

/** How many diagrams of about 50 nodes are timed. */
const DIAGRAMS = 6;
/** The fuzz seeds are searched up to this one for diagrams of the right size. */
const SEED_LIMIT = 500;
/** The smallest diagram timed, in nodes: about 50 less a tenth. */
const MIN_NODES = 45;
/** The largest diagram timed, in nodes: about 50 plus a tenth. */
const MAX_NODES = 55;
/** How often one operation is timed in process, for a median. */
const PROCESS_RUNS = 7;
/** How often one command is timed as a fresh process, for a median. */
const WALL_RUNS = 5;
/** The goal for one operation in process, in milliseconds (GOALS.md, "Speed"). */
const PROCESS_GOAL_MS = 50;

/** The number of nodes of a diagram. */
const nodeCount = (d: Diagram) => d.layers.reduce((t, l) => t + nodesIn(d, l).length, 0);

/** The fuzz diagrams of about 50 nodes that every run measures: the first ones, by seed. */
function pickDiagrams(m: Measurer): Diagram[] {
  const picked: Diagram[] = [];
  for (let seed = 1; picked.length < DIAGRAMS && seed < SEED_LIMIT; seed++) {
    const d = generate(seed, m).diagram;
    const n = nodeCount(d);
    if (n >= MIN_NODES && n <= MAX_NODES) picked.push(d);
  }
  return picked;
}

/**
 * The milliseconds of each run of one operation: apply it, lay out and check the result, and
 * work out what the answer of a write holds. An operation the model refuses has no timing: [].
 */
function timeOperation(d: Diagram, ops: Op[], m: Measurer): number[] {
  const ms: number[] = [];
  for (let k = 0; k < PROCESS_RUNS; k++) {
    const t0 = performance.now();
    const r = applyOps(d, ops);
    if ("errors" in r) break;
    const s = layout(r.diagram, m);
    check(r.diagram, s, m);
    // A write says what it changed and how the warnings moved, so the diagram before it is laid out too
    // (DECISIONS.md, "An answer says what happened, and a write reports only what it changed").
    const after = warningsOf(drawing(r.diagram, s), r.diagram);
    warningMoves(warningsOf(drawing(d, layout(d, m)), d), after);
    changesOf(d, r.diagram, ops[0] as Op);
    ms.push(performance.now() - t0);
  }
  return ms;
}

/** The line of one diagram: its size, then the median of each operation. Every median joins `all`. */
function timeDiagram(d: Diagram, m: Measurer, all: number[]): string {
  const cells: string[] = [];
  for (const [name, ops] of Object.entries(operations(d))) {
    const ms = timeOperation(d, ops, m);
    if (ms.length === 0) continue;
    all.push(median(ms));
    cells.push(`${name} ${median(ms).toFixed(1)} ms`);
  }
  return `${d.title}, ${nodeCount(d)} nodes, ${d.edges.length} edges: ${cells.join(", ")}`;
}

/** The commands timed as a fresh process, each with the arguments of its k-th run. */
function commandsOf(d: Diagram, dir: string): [string, (k: number) => string[]][] {
  const file = join(dir, "speed.grafical");
  const node = d.layers.flatMap((l) => nodesIn(d, l))[0]?.id ?? "";
  // Each rename gives a new label, so that every run writes: one that changes nothing writes nothing.
  return [
    ["node rename", (k) => ["-f", file, "node", "--set", node, "--label", `renamed ${k}`]],
    ["check", () => ["-f", file, "check"]],
    ["render", () => ["-f", file, "render", "--png", join(dir, "speed.png")]],
  ];
}

/** Wall time: a whole command, from a fresh process, on the first diagram. */
function measureWall(d: Diagram): string[] {
  const lines: string[] = [];
  const dir = mkdtempSync(join(tmpdir(), "grafical-speed-"));
  try {
    writeFileSync(join(dir, "speed.grafical"), writeDiagram(d));
    for (const [name, args] of commandsOf(d, dir)) {
      const ms: number[] = [];
      for (let k = 0; k < WALL_RUNS; k++) {
        const t0 = performance.now();
        spawnSync("node", [MAIN, ...args(k)], { encoding: "utf8" });
        ms.push(performance.now() - t0);
      }
      const target = name === "render" ? "below 2 s" : "≤ 400 ms";
      lines.push(`wall time, ${name}: median ${median(ms).toFixed(0)} ms (target ${target})`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return lines;
}

/** Times the operations in process and the commands as fresh processes, and returns the lines to print. */
export async function measureSpeed(): Promise<string[]> {
  const m = await createMeasurer();
  const picked = pickDiagrams(m);
  const all: number[] = [];
  const lines = picked.map((d) => timeDiagram(d, m, all));
  lines.push(
    `in process, one operation: median ${median(all).toFixed(1)} ms, worst ${Math.max(...all).toFixed(1)} ms (target ≤ ${PROCESS_GOAL_MS} ms)`,
  );
  return [...lines, ...measureWall(picked[0] as Diagram)];
}
