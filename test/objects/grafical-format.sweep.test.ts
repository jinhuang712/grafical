// The .grafical file holds random diagrams with nothing lost (specs/grafical-file.md), beside the fixtures of
// grafical-format.test.ts.

import { describe, expect, it } from "vitest";
import { createMeasurer } from "../../src/text/index.ts";
import { hangGuard } from "../fuzz/fuzz.ts";
import { generate } from "../fuzz/gen.ts";
import { readBack, written } from "./round-trip.ts";

const SEEDS = 200;

describe("the .grafical file", () => {
  it(
    `holds ${SEEDS} random diagrams with nothing lost`,
    async () => {
      const m = await createMeasurer();
      for (let seed = 1; seed <= SEEDS; seed++) {
        const d = generate(seed, m).diagram;
        expect(readBack(d), `seed ${seed}`).toEqual(written(d));
      }
    },
    hangGuard(SEEDS),
  );
});
