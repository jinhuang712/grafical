// show <id> names each fact as a command does (specs/decisions, "One name for each thing, and a name says what it
// is"): a type and not a kind, a number and not a step, border-width and not borderWidth.

import { beforeAll, describe, expect, it } from "vitest";
import { runOnFile, tempDir } from "./sandbox.ts";

const dir = tempDir("show");
beforeAll(async () => {
  for (const args of [
    ["diagram", "--set", "--title", "T"],
    ["layer", "--set", "a,b"],
    ["node", "--set", "x", "--label", "X", "--layer", "a", "--border-width", "2"],
    ["node", "--set", "y", "--label", "Y", "--layer", "b"],
    ["edge", "--set", "x-y", "--from", "x", "--to", "y", "--number", "1"],
  ]) {
    expect((await run(...args)).code).toBe(0);
  }
});
const run = (...args: string[]) => runOnFile(dir, "a.grafical", args);

describe("show of one object", () => {
  it("names a node's facts as its flags", async () => {
    const out = (await run("show", "x")).out;
    expect(out).toContain('type: "service"');
    expect(out).toContain("border-width: 2");
    expect(out).not.toMatch(/kind:|borderWidth:/);
  });

  it("names the styles of every node, edge, group and lane in the whole diagram", async () => {
    for (const args of [
      ["style", "--set", "warm", "--fill", "#fff1e6"],
      ["group", "--set", "g", "--label", "G", "--style", "warm"],
      ["node", "--set", "y", "--group", "g", "--style", "warm"],
      ["edge", "--set", "x-y", "--style", "warm"],
    ]) {
      expect((await run(...args)).code).toBe(0);
    }
    const out = (await run("show")).out;
    expect(out).toMatch(/y "Y" service group=g.*\[style warm\]/);
    expect(out).toMatch(/x-y \(x->y\).*\[style warm\]/);
    expect(out).toMatch(/group g "G".*\[style warm\]:/);
  });

  it("names an object of a type of the diagram's own by that type alone", async () => {
    expect((await run("type", "--set", "db", "--base", "store")).code).toBe(0);
    expect((await run("node", "--set", "y", "--type", "db")).code).toBe(0);
    const types = (await run("show", "y")).out.match(/ {2}type: .*/g);
    expect(types).toEqual(['  type: "db"']);
  });

  it("names a node and an edge of a type of the diagram's own by that type in the whole diagram", async () => {
    expect((await run("type", "--set", "ev", "--base", "async")).code).toBe(0);
    expect((await run("edge", "--set", "x-y", "--type", "ev")).code).toBe(0);
    const out = (await run("show")).out;
    expect(out).toMatch(/y "Y" db /);
    expect(out).toMatch(/x-y \(x->y\).*\[ev\]/);
    expect(out).not.toMatch(/y "Y" store|\[async\]/);
  });

  it("names an edge's number as --number does", async () => {
    const out = (await run("show", "x-y")).out;
    expect(out).toContain("number: 1");
    expect(out).not.toMatch(/step:|kind:/);
  });
});
