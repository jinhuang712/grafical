// Regression: Haiku's own build of the public brief, replayed operation by
// operation the way the command line applies it, with the real measurer. In the
// phase 1 smoke test five of these writes failed on defects the engine owns. Now
// no write may leave a defect the engine owns (specs/decisions, "Defects owned by who can fix them"), nor an edge through text or a
// node inside a group it does not belong to.
//
// Since phase 1b nodes are 136 px wide, so one of Haiku's sublabels no
// longer fits on one line: that is an overflow, a defect the agent owns and would
// fix with a shorter sublabel. Those are counted, not failed.
//
// The run was recorded while grafical still picked the slot of a node added without
// a place. Since the agent states every order (specs/decisions, "The agent states every
// order"), such a node is replayed with --last, the order Haiku wrote them in.

import { describe, expect, it } from "vitest";
import { check } from "../../src/check/index.ts";
import { DEFECT_OWNER } from "../../src/core/errors.ts";
import { layout } from "../../src/layout/index.ts";
import type { Diagram } from "../../src/objects/index.ts";
import type { Op } from "../../src/operations/ops.ts";
import { applyOps } from "../../src/pipeline/apply.ts";
import { createMeasurer } from "../../src/text/index.ts";
import { haikuCatalogSync } from "../fixtures/haiku-catalog-sync.ts";
import { groupIntruders, textCrossings } from "../geometry/checks.ts";
import { say } from "../say.ts";

describe("Haiku's catalog-sync build", () => {
  it("leaves no defect the engine owns after any operation", async () => {
    const m = await createMeasurer();
    let d: Diagram | null = null;
    const problems: string[] = [];
    const agent = new Set<string>();
    const placed = (op: Op): Op =>
      op.op === "node.set" &&
      op.from === undefined &&
      op.first === undefined &&
      op.last === undefined &&
      op.before === undefined &&
      op.after === undefined
        ? { ...op, last: true }
        : op;
    haikuCatalogSync.forEach((op, i) => {
      const res = applyOps(d, [placed(op)]);
      if ("errors" in res) {
        problems.push(`#${i} ${op.op}: ${res.errors.map((e) => e.code).join(", ")}`);
        return;
      }
      d = res.diagram;
      const scene = layout(d, m);
      for (const x of check(d, scene, m)) {
        const line = `${x.code} [${x.elements.join(", ")}] ${x.found}`;
        if (DEFECT_OWNER[x.code] === "agent") agent.add(line);
        else problems.push(`#${i} ${op.op}: ${line}`);
      }
      for (const x of [...textCrossings(scene), ...groupIntruders(scene)]) {
        problems.push(`#${i} ${op.op}: ${x}`);
      }
    });
    say(`agent-owned defects on the way: ${[...agent].join("; ") || "none"}`);
    expect(problems).toEqual([]);
    // 21 edges added, one removed: every write went through.
    const final = d as Diagram | null;
    expect(final?.edges.length).toBe(20);
  }, 60_000);
});
