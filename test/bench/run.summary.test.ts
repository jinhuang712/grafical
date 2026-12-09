// The defect split of a check, the summary tables and a report run.

import { describe, expect, it } from "vitest";
import { parseCheckAll } from "../../bench/defect-check.ts";
import {
  formatReport,
  formatReportPlan,
  planReport,
  reportRound,
  reportTask,
} from "../../bench/report.ts";
import type { StepRecord } from "../../bench/run.ts";
import {
  buildChainTable,
  buildNetTable,
  buildTable,
  type Loaded,
  normalizeChain,
  stat,
} from "../../bench/summary.ts";

describe("defect split from grafical check --all", () => {
  it("counts engine and agent defects", () => {
    // An answer with no problems leaves the section out (DECISIONS.md, "An answer says what happened, and a write
    // reports only what it changed").
    expect(parseCheckAll('{"outcome":"OK","counts":{"nodes":1}}')).toEqual({
      engineDefects: 0,
      agentDefects: 0,
    });
    // A warning is no defect (DECISIONS.md, "Refusals say what happened and which commands can change it").
    const blocks = JSON.stringify({
      outcome: "REFUSED",
      problems: [
        { kind: "DEFECT", code: "edge-overlap", detail: { owner: "engine" } },
        { kind: "DEFECT", code: "overflow", detail: { owner: "agent" } },
        { kind: "WARNING", code: "bent-edge", detail: { edge: "a-b" } },
      ],
    });
    expect(parseCheckAll(blocks)).toEqual({ engineDefects: 1, agentDefects: 1 });
  });

  it("is null when the output is no answer: none, one with no outcome, text, or a defect with no owner", () => {
    expect(parseCheckAll("")).toBeNull();
    expect(
      parseCheckAll('{"problems":[{"kind":"DEFECT","detail":{"owner":"engine"}}]}'),
    ).toBeNull();
    expect(parseCheckAll("REFUSED\n<problems>")).toBeNull();
    expect(
      parseCheckAll('{"outcome":"REFUSED","problems":[{"kind":"DEFECT","code":"x"}]}'),
    ).toBeNull();
  });
});

describe("summary", () => {
  const rec = (
    cost: number,
    fresh: number,
    hit: number,
    arm: "raw" | "grafical" = "raw",
  ): StepRecord =>
    ({
      step: "e1",
      arm,
      modelAlias: "haiku",
      isError: false,
      finished: true,
      costUsd: cost,
      wallSeconds: 10,
      apiSeconds: 8,
      turns: 3,
      toolCallTotal: 4,
      imageReads: 1,
      regenerations: 0,
      tokens: { fresh, cacheHitRate: hit },
      grafical: arm === "grafical" ? { rejectedShare: 0.1, permissionDenials: 0 } : null,
      offTool: arm === "grafical" ? 0 : null,
      engineDefects: arm === "grafical" ? 2 : null,
      agentDefects: arm === "grafical" ? 0 : null,
      diagramPngUpdated: true,
    }) as unknown as StepRecord;

  it("formats mean and range", () => {
    expect(stat([1, 2, 3], 1)).toBe("2.0 (1.0–3.0)");
    expect(stat([], 1)).toBe("–");
  });

  it("builds one row per cell and a net table minus the baseline", () => {
    const runs = [1, 2, 3].map((i) => ({
      chain: `raw-haiku-r${i}`,
      record: rec(0.1 * i, 1000 * i, 0.5),
    }));
    const table = buildTable(runs);
    expect(table.split("\n")).toHaveLength(3);
    expect(table).toContain("0.200 (0.100–0.300)");
    const net = buildNetTable(runs, [rec(0.05, 400, 0.6)]);
    expect(net).toContain("0.150 (0.050–0.250)");
    expect(net).toContain("1600 (600–2600)");
  });

  it("sums a chain's per-step costs, and shows a step with no new picture", () => {
    const step = (name: string, cost: number, extra: Partial<StepRecord> = {}): Loaded => ({
      chain: "grafical-haiku-r1",
      record: { ...rec(cost, 1, 0.5, "grafical"), step: name, diagramPngUpdated: true, ...extra },
    });
    const runs = [step("e1", 0.03, { diagramPngUpdated: false }), step("e2-add-node", 0.005)];
    expect(buildChainTable(runs)).toContain("| grafical | haiku | 1 | 0.035 (0.035–0.035) |");
    const table = buildTable(runs);
    expect(table).toContain("0/1"); // e1 finished without diagram.png
    expect(table).toContain("1/1");
  });

  it("turns old running-total records into per-step ones, in step order", () => {
    const old = (name: string, total: number, api: number) =>
      ({ step: name, arm: "grafical", costUsd: total, apiSeconds: api }) as unknown as StepRecord;
    const fixed = normalizeChain([
      old("e2-move-node", 0.0375, 124),
      old("e1", 0.0309, 109),
      old("e2-add-node", 0.036, 121),
    ]);
    expect(fixed.map((r) => r.step)).toEqual(["e1", "e2-add-node", "e2-move-node"]);
    expect(fixed.map((r) => r.costUsd.toFixed(4))).toEqual(["0.0309", "0.0051", "0.0015"]);
    expect(fixed.map((r) => r.sessionCostUsd)).toEqual([0.0309, 0.036, 0.0375]);
    // New records already carry sessionCostUsd and are left alone.
    const fresh = { ...old("e1", 0.01, 1), sessionCostUsd: 0.5 };
    expect(normalizeChain([fresh])[0]?.costUsd).toBe(0.01);
  });
});

describe("a report run", () => {
  it("is one draft and one report, and takes the change script when asked", () => {
    const task = reportTask({ brief: "scale-10" });
    expect(task).toEqual({ id: "scale-10", brief: "scale-10.md" });
    expect(planReport({ round: "r", model: "haiku", task, withChanges: false }).calls).toBe(2);
    const all = planReport({ round: "r", model: "haiku", task, withChanges: true });
    expect(all.calls).toBe(all.changes.length + 2);
    expect(formatReportPlan(all)).toContain("calls=");
  });

  it("names a round from the clock, and never one it could reuse", () => {
    expect(reportRound(new Date("2026-11-06T14:05:09Z"))).toBe("report-20261106-140509");
  });

  it("puts the cost above the agent's own report", () => {
    const page = formatReport({
      name: "r: t",
      steps: [],
      reflectionUsd: 0.25,
      reflection: "## Where",
    });
    expect(page).toContain("$0.2500");
    expect(page.indexOf("Cost")).toBeLessThan(page.indexOf("## Where"));
    expect(formatReport({ name: "r", steps: [], reflectionUsd: null, reflection: "" })).toContain(
      "(no report)",
    );
  });
});
