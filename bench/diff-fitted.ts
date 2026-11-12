// A child of `pnpm bench diff` (bench/diff.ts): runs the fuzz generator of the engine under
// <root> over seeds 1..<n> and writes what it had to fit, as bench/diff.ts' `Fitted`, or null
// when that generator is from before it counted.
//   node bench/diff-fitted.ts <root> <n> <out.json>

import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { type Fitted, sortOf } from "./diff.ts";

const [root, seeds, out] = process.argv.slice(2) as [string, string, string];
const load = (rel: string) => import(pathToFileURL(join(root, rel)).href);
const { generate } = await load("test/fuzz/gen.ts");
const { createMeasurer } = await load("src/text/index.ts");
const m = await createMeasurer();

let found: Fitted | null = { labels: 0, fitted: [] };
for (let seed = 1; seed <= Number(seeds) && found !== null; seed++) {
  const g: { labels?: number; fitted?: string[] } = generate(seed, m);
  if (g.labels === undefined || g.fitted === undefined) found = null;
  else {
    found.labels += g.labels;
    found.fitted.push(...g.fitted.map(sortOf));
  }
}
writeFileSync(out, JSON.stringify(found));
