import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ALLOWED_TOOLS, ARMS, chainName, MMDC_HOME, REPO } from "../../bench/arms.ts";
import { prepareChainDir } from "../../bench/chain-dir.ts";
import {
  chainSteps,
  claudeArgs,
  draftPrompt,
  loadChanges,
  loadIntents,
  parseChanges,
  reflectArgs,
  reflectPrompt,
} from "../../bench/chain-script.ts";
import {
  formatReport,
  formatReportPlan,
  planReport,
  reportRound,
  reportTask,
} from "../../bench/report.ts";
import { collectReflections, parseCheckAll, type StepRecord } from "../../bench/run.ts";
import { planSmoke } from "../../bench/smoke.ts";
import { PARTS, PRIVATE, partCommands, planPart } from "../../bench/stage1.ts";
import {
  buildChainTable,
  buildNetTable,
  buildTable,
  type Loaded,
  normalizeChain,
  stat,
} from "../../bench/summary.ts";

describe("claude arguments", () => {
  const base = { prompt: "P", model: "haiku", tools: ["Read"], persist: false };

  it("uses stream-json with --verbose, the budget cap and the model", () => {
    const a = claudeArgs(base);
    expect(a.slice(0, 2)).toEqual(["-p", "P"]);
    expect(a[a.indexOf("--output-format") + 1]).toBe("stream-json");
    expect(a).toContain("--verbose");
    expect(a[a.indexOf("--max-budget-usd") + 1]).toBe("1");
    expect(a[a.indexOf("--model") + 1]).toBe("haiku");
    expect(a[a.indexOf("--allowedTools") + 1]).toBe("Read");
  });

  it("drops --no-session-persistence when a later step resumes", () => {
    expect(claudeArgs(base)).toContain("--no-session-persistence");
    expect(claudeArgs({ ...base, persist: true })).not.toContain("--no-session-persistence");
  });

  it("resumes a session by id", () => {
    const a = claudeArgs({ ...base, persist: true, resume: "abc" });
    expect(a[a.indexOf("--resume") + 1]).toBe("abc");
  });

  it("passes no --allowedTools for the empty baseline", () => {
    expect(claudeArgs({ ...base, tools: [] })).not.toContain("--allowedTools");
  });
});

describe("arms and prompts", () => {
  it("the arms' prompts differ only in the tool line", () => {
    const r = draftPrompt("raw").split("\n");
    for (const [arm, tool] of [
      ["grafical", "grafical render"],
      ["mermaid", "mmdc"],
    ] as const) {
      const a = draftPrompt(arm).split("\n");
      expect(a).toHaveLength(r.length);
      const differing = a.filter((line, i) => line !== r[i]);
      expect(differing).toHaveLength(1);
      expect(differing[0]).toContain(tool);
    }
  });

  it("gives every arm the same tools, with full Bash", () => {
    for (const arm of ARMS) expect(ALLOWED_TOOLS[arm]).toEqual(ALLOWED_TOOLS.raw);
    expect(ALLOWED_TOOLS.grafical).toContain("Bash");
    expect(ALLOWED_TOOLS.grafical.some((t) => t.startsWith("Bash("))).toBe(false);
  });

  it("prepares a run directory with the brief, and a grafical wrapper only for that arm", () => {
    const root = mkdtempSync(join(tmpdir(), "bench-"));
    const g = join(root, "g");
    prepareChainDir(g, "grafical");
    expect(existsSync(join(g, "brief.md"))).toBe(true);
    const wrapper = join(g, "bin", "grafical");
    expect(readFileSync(wrapper, "utf8")).toContain(`${REPO}/src/cli/main.ts`);
    expect(statSync(wrapper).mode & 0o111).not.toBe(0);
    const r = join(root, "r");
    prepareChainDir(r, "raw");
    expect(existsSync(join(r, "bin"))).toBe(false);
    expect(() => prepareChainDir(r, "raw")).toThrow(/exists/);
  });

  it("gives a task its own brief, a loose prompt none, and the Mermaid arm an mmdc wrapper", () => {
    const root = mkdtempSync(join(tmpdir(), "bench-"));
    const s = join(root, "s");
    prepareChainDir(s, "raw", { id: "scale-10", brief: "scale-10.md" });
    expect(readFileSync(join(s, "brief.md"), "utf8")).toContain("notify");
    const i = join(root, "i");
    const intent = loadIntents()[0];
    prepareChainDir(i, "grafical", intent);
    expect(existsSync(join(i, "brief.md"))).toBe(false);
    expect(chainSteps("grafical", [], intent)[0]?.prompt).toContain(intent?.request ?? "?");
    expect(chainName("raw", "haiku", 2, intent)).toBe(`${intent?.id}.raw-haiku-r2`);
    if (existsSync(join(MMDC_HOME, "node_modules", ".bin", "mmdc"))) {
      const m = join(root, "m");
      prepareChainDir(m, "mermaid");
      expect(readFileSync(join(m, "bin", "mmdc"), "utf8")).toContain("puppeteer.json");
    }
  });

  it("lists 10 loose prompts for E3, each about three sentences", () => {
    const intents = loadIntents();
    expect(intents).toHaveLength(10);
    for (const t of intents) {
      const sentences = (t.request ?? "").split(/[.!?](\s|$)/).filter((x) => x.trim().length > 3);
      expect(sentences.length).toBeGreaterThanOrEqual(2);
      expect(sentences.length).toBeLessThanOrEqual(4);
    }
  });
});

