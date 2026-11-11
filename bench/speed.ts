// GOALS.md, "Speed": the time in process to apply, lay out and check
// one operation on diagrams of about 50 nodes, as a write does it with what it answers, and the wall time of one
// command.
// Diagrams come from the fuzz generator's fixed seeds, so every run measures the
// same ones. Costs nothing: no agent runs.

import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { drawing, warningsOf } from "../src/check/drawing.ts";
import { check } from "../src/check/index.ts";
import { changesOf, warningMoves } from "../src/cli/answer.ts";
import { layout } from "../src/layout/index.ts";
import { applyOps } from "../src/model/apply/index.ts";
import type { Diagram } from "../src/model/index.ts";
import { writeDiagram } from "../src/model/io.ts";
import type { Op } from "../src/model/ops.ts";
import { createMeasurer } from "../src/text/index.ts";
import { generate } from "../test/fuzz/gen.ts";

const MAIN = join(import.meta.dirname, "..", "src", "cli", "main.ts");

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor((s.length - 1) / 2)] ?? 0;
};

/** The operations timed on each diagram: one of each common kind. */
function operations(d: Diagram): Record<string, Op[]> {
  const nodes = d.layers.flatMap((l) => l.nodes.map((n) => n.id));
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

export async function measureSpeed(): Promise<string[]> {
  const m = await createMeasurer();
  const picked: Diagram[] = [];
  for (let seed = 1; picked.length < 6 && seed < 500; seed++) {
    const d = generate(seed, m).diagram;
    const n = d.layers.reduce((t, l) => t + l.nodes.length, 0);
    if (n >= 45 && n <= 55) picked.push(d);
  }
  const lines: string[] = [];
  const all: number[] = [];
  for (const d of picked) {
    const cells: string[] = [];
    for (const [name, ops] of Object.entries(operations(d))) {
      const ms: number[] = [];
      for (let k = 0; k < 7; k++) {
        const t0 = performance.now();
        const r = applyOps(d, ops);
        if ("errors" in r) break;
        const s = layout(r.diagram, m);
        check(r.diagram, s, m);
        // A write says what it changed and how the warnings moved, so the diagram before it is laid out too
        // (specs/decisions, "An answer says what happened, and a write reports only what it changed").
        const after = warningsOf(drawing(r.diagram, s), r.diagram);
        warningMoves(warningsOf(drawing(d, layout(d, m)), d), after);
        changesOf(d, r.diagram, ops[0] as Op);
        ms.push(performance.now() - t0);
      }
      if (ms.length === 0) continue;
      all.push(median(ms));
      cells.push(`${name} ${median(ms).toFixed(1)} ms`);
    }
    const n = d.layers.reduce((t, l) => t + l.nodes.length, 0);
    lines.push(`${d.title}, ${n} nodes, ${d.edges.length} edges: ${cells.join(", ")}`);
  }
  lines.push(
    `in process, one operation: median ${median(all).toFixed(1)} ms, worst ${Math.max(...all).toFixed(1)} ms (target ≤ 50 ms)`,
  );

  // Wall time: a whole command, from a fresh process.
  const dir = mkdtempSync(join(tmpdir(), "grafical-speed-"));
  try {
    const d = picked[0] as Diagram;
    const file = join(dir, "speed.grafical");
    writeFileSync(file, writeDiagram(d));
    const node = d.layers.flatMap((l) => l.nodes)[0]?.id ?? "";
    // Each rename gives a new label, so that every run writes: one that changes nothing writes nothing.
    const commands: [string, (k: number) => string[]][] = [
      ["node rename", (k) => ["-f", file, "node", "--set", node, "--label", `renamed ${k}`]],
      ["check", () => ["-f", file, "check"]],
      ["render", () => ["-f", file, "render", "--png", join(dir, "speed.png")]],
    ];
    for (const [name, args] of commands) {
      const ms: number[] = [];
      for (let k = 0; k < 5; k++) {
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
