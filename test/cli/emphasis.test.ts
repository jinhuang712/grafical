// Emphasis on the command line (specs/decisions, "Built-in hues are color values, and each stylesheet draws them its own way"): a node marks
// the style with --style, and --emphasis is no flag.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GIT_FREE_ENV, runOnFile, tempDir } from "./sandbox.ts";

const dir = tempDir("emphasis");
const run = (...args: string[]) => runOnFile(dir, "a.grafical", args, GIT_FREE_ENV);

describe("emphasis on the command line", () => {
  it("is a style three nodes may mark, and --emphasis is no flag", async () => {
    expect((await run("diagram", "--set", "--title", "T")).code).toBe(0);
    await run("layer", "--set", "l");
    await run("node", "--set", "a", "--layer", "l", "--label", "A");
    await run("node", "--set", "b", "--layer", "l", "--label", "B", "--after", "a");
    await run("node", "--set", "c", "--layer", "l", "--label", "C", "--after", "b");
    const marked = await run("node", "--set", "a,b,c", "--style", "+emphasis");
    expect(marked.code).toBe(0);
    expect(readFileSync(join(dir, "a.grafical"), "utf8").match(/style: @emphasis/g)).toHaveLength(
      3,
    );
    expect((await run("node", "--set", "a", "--emphasis", "on")).code).toBe(2);
  });
});
