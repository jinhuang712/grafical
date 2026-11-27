// The separate geometry check (GOALS.md, "Mechanical defects") over random diagrams, beside the fixtures of
// geometry.test.ts.

import { describe, expect, it } from "vitest";
import { checkSvg } from "../../bench/geometry.ts";
import { layout } from "../../src/layout/index.ts";
import { renderSvg } from "../../src/render/index.ts";
import { createMeasurer } from "../../src/text/index.ts";
import { hangGuard } from "../fuzz/fuzz.ts";
import { generate } from "../fuzz/gen.ts";

const SEEDS = 100;

describe('the separate geometry check (GOALS.md, "Mechanical defects")', () => {
  it(
    `finds nothing in grafical's pictures of ${SEEDS} random diagrams`,
    async () => {
      const m = await createMeasurer();
      const found: string[] = [];
      for (let seed = 1; seed <= SEEDS; seed++) {
        for (const x of checkSvg(renderSvg(layout(generate(seed, m).diagram, m)), m))
          found.push(`seed ${seed}: ${x.code} ${x.found}`);
      }
      expect(found).toEqual([]);
    },
    hangGuard(SEEDS),
  );
});
