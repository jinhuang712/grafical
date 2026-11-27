// Notes in the picture (specs/decisions, "Notes as callouts or footnotes") over random diagrams, beside the cases of
// notes.test.ts.

import { describe, expect, it } from "vitest";
import { rectInside, rectsOverlap } from "../../src/core/geometry.ts";
import { layout } from "../../src/layout/index.ts";
import { createMeasurer } from "../../src/text/index.ts";
import { hangGuard } from "../fuzz/fuzz.ts";
import { generate } from "../fuzz/gen.ts";

const SEEDS = 40;

describe('notes in the picture (specs/decisions, "Notes as callouts or footnotes")', () => {
  it(
    `a footnote's number lies wholly inside a group, lane or band, or wholly outside it, in ${SEEDS} random diagrams`,
    async () => {
      const m = await createMeasurer();
      const across: string[] = [];
      for (let seed = 1; seed <= SEEDS; seed++) {
        const d = generate(seed, m).diagram;
        // Every note a footnote, and one more on each edge.
        const notes = (d.notes ?? []).map((x) => ({ ...x, footnote: true as const }));
        const on = new Set(notes.map((x) => x.on));
        for (const e of d.edges)
          if (!on.has(e.id)) notes.push({ on: e.id, text: "x", footnote: true });
        const scene = layout({ ...d, notes }, m);
        const areas = [
          ...(scene.groups ?? []).map((g) => g.rect),
          ...(scene.lanes ?? []).map((x) => x.rect),
          ...(scene.bands ?? []).map((b) => b.rect),
        ];
        for (const x of scene.notes ?? []) {
          if (x.mark === undefined) continue;
          const { x: cx, y: cy, r } = x.mark;
          const box = { x: cx - r, y: cy - r, w: 2 * r, h: 2 * r };
          if (areas.some((a) => rectsOverlap(a, box) && !rectInside(box, a)))
            across.push(`seed ${seed} ${x.on}`);
        }
      }
      expect(across).toEqual([]);
    },
    hangGuard(SEEDS),
  );
});
