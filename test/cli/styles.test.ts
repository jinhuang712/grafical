// Styles an object marks (specs/decisions, "An object names the styles it uses", "Styles set spacing as CSS does,
// and a later style wins").

import { copyFileSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { runOnFile, tempDir } from "./sandbox.ts";

const dir = tempDir("styles");
const run = (...args: string[]) => runOnFile(dir, "a.grafical", args);

describe("like", () => {
  it("follows an edge by its own id, in a .grafical file", async () => {
    await run("diagram", "--set", "--title", "T");
    await run("layer", "--set", "l", "--label", "L");
    await run("node", "--set", "x", "--layer", "l", "--label", "X");
    await run("node", "--set", "y", "--layer", "l", "--last", "--label", "Y");
    await run("edge", "--set", "x-y", "--from", "x", "--to", "y");
    await run("edge", "--set", "y-x", "--from", "y", "--to", "x");
    expect((await run("edge", "--set", "y-x", "--like", "x-y")).code).toBe(0);
    expect(readFileSync(join(dir, "a.grafical"), "utf8")).toContain("like: @x-y");
    expect((await run("show", "y-x")).code).toBe(0);
    expect((await run("edge", "--set", "x-y", "--like", "y-x")).out).toContain("like-cycle");
    expect((await run("edge", "--set", "y-x", "--like", "-")).code).toBe(0);
    expect(readFileSync(join(dir, "a.grafical"), "utf8")).not.toContain("like: @x-y");
    rmSync(join(dir, "a.grafical"));
  });
});

describe("styles", () => {
  it("paint what marks them, and the one defined later wins", async () => {
    expect((await run("diagram", "--set", "--title", "T")).code).toBe(0);
    await run("layer", "--set", "l", "--label", "L");
    await run("node", "--set", "x", "--layer", "l", "--label", "X");
    await run("node", "--set", "y", "--layer", "l", "--last", "--label", "Y");
    await run("edge", "--set", "x-y", "--from", "x", "--to", "y");
    await run("group", "--set", "g", "--label", "G");
    await run("node", "--set", "x,y", "--group", "g");
    expect(
      (
        await run(
          "style",
          "--set",
          "red",
          "--fill",
          "#ffeeee",
          "--border",
          "#cc0000",
          "--color",
          "#cc0000",
        )
      ).code,
    ).toBe(0);
    expect((await run("style", "--set", "blue", "--fill", "#eeeeff")).code).toBe(0);
    // The order of marking decides nothing: blue is defined later, and its fill wins.
    expect((await run("node", "--set", "x", "--style", "blue,red")).code).toBe(0);
    expect((await run("edge", "--set", "x-y", "--style", "red")).code).toBe(0);
    expect((await run("group", "--set", "g", "--style", "blue")).code).toBe(0);
    expect((await run("node", "--set", "y", "--style", "nope")).out).toContain("unknown-style");
    expect((await run("render", "--svg", "a.svg")).code).toBe(0);
    const svg = readFileSync(join(dir, "a.svg"), "utf8");
    expect(svg).toContain('fill="#eeeeff" stroke="#cc0000"');
    expect(svg).toContain('stroke="#cc0000"');
    expect(svg.match(/fill="#eeeeff"/g)?.length).toBe(2);
    const file = readFileSync(join(dir, "a.grafical"), "utf8");
    expect(file).toContain("<style> red {");
    expect(file).toContain("style: @blue @red");
    // Moved before red, blue loses to it.
    expect((await run("style", "--move", "blue", "--before", "red")).code).toBe(0);
    expect((await run("render", "--svg", "a.svg")).code).toBe(0);
    expect(readFileSync(join(dir, "a.svg"), "utf8")).toContain('fill="#ffeeee" stroke="#cc0000"');
    // +a adds one, -a takes one away, and - clears them.
    expect((await run("node", "--set", "x", "--style", "-red")).code).toBe(0);
    expect(readFileSync(join(dir, "a.grafical"), "utf8")).toMatch(/style: @blue\n/);
    expect((await run("node", "--set", "x", "--style", "+red")).code).toBe(0);
    expect(readFileSync(join(dir, "a.grafical"), "utf8")).toContain("style: @blue @red");
    expect((await run("node", "--set", "x", "--style", "-")).code).toBe(0);
    expect((await run("style", "--remove", "red")).code).toBe(0);
    expect(readFileSync(join(dir, "a.grafical"), "utf8")).not.toContain("@red");
  });

  it("a type of one's own sets a shape and a look, and a style beats it", async () => {
    const go = (...args: string[]) => runOnFile(dir, "t.grafical", args);
    expect((await go("diagram", "--set", "--title", "T")).code).toBe(0);
    await go("layer", "--set", "l", "--label", "L");
    expect((await go("type", "--set", "db", "--base", "store", "--fill", "#eeeeff")).code).toBe(0);
    expect(
      (await go("type", "--set", "cache", "--base", "db", "--shape", "pill", "--border", "#009900"))
        .code,
    ).toBe(0);
    expect(
      (await go("node", "--set", "a", "--layer", "l", "--label", "A", "--type", "db")).code,
    ).toBe(0);
    expect(
      (await go("node", "--set", "b", "--layer", "l", "--last", "--label", "B", "--type", "cache"))
        .code,
    ).toBe(0);
    expect(
      (await go("node", "--set", "c", "--layer", "l", "--last", "--label", "C", "--type", "nope"))
        .out,
    ).toContain("unknown-type");
    expect((await go("render", "--svg", "t.svg")).code).toBe(0);
    const svg = readFileSync(join(dir, "t.svg"), "utf8");
    expect(svg).toContain("#eeeeff");
    expect(svg).toContain('stroke="#009900"');
    const file = readFileSync(join(dir, "t.grafical"), "utf8");
    expect(file).toContain("<type> db {");
    expect(file).toContain("type: @cache");
    expect((await go("show")).code).toBe(0);
    expect((await go("node", "--set", "b", "--type", "actor")).code).toBe(0);
    expect(readFileSync(join(dir, "t.grafical"), "utf8")).toContain("type: @actor");
    expect((await go("node", "--set", "b", "--type", "cache")).code).toBe(0);
    // A type set again keeps what it does not name, and - takes an attribute away.
    expect((await go("type", "--set", "db", "--fill", "#112233")).code).toBe(0);
    expect(readFileSync(join(dir, "t.grafical"), "utf8")).toMatch(
      /base: @store\n {2}fill: #112233/,
    );
    expect((await go("type", "--set", "db", "--fill", "-")).code).toBe(0);
    expect(readFileSync(join(dir, "t.grafical"), "utf8")).not.toContain("#112233");
    expect((await go("type", "--remove", "cache")).code).toBe(0);
    expect(readFileSync(join(dir, "t.grafical"), "utf8")).not.toContain("@cache");
  });

  it("edges may be round, and square again", async () => {
    copyFileSync(
      resolve(import.meta.dirname, "../fixtures/dispatch.grafical"),
      join(dir, "dispatch.grafical"),
    );
    const go = (...args: string[]) => runOnFile(dir, "dispatch.grafical", args);
    const svg = async () => {
      await go("render", "--svg", "l.svg");
      return readFileSync(join(dir, "l.svg"), "utf8");
    };
    const square = await svg();
    expect((await go("diagram", "--set", "--lines", "round")).code).toBe(0);
    expect(await svg()).not.toBe(square);
    expect((await go("diagram", "--set", "--lines", "-")).code).toBe(0);
    expect(await svg()).toBe(square);
  });
});
