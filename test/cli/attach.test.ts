// A node attached to a side of another, through the real command line (specs/decisions, "Where a thing sits is said
// by eight relations, each held exactly"): written, shown in every form, replayed by diff and told in the help.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { commandLines } from "../../src/cli/diff.ts";
import { build } from "../../src/cli/main.ts";
import { diffDiagrams } from "../../src/operations/diff/index.ts";
import { readDiagram } from "../../src/pipeline/apply.ts";
import { runOnFile, tempDir } from "./sandbox.ts";

const dir = tempDir("attach");

/** Runs the command line on `file` in the test's folder. */
const on = (file: string, ...args: string[]) => runOnFile(dir, file, args);

/** A file with a web node and an API in one layer, and a cache attached right of the API. */
function made(file: string): string {
  for (const args of [
    ["diagram", "--set", "--title", "T"],
    ["layer", "--set", "app"],
    ["node", "--set", "web", "--label", "Web", "--layer", "app"],
    ["node", "--set", "api", "--label", "API", "--layer", "app", "--last"],
    ["node", "--set", "cache", "--label", "Cache", "--attach", "api", "--side", "right"],
  ]) {
    const r = on(file, ...args);
    expect(r.code, r.out).toBe(0);
  }
  return readFileSync(join(dir, file), "utf8");
}

describe("an attached node on the command line", () => {
  it("is written, and shown as a line, as JSON and as drawn", () => {
    const text = made("shown.grafical");
    expect(text).toContain(
      '<node> cache {\n  type: @service\n  text: "Cache"\n  attach: @api\n  side: right\n}',
    );
    expect(on("shown.grafical", "show").out).toContain(
      'node cache "Cache" service attach=api side=right',
    );
    expect(on("shown.grafical", "show", "--json").out).toContain(
      '{"id":"cache","text":"Cache","type":"service","attach":"api","side":"right"}',
    );
    expect(on("shown.grafical", "show", "--drawn").out).toMatch(
      /node id=cache layer=- place=1 of=1 /,
    );
  });

  it("refuses a second node on a side that one already takes, naming that one and the side", () => {
    made("blocked.grafical");
    const r = on(
      "blocked.grafical",
      "node",
      "--set",
      "queue",
      "--label",
      "Queue",
      "--attach",
      "api",
      "--side",
      "right",
    );
    expect(r.code).toBe(1);
    expect(r.out).toContain("REFUSED");
    expect(r.out).toContain("ERROR attach-blocked");
    expect(r.out).toContain("node: cache");
    expect(r.out).toContain("side: right");
  });

  it("is replayed by the command lines diff gives", () => {
    const text = made("replayed.grafical");
    const d = readDiagram(text);
    if (Array.isArray(d)) throw new Error(JSON.stringify(d));
    const lines = commandLines(diffDiagrams(null, d), "again.grafical", build());
    expect(lines).toContain(
      "grafical -f again.grafical node --set cache --label Cache --type service --attach api --side right",
    );
    for (const line of lines) {
      const args = line.split(" ").slice(3);
      const r = on("again.grafical", ...args);
      expect(r.code, `${line}\n${r.out}`).toBe(0);
    }
    expect(readFileSync(join(dir, "again.grafical"), "utf8")).toBe(text);
  });

  it("is told in the help of node --set and node --move", () => {
    for (const verb of ["--set", "--move"]) {
      const help = on("help.grafical", "node", verb, "--help").out;
      expect(help).toContain("--attach <node>");
      expect(help).toContain("--side <side>");
    }
  });
});
