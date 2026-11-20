// Lays out every fixture file in test/fixtures with the real measurer, runs the real checker and the
// layout's own geometry checks, prints the measured rules of the target look, and
// renders a PNG through the real renderer. A fixture's name is its file's, such as lanes-layers. Run with:
//   node test/debug/check-fixtures.ts <out-dir> [fixture]

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { check } from "../../src/check/index.ts";
import { layout } from "../../src/layout/index.ts";
import { readDiagram } from "../../src/pipeline/apply.ts";
import { renderPng, renderSvg } from "../../src/render/index.ts";
import { createMeasurer } from "../../src/text/index.ts";
import { defects, groupIntruders, mechanical, textCrossings } from "../geometry/checks.ts";
import { taste } from "../geometry/taste.ts";
import { say } from "../say.ts";

const FIXTURES = join(import.meta.dirname, "../fixtures");
const out = process.argv[2] ?? ".out/check";
const only = process.argv[3];
mkdirSync(out, { recursive: true });
const m = await createMeasurer();
for (const file of readdirSync(FIXTURES)
  .filter((f) => f.endsWith(".grafical"))
  .sort()) {
  const name = file.replace(/\.grafical$/, "");
  if (only !== undefined && only !== name) continue;
  const d = readDiagram(readFileSync(join(FIXTURES, file), "utf8"));
  if (Array.isArray(d)) throw new Error(`the fixture ${name} is refused: ${JSON.stringify(d)}`);
  const t0 = performance.now();
  const scene = layout(d, m);
  const t1 = performance.now();
  const found = check(d, scene, m);
  const svg = renderSvg(scene);
  writeFileSync(join(out, `${name}.svg`), svg);
  writeFileSync(join(out, `${name}.png`), renderPng(svg, 2));
  const counts = new Map<string, number>();
  for (const x of found) counts.set(x.code, (counts.get(x.code) ?? 0) + 1);
  const t = taste(scene);
  const own = [
    ...mechanical(defects(scene)),
    ...textCrossings(scene).map((x) => `text crossing: ${x}`),
    ...groupIntruders(scene).map((x) => `group intruder: ${x}`),
  ];
  say(
    `${name}: ${scene.width}x${scene.height}, layout ${(t1 - t0).toFixed(1)} ms, checker defects ${found.length}`,
    Object.fromEntries(counts),
  );
  say(
    `  edges ${scene.edges.length}, crossings ${t.crossings} (limit ${Math.floor(scene.edges.length / 10)}), bends ${t.bends}, straight ${(100 * t.straight).toFixed(0)}%, max bends ${t.maxBends}, over 2 bends ${t.overBends}, labelled ${(100 * t.labelled).toFixed(0)}%, corridor violations ${t.corridorViolations}`,
  );
  for (const x of found.slice(0, 6)) say(`  ${x.code} ${x.elements.join(",")}: ${x.found}`);
  for (const x of own.slice(0, 12)) say(`  own: ${x}`);
}
