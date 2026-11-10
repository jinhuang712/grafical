// Every list of commands in the help starts its descriptions at one column, as commander lays them out, though the
// help rewrites each term into the form it is typed in.

import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.setConfig({ testTimeout: 60_000 });

const MAIN = resolve(import.meta.dirname, "../../src/cli/main.ts");
const page = (...args: string[]) =>
  spawnSync("node", [MAIN, ...args, "--help"], { encoding: "utf8" }).stdout;

describe("the help's lists of commands", () => {
  for (const args of [[], ["node"], ["edge"], ["group"]]) {
    it(`start every description at one column on ${["grafical", ...args].join(" ")} --help`, () => {
      const text = page(...args);
      const list = text.split("\nCommands:\n")[1]?.split("\n\n")[0] ?? "";
      const starts = list
        .split("\n")
        .filter((l) => l.trim() !== "")
        .map((l) => (/^ {2}\S/.test(l) ? l.search(/(?<=\S {2,})\S/) : l.search(/\S/)));
      expect(starts.length).toBeGreaterThan(1);
      expect(new Set(starts).size).toBe(1);
    });
  }
});
