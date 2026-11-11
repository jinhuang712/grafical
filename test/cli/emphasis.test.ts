// Emphasis on the command line (specs/decisions, "Built-in styles name colors by hue, and each stylesheet draws them its own way"): a node marks
// the style with --style, and --emphasis is no flag.

import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.setConfig({ testTimeout: 60_000 });

const MAIN = resolve(import.meta.dirname, "../../src/cli/main.ts");
let dir: string;
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "grafical-emphasis-"));
});
afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")));
const run = (...args: string[]) => {
  const r = spawnSync("node", [MAIN, "-f", "a.grafical", ...args], {
    cwd: dir,
    env,
    encoding: "utf8",
  });
  return { code: r.status, out: r.stdout + r.stderr };
};

describe("emphasis on the command line", () => {
  it("is a style three nodes may mark, and --emphasis is no flag", () => {
    expect(run("diagram", "--set", "--title", "T").code).toBe(0);
    run("layer", "--set", "l");
    run("node", "--set", "a", "--layer", "l", "--label", "A");
    run("node", "--set", "b", "--layer", "l", "--label", "B", "--after", "a");
    run("node", "--set", "c", "--layer", "l", "--label", "C", "--after", "b");
    const marked = run("node", "--set", "a,b,c", "--style", "+emphasis");
    expect(marked.code).toBe(0);
    expect(readFileSync(join(dir, "a.grafical"), "utf8").match(/style: @emphasis/g)).toHaveLength(
      3,
    );
    expect(run("node", "--set", "a", "--emphasis", "on").code).toBe(2);
  });
});
