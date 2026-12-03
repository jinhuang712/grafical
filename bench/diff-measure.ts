// The child of `pnpm bench diff` (bench/diff.ts): lays out a manifest of diagrams
// with the engine under <root> and writes one measurement per diagram. It is
// started once per engine, so the two engines never share a module graph.
//   node bench/diff-measure.ts <root> <manifest.json> <out.json> [<svg-dir>]

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Item, Measure } from "./diff.ts";
import { loaderOf } from "./diff-load.ts";

const [root, manifest, out, svgDir] = process.argv.slice(2) as [string, string, string, string?];
const load = loaderOf(root);
const pipeline = await load(
  "src/pipeline/pipeline.ts",
  "src/engine/pipeline.ts",
  "src/cli/pipeline.ts",
);
// An engine with a disk value reads paths through it; an older one reads the path itself.
const disk = existsSync(join(root, "src/pipeline/disk.ts"))
  ? (await load("src/pipeline/disk.ts")).diskAt(process.cwd())
  : undefined;
const loadDiagram = (file: string) =>
  disk === undefined ? pipeline.loadDiagram(file) : pipeline.loadDiagram(disk, file);
const { layout } = await load("src/layout/index.ts");
const { check } = await load("src/check/index.ts");
const { countCrossings } = await load("src/check/measures.ts", "src/check/taste.ts");
const { renderSvg } = await load("src/render/index.ts");
const { createMeasurer } = await load("src/text/index.ts");
const { generate } = await load("test/fuzz/gen.ts");
const m = await createMeasurer();
if (svgDir) mkdirSync(svgDir, { recursive: true });

/** Two coordinates this close, in pixels, lie on one line. */
const ON_LINE = 0.01;
/** The hash of a scene is kept to this many hex digits: enough to tell whether anything moved. */
const HASH_DIGITS = 12;
/** An error message is kept to this many characters in the record. */
const MESSAGE_CHARS = 60;

type Pt = { x: number; y: number };

/** The direction of a segment: horizontal, vertical or diagonal. */
function directionOf(a: Pt, b: Pt): "h" | "v" | "d" {
  if (Math.abs(a.y - b.y) < ON_LINE) return "h";
  return Math.abs(a.x - b.x) < ON_LINE ? "v" : "d";
}

/** Corners over all edges: a run of horizontal or vertical runs counts once (src/check/measures.ts does the same). */
function bendsOf(edges: { points: { x: number; y: number }[] }[]): number {
  let n = 0;
  for (const e of edges) {
    let last: "h" | "v" | "d" | undefined;
    let runs = 0;
    for (let i = 1; i < e.points.length; i++) {
      const a = e.points[i - 1] as Pt;
      const b = e.points[i] as Pt;
      const dir = directionOf(a, b);
      if (dir === "d" || dir !== last) runs++;
      last = dir;
    }
    n += Math.max(0, runs - 1);
  }
  return n;
}

const items: Item[] = JSON.parse(readFileSync(manifest, "utf8"));
const result: Measure[] = [];
for (const [i, item] of items.entries()) {
  try {
    const d = item.file !== undefined ? loadDiagram(item.file) : generate(item.seed, m).diagram;
    if (pipeline.isReport(d)) {
      result.push({ id: item.id, error: d.errors?.[0]?.code ?? "report" });
      continue;
    }
    const scene = layout(d, m);
    const defects: string[] = check(d, scene, m).map(
      (x: { owner: string; code: string }) => `${x.owner}:${x.code}`,
    );
    result.push({
      id: item.id,
      hash: createHash("sha1").update(JSON.stringify(scene)).digest("hex").slice(0, HASH_DIGITS),
      bends: bendsOf(scene.edges),
      crossings: countCrossings(scene.edges),
      width: scene.width,
      height: scene.height,
      defects,
    });
    if (svgDir && item.render) writeFileSync(join(svgDir, `${i}.svg`), renderSvg(scene));
  } catch (e) {
    result.push({
      id: item.id,
      error: `threw:${String((e as Error).message).slice(0, MESSAGE_CHARS)}`,
    });
  }
}
writeFileSync(out, JSON.stringify(result));
