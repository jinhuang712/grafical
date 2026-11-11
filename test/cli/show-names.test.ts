// show <id> names each fact as a command does (specs/decisions, "One name for each thing, and a name says what it
// is"): a type and not a kind, a number and not a step, border-width and not borderWidth.

import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.setConfig({ testTimeout: 60_000 });

const MAIN = resolve(import.meta.dirname, "../../src/cli/main.ts");
let dir: string;
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "grafical-show-"));
  for (const args of [
    ["diagram", "--set", "--title", "T"],
    ["layer", "--set", "a,b"],
    ["node", "--set", "x", "--label", "X", "--layer", "a", "--border-width", "2"],
    ["node", "--set", "y", "--label", "Y", "--layer", "b"],
    ["edge", "--set", "x-y", "--from", "x", "--to", "y", "--number", "1"],
  ]) {
    expect(run(...args).code).toBe(0);
  }
});
afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});
const run = (...args: string[]) => {
  const r = spawnSync("node", [MAIN, "-f", "a.grafical", ...args], { cwd: dir, encoding: "utf8" });
  return { code: r.status, out: r.stdout + r.stderr };
};

describe("show of one object", () => {
  it("names a node's facts as its flags", () => {
    const out = run("show", "x").out;
    expect(out).toContain('type: "service"');
    expect(out).toContain("border-width: 2");
    expect(out).not.toMatch(/kind:|borderWidth:/);
  });

  it("names the styles of every node, edge, group and lane in the whole diagram", () => {
    for (const args of [
      ["style", "--set", "warm", "--fill", "#fff1e6"],
      ["group", "--set", "g", "--label", "G", "--style", "warm"],
      ["node", "--set", "y", "--group", "g", "--style", "warm"],
      ["edge", "--set", "x-y", "--style", "warm"],
    ]) {
      expect(run(...args).code).toBe(0);
    }
    const out = run("show").out;
    expect(out).toMatch(/y "Y" service group=g.*\[style warm\]/);
    expect(out).toMatch(/x-y \(x->y\).*\[style warm\]/);
    expect(out).toMatch(/group g "G".*\[style warm\]:/);
  });

  it("names an object of a type of the diagram's own by that type alone", () => {
    expect(run("type", "--set", "db", "--base", "store").code).toBe(0);
    expect(run("node", "--set", "y", "--type", "db").code).toBe(0);
    const types = run("show", "y").out.match(/ {2}type: .*/g);
    expect(types).toEqual(['  type: "db"']);
  });

  it("names an edge's number as --number does", () => {
    const out = run("show", "x-y").out;
    expect(out).toContain("number: 1");
    expect(out).not.toMatch(/step:|kind:/);
  });
});
