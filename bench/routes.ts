// `pnpm bench routes`: lays out every routing case and compares it with its saved baseline.
//   pnpm bench routes                 print one record per case, then the totals
//   pnpm bench routes --write         save these numbers as the baseline
//   pnpm bench routes --render <dir>  also write each case's PNG

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parse, stringify } from "yaml";
import { check } from "../src/check/index.ts";
import { countCrossings } from "../src/check/measures.ts";
import { layout } from "../src/layout/index.ts";
import type { Scene } from "../src/layout/scene/scene.ts";
import { routeStats } from "../src/layout/stats.ts";
import { diskAt } from "../src/pipeline/disk.ts";
import { isReport, loadDiagram } from "../src/pipeline/pipeline.ts";
import { renderPng, renderSvg } from "../src/render/index.ts";
import { createMeasurer } from "../src/text/index.ts";
import type { Measurer } from "../src/text/types.ts";
import { out } from "./out.ts";

const HOME = join(import.meta.dirname, "routes");
const BASELINE = join(HOME, "baseline.yaml");

/** A detour is kept to two decimals: this many steps in one unit. */
const DETOUR_STEPS = 100;
/** The scale of the PNG that `--render` writes: one pixel to one unit of the picture. */
const RENDER_SCALE = 1;

interface Case {
  name: string;
  file?: string;
  standard: number;
  floor?: number;
  tests: string;
}

interface Numbers {
  crossings: number;
  bends: number;
  length: number;
  /** The longest edge against the shortest way between its ends. */
  detour: number;
  defects: number;
}

interface Pt {
  x: number;
  y: number;
}

const FIELDS = ["crossings", "bends", "length", "detour", "defects"] as const;
type Field = (typeof FIELDS)[number];

/** The length of a route that runs along the axes. */
function routeLength(points: readonly Pt[]): number {
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1] as Pt;
    const q = points[i] as Pt;
    length += Math.abs(p.x - q.x) + Math.abs(p.y - q.y);
  }
  return length;
}

function detourOf(edges: readonly { points: readonly Pt[] }[]): number {
  let worst = 1;
  for (const e of edges) {
    const a = e.points[0];
    const b = e.points.at(-1);
    if (a === undefined || b === undefined) continue;
    const direct = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    if (direct > 0) worst = Math.max(worst, routeLength(e.points) / direct);
  }
  return Math.round(worst * DETOUR_STEPS) / DETOUR_STEPS;
}

/** Lays out one case and counts what its routes cost. */
function measureCase(c: Case, m: Measurer): { numbers: Numbers; scene: Scene } {
  const d = loadDiagram(diskAt(process.cwd()), c.file ?? join(HOME, `${c.name}.grafical`));
  if (isReport(d)) throw new Error(`${c.name}: ${d.errors?.[0]?.code ?? "unreadable"}`);
  const scene = layout(d, m);
  const stats = routeStats(scene.edges.map((e) => e.points));
  const numbers: Numbers = {
    crossings: countCrossings(scene.edges),
    bends: stats.bends,
    length: stats.length,
    detour: detourOf(scene.edges),
    defects: check(d, scene, m).length,
  };
  return { numbers, scene };
}

/** The record of one case: each number, or `was->now` where it moved from the baseline. */
function caseRecord(c: Case, now: Numbers, was: Numbers | undefined): string {
  const moved = FIELDS.filter((f) => was !== undefined && was[f] !== now[f]);
  const shown = FIELDS.map(
    (f) => `${f}=${moved.includes(f) ? `${was?.[f]}->${now[f]}` : now[f]}`,
  ).join(" ");
  const floor = c.floor === undefined ? "" : ` floor=${c.floor}`;
  return `case name=${c.name} standard=${c.standard}${floor} ${shown}`;
}

/** Against the baseline, a case is better when nothing grew and something shrank, and worse when anything grew. */
function against(now: Numbers, was: Numbers): "better" | "worse" | "same" {
  if (FIELDS.some((f) => now[f] > was[f])) return "worse";
  return FIELDS.some((f) => now[f] < was[f]) ? "better" : "same";
}

/** Runs every case, prints its record and the totals, and with `write` saves the numbers as the baseline. */
export async function runRoutes(options: { write: boolean; render?: string }): Promise<void> {
  const cases = parse(readFileSync(join(HOME, "cases.yaml"), "utf8")) as Case[];
  const saved: Record<string, Numbers> = options.write ? {} : parse(readFileSync(BASELINE, "utf8"));
  const m = await createMeasurer();
  if (options.render !== undefined) mkdirSync(options.render, { recursive: true });
  const now: Record<string, Numbers> = {};
  const verdicts = { better: 0, worse: 0, same: 0 };
  for (const c of cases) {
    const { numbers, scene } = measureCase(c, m);
    now[c.name] = numbers;
    const was = saved[c.name];
    out(caseRecord(c, numbers, was));
    if (was !== undefined) verdicts[against(numbers, was)]++;
    if (options.render !== undefined) {
      writeFileSync(
        join(options.render, `${c.name}.png`),
        renderPng(renderSvg(scene), RENDER_SCALE),
      );
    }
  }
  const sum = (f: Field) => Object.values(now).reduce((total, n) => total + n[f], 0);
  out(
    `total cases=${cases.length} better=${verdicts.better} worse=${verdicts.worse} crossings=${sum("crossings")} bends=${sum("bends")} length=${Math.round(sum("length"))} defects=${sum("defects")}`,
  );
  if (options.write) writeFileSync(BASELINE, stringify(now));
}
