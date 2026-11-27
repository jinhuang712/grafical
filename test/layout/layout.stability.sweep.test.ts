// Stability (DESIGNS.md, "A change keeps every fact it does not name") over random edges added one at a time, beside the
// single operations of layout.stability.test.ts.

import { describe, expect, it } from "vitest";
import { layout, layoutFramed } from "../../src/layout/index.ts";
import { createStubMeasurer } from "../../src/text/stub.ts";
import { catalogSync } from "../fixtures/diagrams.ts";
import { hangGuard } from "../fuzz/fuzz.ts";
import { engineOwned } from "../geometry/checks.ts";
import { say } from "../say.ts";
import { addEdge, randomEdges } from "./ops.ts";
import { d10 } from "./stability.ts";

const m = createStubMeasurer();

/** The random edges added to the fixture catalog-sync, one at a time. */
const EDGES = 40;

describe("stability", () => {
  it(
    `adds ${EDGES} random edges from a fixed seed, one at a time, without a defect`,
    () => {
      let d = catalogSync;
      const out: string[] = [];
      let changed = 0;
      let nodesMoved = 0;
      for (const { edge: x, label } of randomEdges(catalogSync, EDGES, 7)) {
        const op = addEdge(d, x, label);
        const r = d10(layoutFramed(d, m), layoutFramed(op.diagram, m), d, op.diagram, op.named);
        out.push(...r.violations.map((v) => `${x.id}: ${v}`));
        out.push(...engineOwned(layout(op.diagram, m)).map((v) => `${x.id}: ${v}`));
        changed += r.changedRoutes.length;
        nodesMoved += r.moved.length;
        d = op.diagram;
      }
      say(
        `${EDGES} random additions: ${(changed / EDGES).toFixed(1)} routes and ${(nodesMoved / EDGES).toFixed(1)} nodes moved per addition`,
      );
      expect(out).toEqual([]);
    },
    hangGuard(EDGES),
  );
});
