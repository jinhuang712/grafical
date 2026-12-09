import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { callLog, prepareChainDir } from "../../bench/chain-dir.ts";
import { classify, graficalStats, parseCalls, type ToolCall } from "../../bench/grafical-calls.ts";
import { computeMetrics } from "../../bench/metrics.ts";
import { PAGES } from "../../src/cli/help.ts";
import { assistant, toolError, toolUse } from "./transcript-events.ts";

/** A command of grafical as the log holds it, its words split at each space. */
const call = (line: string, said: string, code = 0): ToolCall => ({
  words: line.split(" "),
  code,
  said,
});
const refused = (line: string, problem: string) =>
  call(line, `REFUSED\n<problems>\n  ${problem}\n    detail: -\n</problems>\n`, 1);
const written = (line: string) => call(line, "WRITTEN\n<changes>\n  MADE node=a\n</changes>\n");

describe("the commands of a step", () => {
  const calls = [
    call("-f d.grafical check --help", PAGES.check?.after ?? ""), // a success, but not an edit
    refused("-f d.grafical node --set a --layer nope", "ERROR unknown-layer"),
    written("-f d.grafical node --set a --layer top"), // retry, ok
    refused("-f d.grafical node --set b --layer top", "DEFECT overflow"),
    call("-f d.grafical show", "OK\n<diagram>\n</diagram>\n"), // a read retries nothing
    written("-f d.grafical node --set b --size s"), // retry, ok
    refused("-f d.grafical node --set c", "ERROR missing-field"),
  ];

  it("counts each command by how it ended", () => {
    expect(graficalStats(calls, [])).toMatchObject({
      calls: 7,
      successes: 4,
      editSuccesses: 2,
      opErrors: 2,
      defects: 1,
      permissionDenials: 0,
      rejectedShare: 3 / 7,
    });
  });

  it("counts a retry when an edit succeeds right after a failed one on the same diagram", () => {
    expect(graficalStats(calls, [])).toMatchObject({ retries: 2, recovered: 2 });
    const apart = [
      refused("-f a.grafical node --set x", "ERROR unknown-layer"),
      written("-f b.grafical node --set x"),
    ];
    expect(graficalStats(apart, []).retries).toBe(0);
  });

  it("counts what the agent read before its first write", () => {
    const read = [
      call("--help", "Usage: grafical"),
      refused("nodee --help", "ERROR unknown-command"),
      call("node --set --help", "Usage: grafical -f <file> node --set"),
      call("guide flowchart", "Flowchart"),
      call("-f d.grafical show", "OK"),
      refused("-f d.grafical nodee --set a", "ERROR unknown-command"),
      call("-f d.grafical layer --set top --try", "TRIED"),
      written("-f d.grafical diagram --set --title T"),
      call("node --help", "Usage: grafical -f <file> node"),
    ];
    const before = { help: 3, guides: 1, unknownCommands: 2 };
    expect(graficalStats(read, []).beforeWrite).toEqual(before);
  });

  it("counts a refused write as the first write", () => {
    const read = [
      refused("-f d.grafical node --set a", "ERROR unknown-layer"),
      call("node --set --help", "Usage: grafical -f <file> node --set"),
    ];
    const before = { help: 0, guides: 0, unknownCommands: 0 };
    expect(graficalStats(read, []).beforeWrite).toEqual(before);
  });

  it("counts the Bash calls that Claude Code refused, which reach no log", () => {
    const events = [
      assistant("m", { in: 1, cw: 1, cr: 1, out: 1 }, [
        toolUse("1", "Bash", { command: "grafical --help" }),
      ]),
      toolError("1", "Permission to use Bash has been denied."),
    ];
    expect(graficalStats([], events).permissionDenials).toBe(1);
  });

  it("is null for the raw arm and set for the grafical arm", () => {
    expect(computeMetrics([], { arm: "raw", kind: "draft" }).grafical).toBeNull();
    expect(computeMetrics([], { arm: "grafical", kind: "draft", calls }).grafical?.calls).toBe(7);
  });
});

describe("how a command ended", () => {
  it.each([
    ["success", '{"outcome":"WRITTEN","problems":[{"kind":"WARNING","code":"bent-edge"}]}', 0],
    ["success", "WRITTEN\n<problems>\n  WARNING bent-edge\n</problems>", 0],
    ["success", "UNCHANGED", 0],
    ["success", "OK\n<counts>", 1], // cut off by `| head`
    ["opError", '{"outcome":"REFUSED","problems":[{"kind":"ERROR","code":"unknown-node"}]}', 1],
    ["opError", "REFUSED\n<problems>\n  ERROR unknown-node\n", 1],
    ["defect", '{"outcome":"REFUSED","problems":[{"kind":"DEFECT","code":"overflow"}]}', 1],
    ["defect", "REFUSED\n<problems>\n  DEFECT overflow\n", 1],
    ["opError", "", 1],
  ])("%s: %s", (outcome, said, code) => {
    expect(classify({ said, code })).toBe(outcome);
  });
});

describe("the tool of a chain", () => {
  it("answers as grafical does and logs every command, however the agent calls it", () => {
    const dir = join(mkdtempSync(join(tmpdir(), "bench-")), "chain");
    prepareChainDir(dir, "grafical");
    const script = [
      'G() { ./bin/grafical -f d.grafical "$@"; }',
      'G diagram --set --title "Two words" >/dev/null',
      "G node --set a >/dev/null 2>&1",
      "G layer --set top && ./bin/grafical --help | head -1",
    ].join("\n");
    const shell = spawnSync("sh", ["-c", script], { cwd: dir, encoding: "utf8" });
    expect(shell.stdout).toContain("WRITTEN\n<changes>\n  MADE layer=top\n");
    const calls = parseCalls(readFileSync(callLog(dir), "utf8"));
    expect(calls.map((c) => [c.words.slice(0, 3).join(" "), classify(c)])).toEqual([
      ["-f d.grafical diagram", "success"],
      ["-f d.grafical node", "opError"],
      ["-f d.grafical layer", "success"],
      ["--help", "success"],
    ]);
    expect(calls[0]?.words).toContain("Two words");
  });
});
