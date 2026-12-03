// The one search for the first clear place along a run (src/layout/base/along.ts).

import { describe, expect, it } from "vitest";
import { firstClear, placesAlong } from "../../src/layout/base/along.ts";

describe("the places along a run", () => {
  it("are its two ends and the 4 px grid between, in the seeker's order", () => {
    expect(placesAlong({ lo: 1, hi: 10 }, "up")).toEqual([1, 4, 8, 10]);
    expect(placesAlong({ lo: 1, hi: 10 }, "down")).toEqual([10, 8, 4, 1]);
    expect(placesAlong({ lo: 0, hi: 8 }, "up")).toEqual([0, 4, 8]);
    expect(placesAlong({ lo: 5, hi: 3 }, "up")).toEqual([]);
  });

  it("outward from a point go nearer first, the lower at a tie", () => {
    expect(placesAlong({ lo: 0, hi: 16 }, { near: 8 })).toEqual([8, 4, 12, 0, 16]);
    expect(placesAlong({ lo: 0, hi: 13 }, { near: 10 })).toEqual([8, 12, 13, 4, 0]);
  });

  it("give the first the seeker's test accepts", () => {
    expect(firstClear({ lo: 0, hi: 20 }, "up", (p) => p > 6)).toBe(8);
    expect(firstClear({ lo: 0, hi: 20 }, "up", () => false)).toBeUndefined();
  });
});
