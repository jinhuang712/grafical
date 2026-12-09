import { describe, expect, it } from "vitest";
import type { SceneEdge } from "../../src/layout/scene/scene.ts";
import { crossingsOf } from "../../src/layout/stats.ts";

function edge(id: string, from: string, to: string, pts: [number, number][]): SceneEdge {
  return { id, from, to, type: "call", points: pts.map(([x, y]) => ({ x, y })) };
}

describe("crossings, counted by the points where routes cross", () => {
  const h = edge("h", "a", "b", [
    [0, 100],
    [200, 100],
  ]);
  const v = edge("v", "c", "d", [
    [100, 0],
    [100, 200],
  ]);
  it("counts a plus-shaped crossing", () => {
    expect(crossingsOf([h, v]).points).toBe(1);
  });
  it("does not count a T-junction, a shared trunk or parallel edges", () => {
    const t = edge("t", "c", "d", [
      [100, 100],
      [100, 200],
    ]);
    expect(crossingsOf([h, t]).points).toBe(0);
    const par = edge("p", "c", "d", [
      [0, 120],
      [200, 120],
    ]);
    expect(crossingsOf([h, par]).points).toBe(0);
  });
});
