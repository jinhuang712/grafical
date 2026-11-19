// Prints the geometry checks for every fixture. Run: node test/debug/defects.ts

import { layout } from "../../src/layout/index.ts";
import { createStubMeasurer } from "../../src/text/stub.ts";
import { catalogSync, dense, edgeCases, tiny } from "../fixtures/diagrams.ts";
import { defects, mechanical } from "../geometry/checks.ts";
import { say } from "../say.ts";

const m = createStubMeasurer();
for (const [name, d] of Object.entries({
  tiny,
  "edge-cases": edgeCases,
  "catalog-sync": catalogSync,
  dense,
})) {
  const list = mechanical(defects(layout(d, m)));
  say(`${name}: ${list.length}`);
  for (const x of list) say(`  ${x}`);
}
