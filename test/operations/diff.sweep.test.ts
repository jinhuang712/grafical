// The diff of a random diagram from nothing, replayed one command line at a time through the write path, layout and
// checks included, as a shell runs `grafical diff` (specs/decisions, "One command is one write, and running it twice
// changes nothing"). A diagram with a defect the agent owns is left out: no write can make it, in any order.

import { describe, expect, it } from "vitest";
import { check } from "../../src/check/index.ts";
import { layout } from "../../src/layout/index.ts";
import type { Diagram } from "../../src/objects/diagram.ts";
import { writeDiagram } from "../../src/objects/io.ts";
import { diffDiagrams } from "../../src/operations/diff/index.ts";
import { attempt, isReport } from "../../src/pipeline/pipeline.ts";
import { createMeasurer } from "../../src/text/index.ts";
import { hangGuard } from "../fuzz/fuzz.ts";
import { generate } from "../fuzz/gen.ts";
import { replays } from "./replays.ts";

const SEEDS = 60;

/** The pairs of random diagrams whose diffs run as operations both ways and from nothing. */
const PAIRS = 40;

/**
 * The seeds whose replay is refused on the way, each by a defect of the agent's at an edge's line: a group's title
 * (title-blocked: 16, 33, 42, 59) or an edge's label (label-blocked: 3, 56) that an edge comes near while fewer edges
 * are drawn than in the end. Each is refused with the generator's attached nodes left out too. The list may only
 * shrink while the generator stays the same; a change to the generator lists anew the seeds it refuses.
 */
const REFUSED = [3, 16, 33, 42, 56, 59];

describe("diff replay", () => {
  it(
    `the diff of ${SEEDS} random diagrams replays line by line through every write's checks`,
    async () => {
      const m = await createMeasurer();
      const refused: number[] = [];
      for (let seed = 1; seed <= SEEDS; seed++) {
        const want = generate(seed, m).diagram;
        if (check(want, layout(want, m), m).some((x) => x.owner === "agent")) continue;
        let d: Diagram | null = null;
        let ok = true;
        for (const op of diffDiagrams(null, want)) {
          const r = attempt(d, op, { command: "replay" }, m);
          if (isReport(r)) {
            ok = false;
            break;
          }
          d = r.next;
        }
        if (!ok) refused.push(seed);
        else expect(writeDiagram(d as Diagram)).toBe(writeDiagram(want));
      }
      expect(refused).toEqual(REFUSED);
    },
    hangGuard(SEEDS),
  );

  // Each line of a diff is a write of its own, and every one leaves a diagram a write accepts.
  it(
    `replays to the same file, between any two of ${PAIRS} pairs of random diagrams and from nothing`,
    async () => {
      const m = await createMeasurer();
      for (let seed = 1; seed <= PAIRS; seed++) {
        const a = generate(seed, m).diagram;
        const b = generate(seed + 5000, m).diagram;
        replays(a, b);
        replays(b, a);
        replays(null, b);
      }
    },
    hangGuard(2 * PAIRS),
  );
});
