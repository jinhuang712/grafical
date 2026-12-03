// A style's attributes set on the object itself, on the command line (specs/decisions, "Every attribute of a style
// may be set on the object itself"): each noun's `--set` takes the ones it draws, `-` gives one back to its styles,
// and the page names them on one line.

import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GIT_FREE_ENV, MAIN, runMain, runOnFile, tempDir } from "./sandbox.ts";

const dir = tempDir("own");
// Git's own variables would point it at the repository under test.
const env = GIT_FREE_ENV;
const run = (...args: string[]) => runOnFile(dir, "a.grafical", args, env);
const git = (...args: string[]) => {
  const r = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], {
    cwd: dir,
    env,
    encoding: "utf8",
  });
  if (r.status !== 0) throw new Error(r.stderr);
};
const file = () => readFileSync(join(dir, "a.grafical"), "utf8");

describe("a style's attributes on the object itself", () => {
  it("are set, said back as changed fields, held once, and given back with -", async () => {
    expect((await run("diagram", "--set", "--title", "T")).code).toBe(0);
    await run("layer", "--set", "l");
    await run("node", "--set", "x", "--layer", "l", "--label", "X");
    const set = await run("node", "--set", "x", "--fill", "#ffeeee", "--margin-left", "16");
    expect(set.code).toBe(0);
    expect(set.out).toContain("CHANGED node=x fields=fill,margin-left");
    expect(file()).toContain("  fill: #ffeeee\n  margin-left: 16\n");
    expect((await run("node", "--set", "x", "--fill", "#ffeeee")).out).toMatch(/^UNCHANGED/);
    const back = await run("node", "--set", "x", "--fill", "-");
    expect(back.out).toContain("CHANGED node=x fields=fill");
    expect(file()).not.toContain("fill:");
    expect((await run("show")).out).toContain('x "X" service margin-left=16');
  });

  it("refuse what a noun does not draw as a usage error, and a value style --set refuses", async () => {
    const fill = await run("column", "--set", "c", "--fill", "#000000");
    expect(fill.code).toBe(2);
    expect(fill.out).toContain("unknown-option");
    expect((await run("label", "--set", "x", "--margin-left", "8")).code).toBe(2);
    const odd = await run("node", "--set", "x", "--margin-top", "6");
    expect(odd.code).toBe(1);
    expect(odd.out).toContain("field: margin-top");
    // A margin off the 4 px grid names the two values beside it (DESIGNS.md, "A refusal gives the facts, and the agent writes the fix").
    expect(odd.out).toContain("  ERROR bad-value\n");
    expect(odd.out).toContain("likely: 4, 8\n");
    expect(odd.out).toContain("allowed: multiples of 4\n");
    const gap = await run("diagram", "--set", "--column-gap", "47");
    expect(gap.out).toContain("likely: 48, 44\n");
  });

  it("are named on one line of each page that takes them", async () => {
    const page = (await runMain(dir, ["node", "--set", "--help"])).out;
    const options = page.split("\n\n").find((p) => p.startsWith("Options:")) ?? "";
    expect(options).not.toContain("--fill");
    expect(page).toContain("Style flags, as style --set takes them, over its styles: --fill");
    const label = (await runMain(dir, ["label", "--set", "--help"])).out;
    expect(label).toContain("Style flags of an edge's label");
  });

  it("come back from diff as command lines that replay them", async () => {
    git("init", "-q");
    git("add", "a.grafical");
    git("commit", "-q", "-m", "first");
    await run("node", "--set", "x", "--border", "#cc0000", "--border-width", "2");
    await run("node", "--set", "y", "--layer", "l", "--last", "--label", "Y", "--fill", "#eeeeff");
    await run(
      "edge",
      "--set",
      "x-y",
      "--from",
      "x",
      "--to",
      "y",
      "--label",
      "go",
      "--color",
      "#0969da",
    );
    await run("label", "--set", "x-y", "--fill", "#ffffff");
    await run("diagram", "--set", "--row-gap", "48");
    const d = (await runMain(dir, ["-f", "a.grafical", "diff"], env)).out;
    expect(d).toContain("label --set x-y --fill '#ffffff'");
    const old = spawnSync("git", ["show", "HEAD:./a.grafical"], {
      cwd: dir,
      env,
      encoding: "utf8",
    }).stdout;
    writeFileSync(join(dir, "old.grafical"), old);
    const script = d.replaceAll("grafical -f a.grafical ", `node ${MAIN} -f old.grafical `);
    const sh = spawnSync("sh", ["-e", "-c", script], { cwd: dir, env, encoding: "utf8" });
    expect(sh.status, sh.stdout + sh.stderr).toBe(0);
    expect(readFileSync(join(dir, "old.grafical"), "utf8")).toBe(file());
  });
});
