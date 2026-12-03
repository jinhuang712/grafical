// The command line a caller types (specs/decisions, "Every noun is changed by `--set`, `--move` and `--remove`").

import { describe, expect, it } from "vitest";
import { inward, surfaceName } from "../../src/cli/surface.ts";
import { runMain, tempDir } from "./sandbox.ts";

const dir = tempDir("surface");
const run = (args: string[]) => runMain(dir, args);

describe("the words a caller types", () => {
  it("take the file from -f and the verb from the first flag after the noun", async () => {
    expect(inward(["-f", "a", "edge", "--set", "x", "--weight", "2"])).toEqual([
      "edge",
      "set",
      "a",
      "x",
      "--weight",
      "2",
    ]);
    expect(inward(["--file", "a", "node", "--remove", "x"])).toEqual(["node", "remove", "a", "x"]);
    expect(inward(["-f", "a", "show", "--drawn"])).toEqual(["show", "a", "--drawn"]);
  });

  it("refuse a call with no file and a noun with no verb", async () => {
    expect(inward(["node", "--set", "x"])).toEqual({ field: "--file" });
    expect(inward(["-f", "a", "node", "x"])).toEqual({ field: "verb", found: "x" });
  });

  it("name a verb as it is typed", async () => {
    expect(surfaceName("node move")).toBe("node --move");
    expect(surfaceName("edge set")).toBe("edge --set");
    expect(surfaceName("show")).toBe("show");
  });

  it("draw one command at a time", async () => {
    expect((await run(["-f", "a.grafical", "diagram", "--set", "--title", "T"])).code).toBe(0);
    expect((await run(["-f", "a.grafical", "layer", "--set", "l", "--label", "L"])).code).toBe(0);
    expect(
      (
        await run([
          "-f",
          "a.grafical",
          "node",
          "--set",
          "x",
          "--layer",
          "l",
          "--label",
          "X",
          "--type",
          "store",
        ])
      ).code,
    ).toBe(0);
    // A command that is no longer one is refused as one.
    expect((await run(["-f", "a.grafical", "apply", "-"])).code).toBe(2);
    expect((await run(["-f", "a.grafical", "new", "--title", "T"])).code).toBe(2);
    expect(
      (await run(["-f", "a.grafical", "node", "--add", "z", "--layer", "l", "--label", "Z"])).code,
    ).toBe(2);
    expect(
      (
        await run([
          "-f",
          "a.grafical",
          "node",
          "--set",
          "y",
          "--layer",
          "l",
          "--last",
          "--label",
          "Y",
          "--type",
          "store",
        ])
      ).code,
    ).toBe(0);
    expect((await run(["-f", "a.grafical", "show"])).out).toContain("y");
  });

  it("show gives one object and what refers to it", async () => {
    const f = ["-f", "b.grafical"];
    expect((await run([...f, "diagram", "--set", "--title", "T"])).code).toBe(0);
    await run([...f, "layer", "--set", "l", "--label", "L"]);
    await run([...f, "node", "--set", "x", "--layer", "l", "--label", "X"]);
    await run([...f, "node", "--set", "y", "--layer", "l", "--last", "--label", "Y"]);
    await run([...f, "edge", "--set", "x-y", "--from", "x", "--to", "y"]);
    const out = (await run([...f, "show", "x"])).out;
    expect(out).toMatch(/^OK\n<object>\n {2}node x\n/);
    expect(out).toContain('text: "X"');
    expect(out).toContain("  used by:\n    edge x-y\n");
    expect((await run([...f, "show", "nope"])).code).toBe(2);
  });
});
