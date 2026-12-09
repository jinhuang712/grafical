// The child of `pnpm bench diff` (bench/diff.ts): lays out a manifest of diagrams
// with the engine under <root> and writes one measurement per diagram. It is
// started once per engine, so the two engines never share a module graph.
//   node bench/diff-measure.ts <root> <manifest.json> <out.json> [<svg-dir>]

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Item } from "./diff.ts";
import { loaderOf } from "./diff-load.ts";
import type { Measure } from "./diff-summary.ts";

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
// The engine's own counts of crossings and bends, as an agent reads them.
const { layout, crossingsOf, bendsOf } = await load("src/layout/index.ts");
const { check } = await load("src/check/index.ts");
const { renderSvg } = await load("src/render/index.ts");
const { createMeasurer } = await load("src/text/index.ts");
const { generate } = await load("test/fuzz/gen.ts");
const m = await createMeasurer();
if (svgDir) mkdirSync(svgDir, { recursive: true });

/** The hash of a scene is kept to this many hex digits: enough to tell whether anything moved. */
const HASH_DIGITS = 12;
/** An error message is kept to this many characters in the record. */
const MESSAGE_CHARS = 60;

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
      bends: scene.edges.reduce((n: number, e: { points: unknown[] }) => n + bendsOf(e.points), 0),
      crossings: crossingsOf(scene.edges).points,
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