describe("stage 1 plan", () => {
  it("has the parts and sizes the owner approved, and one reflection a chain", () => {
    const drawing = (p: (typeof PARTS)[number]) =>
      partCommands(planPart(p)).filter((c) => c.step !== "reflection");
    const sizes = Object.fromEntries(PARTS.map((p) => [p, drawing(p).length]));
    expect(sizes).toEqual({
      e1e2: 81,
      opus: 6,
      scale: 27,
      intent: 10,
      mvp: 3,
      hints: 15,
      nohints: 15,
      hints2: 15,
      hints3: 15,
      hints4: 15,
      help: 33,
      brief: 6,
      help2: 33,
      help3: 33,
      records: 33,
      reflect: 33,
    });
    expect(planPart("mvp").runs.startsWith(PRIVATE)).toBe(true);
    for (const p of PARTS) {
      const reflections = partCommands(planPart(p)).filter((c) => c.step === "reflection");
      expect(reflections, p).toHaveLength(planPart(p).chains.length);
      for (const c of reflections) {
        expect(c.argv).toContain("--resume");
        expect(c.argv).not.toContain("--allowedTools");
      }
    }
  });

  it("gives every model the same prompt, word for word", () => {
    const prompts = (part: "e1e2" | "opus") =>
      new Map(
        partCommands(planPart(part))
          .filter((c) => c.step === "e1")
          .map((c) => [c.chain.split("-")[0], c.argv[1]]),
      );
    const haiku = prompts("e1e2");
    const opus = prompts("opus");
    for (const [arm, prompt] of opus) {
      expect(prompt).toBe(haiku.get(arm));
      expect(prompt).not.toMatch(/haiku|opus|sonnet/i);
    }
  });
});

describe("change script", () => {
  it("lists the 8 change types, 4 of them for phase 1", () => {
    const changes = loadChanges();
    expect(changes).toHaveLength(8);
    expect(changes.filter((c) => c.phase1).map((c) => c.id)).toEqual([
      "add-node",
      "move-node",
      "rename-node",
      "remove-node",
    ]);
  });

  it("parses a flat list", () => {
    expect(
      parseChanges("# c\n- id: a\n  type: t\n  phase1: true\n  request: do it: now\n"),
    ).toEqual([{ id: "a", type: "t", phase1: true, request: "do it: now" }]);
  });

  it("builds a draft step and one step per change", () => {
    const steps = chainSteps(
      "raw",
      loadChanges().filter((c) => c.phase1),
    );
    expect(steps.map((s) => s.step)).toEqual([
      "e1",
      "e2-add-node",
      "e2-move-node",
      "e2-rename-node",
      "e2-remove-node",
    ]);
    expect(steps[1]?.prompt).toContain("Change request 1 of 4");
  });
});

