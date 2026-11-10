// A node's width and height on the command line (specs/decisions, "A node's width and height take a multiple of its
// size"): `node --set` and `style --set` take them, a region and an edge do not, and a dot refuses them.

import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.setConfig({ testTimeout: 60_000 });

const MAIN = resolve(import.meta.dirname, "../../src/cli/main.ts");
let dir: string;
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "grafical-multiples-"));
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
const file = () => readFileSync(join(dir, "a.grafical"), "utf8");

describe("a node's multiples on the command line", () => {
  it("are set on nodes and styles, said back as changed fields, and refused elsewhere", () => {
    expect(run("diagram", "--set", "--title", "T").code).toBe(0);
    run("layer", "--set", "l");
    run("node", "--set", "x", "--layer", "l", "--label", "X");
    run("node", "--set", "s", "--layer", "l", "--label", "S", "--type", "initial", "--after", "x");
    const set = run("node", "--set", "x", "--width", "1.5", "--height", "2");
    expect(set.code).toBe(0);
    expect(set.out).toContain("CHANGED node=x fields=height,width");
    expect(file()).toContain("  width: 1.5\n  height: 2\n");
    expect(run("node", "--set", "x", "--width", "1.5").out).toMatch(/^UNCHANGED/);
    expect(run("node", "--set", "x", "--height", "-").out).toContain(
      "CHANGED node=x fields=height",
    );

    const odd = run("node", "--set", "x", "--width", "3");
    expect(odd.code).toBe(1);
    expect(odd.out).toContain("allowed: 0.75, 1.25, 1.5, 2");

    const style = run("style", "--set", "big", "--size", "l", "--width", "2");
    expect(style.code).toBe(0);
    expect(file()).toContain("<style> big {\n  size: l\n  width: 2\n}");

    for (const args of [
      ["layer", "--set", "l", "--height", "2"],
      ["edge", "--set", "x-s", "--from", "x", "--to", "s", "--width", "2"],
      ["diagram", "--set", "--width", "2"],
    ]) {
      expect(run(...args).code, args.join(" ")).toBe(2);
    }

    const dot = run("node", "--set", "s", "--width", "2");
    expect(dot.code).toBe(1);
    expect(dot.out).toContain("ERROR fixed-size");
    expect(dot.out).toContain("next: node --set, type --set");
  });

  it("are on the help pages of node --set and style --set", () => {
    expect(run("node", "--set", "--help").out).toMatch(/--width <n>.*--height <n>/s);
    expect(run("style", "--set", "--help").out).toMatch(
      /--size <size>.*--width <n>.*--height <n>/s,
    );
  });
});
