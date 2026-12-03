// Every list of commands in the help starts its descriptions at one column, as commander lays them out, though the
// help names each term in the form it is typed in.

import { describe, expect, it } from "vitest";
import { runMain } from "./sandbox.ts";

const page = async (...args: string[]) =>
  (await runMain(import.meta.dirname, [...args, "--help"])).out;

describe("the help's lists of commands", () => {
  for (const args of [[], ["node"], ["edge"], ["group"]]) {
    it(`start every description at one column on ${["grafical", ...args].join(" ")} --help`, async () => {
      const text = await page(...args);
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