describe("smoke plan", () => {
  it("is 6 chains and 36 claude calls, the E2 ones and the reflections resuming", () => {
    const plan = planSmoke("t");
    expect(plan.chains).toHaveLength(6);
    expect(plan.commands).toHaveLength(36);
    const e2 = plan.commands.filter((c) => c.step.startsWith("e2-"));
    expect(e2).toHaveLength(24);
    for (const c of e2) expect(c.argv).toContain("--resume");
    const reflections = plan.commands.filter((c) => c.step === "reflection");
    expect(reflections).toHaveLength(6);
    for (const c of reflections) expect(c.argv).toContain("--resume");
    // Every drawing call stays on disk for the next to resume; nothing resumes a reflection.
    for (const c of plan.commands.filter((x) => x.step !== "reflection")) {
      expect(c.argv).not.toContain("--no-session-persistence");
    }
  });

  it("prints the plan on --dry-run without calling claude", () => {
    const out = execFileSync(
      process.execPath,
      [join(REPO, "bench", "cli.ts"), "smoke", "--dry-run"],
      {
        encoding: "utf8",
        // A PATH with no claude: a real call would fail here.
        env: { PATH: join(REPO, "node_modules", ".bin") },
      },
    );
    expect(out).toContain("runs (claude calls): 36");
    expect(out.match(/claude -p /g)).toHaveLength(36);
    // Both arms get the same tools, and none is narrowed to `Bash(grafical *)`; a reflection gets none.
    expect(out.match(/--allowedTools Bash,Read,Write,Edit/g)).toHaveLength(30);
    expect(out).not.toContain("Bash(grafical");
  });
});

describe("reflection", () => {
  it("asks each arm about its own tool, with no tools to change anything", () => {
    expect(reflectPrompt("grafical")).toContain("Where grafical got in the way");
    expect(reflectPrompt("mermaid")).toContain("Where mmdc got in the way");
    expect(reflectPrompt("grafical")).toContain("What I changed after the first draft");
    const a = reflectArgs("grafical", "haiku", "abc");
    expect(a.slice(a.indexOf("--resume"), a.indexOf("--resume") + 2)).toEqual(["--resume", "abc"]);
    expect(a).not.toContain("--allowedTools");
    expect(a).toContain("--no-session-persistence");
  });

  it("collects a round's reports, a heading per chain, with their cost", () => {
    const round = mkdtempSync(join(tmpdir(), "bench-round-"));
    for (const [chain, text, cost] of [
      ["b.grafical-haiku-r1", "## How I drew it\n\nRows by request.", 0.012],
      ["a.grafical-haiku-r1", "## How I drew it\n\nOne group a system.", 0.008],
    ] as const) {
      mkdirSync(join(round, chain, "reflection"), { recursive: true });
      writeFileSync(join(round, chain, "reflection", "reflection.md"), `${text}\n`);
      writeFileSync(
        join(round, chain, "reflection", "cost.json"),
        JSON.stringify({ costUsd: cost }),
      );
    }
    mkdirSync(join(round, "c.grafical-haiku-r1"));
    expect(collectReflections(round)).toBe(
      [
        "# Reflections: 2 chains, $0.020",
        "## a.grafical-haiku-r1\n\n### How I drew it\n\nOne group a system.",
        "## b.grafical-haiku-r1\n\n### How I drew it\n\nRows by request.",
      ].join("\n\n"),
    );
  });
});

describe("defect split from grafical check --all", () => {
  it("counts engine and agent defects", () => {
    // An answer with no problems leaves the section out (specs/decisions, "An answer says what happened, and a write
    // reports only what it changed").
    expect(parseCheckAll('{"outcome":"OK","counts":{"nodes":1}}')).toEqual({
      engineDefects: 0,
      agentDefects: 0,
    });
    // A warning is no defect (specs/decisions, "Refusals say what happened and which commands can change it").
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
    const step = (name: string, cost: number, png = true): Loaded => ({
      chain: "grafical-haiku-r1",
      record: { ...rec(cost, 1, 0.5, "grafical"), step: name, diagramPngUpdated: png },
    });
    const runs = [step("e1", 0.03, false), step("e2-add-node", 0.005)];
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
