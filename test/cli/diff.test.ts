import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { commandLines } from "../../src/cli/diff.ts";
import type { Diagram } from "../../src/objects/diagram.ts";
import { diffDiagrams } from "../../src/operations/diff/index.ts";
import { readDiagram } from "../../src/pipeline/apply.ts";
import { commandTree } from "./commands.ts";
import { GIT_FREE_ENV, MAIN, runMain, runTyped, tempDir } from "./sandbox.ts";

const dir = tempDir("diff");

// Run from a git hook or `git rebase --exec`, git's variables would point these commands at the
// repository under test: drop them so git finds the temporary folder's own repository.
const env = GIT_FREE_ENV;

const run = (...args: string[]) => runTyped(dir, args, env);
function git(...args: string[]) {
  const r = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], {
    cwd: dir,
    env,
    encoding: "utf8",
  });
  if (r.status !== 0) throw new Error(r.stderr);
}

describe('grafical diff (specs/decisions, "Git as the history")', () => {
  it("reports changes since a revision as command lines that replay them", async () => {
    git("init", "-q");
    const f = "d.grafical";
    await run("diagram", "set", f, "--title", "D");
    await run("layer", "set", f, "row", "--label", "Row");
    await run("node", "set", f, "a", "--layer", "row", "--label", "A");
    git("add", f);
    git("commit", "-q", "-m", "first");
    expect((await run("diff", f)).out).toBe("# no changes\n");

    await run("node", "set", f, "a", "--label", "Alpha beta");
    await run("node", "set", f, "b", "--layer", "row", "--label", "B's", "--last");
    await run("edge", "set", f, "a-b", "--from", "a", "--to", "b", "--label", "reads\\nwrites");
    const d = await run("diff", f);
    expect(d.code).toBe(0);
    expect(d.out).toBe(
      [
        "grafical -f d.grafical node --set b --type service --label 'B'\\''s' --layer row --after a",
        "grafical -f d.grafical node --set a --label 'Alpha beta'",
        "grafical -f d.grafical edge --set a-b --from a --to b --label 'reads\\nwrites' --type call",
        "",
      ].join("\n"),
    );
    const json = JSON.parse((await run("diff", f, "HEAD", "--json")).out);
    expect(json.outcome).toBe("OK");
    expect(json.commands).toEqual(d.out.trimEnd().split("\n"));

    // The lines, run in order by a shell on the revision's file, give the file on disk.
    const old = spawnSync("git", ["show", `HEAD:./${f}`], {
      cwd: dir,
      env,
      encoding: "utf8",
    }).stdout;
    writeFileSync(join(dir, "old.grafical"), old);
    const script = d.out.replaceAll("grafical -f d.grafical ", `node ${MAIN} -f old.grafical `);
    const sh = spawnSync("sh", ["-e", "-c", script], { cwd: dir, env, encoding: "utf8" });
    expect(sh.status, sh.stdout + sh.stderr).toBe(0);
    expect(readFileSync(join(dir, "old.grafical"), "utf8")).toBe(
      readFileSync(join(dir, f), "utf8"),
    );
  });

  it("builds a file the revision does not have from nothing", async () => {
    await run("diagram", "set", "n.grafical", "--title", "New");
    expect((await run("diff", "n.grafical")).out).toBe(
      "grafical -f n.grafical diagram --set --title New\n",
    );
  });

  it("refuses a revision that does not exist", async () => {
    const r = await run("diff", "d.grafical", "nosuchrev");
    expect(r.code).toBe(1);
    expect(r.out).toContain("bad-revision");
  });

  it("builds every saved fixture from nothing, one command line at a time, byte for byte", async () => {
    const fixtures = join(import.meta.dirname, "../fixtures");
    const into = mkdtempSync(join(tmpdir(), "grafical-replay-"));
    try {
      // The marks the fixtures name sit beside them.
      for (const f of readdirSync(fixtures))
        if (!f.endsWith(".ts") && !f.endsWith(".grafical"))
          copyFileSync(join(fixtures, f), join(into, f));
      for (const name of readdirSync(fixtures).filter((f) => f.endsWith(".grafical"))) {
        const text = readFileSync(join(fixtures, name), "utf8");
        const file = join(into, name);
        for (const line of commandLines(
          diffDiagrams(null, readDiagram(text) as Diagram),
          file,
          commandTree(),
        )) {
          const out = await runMain(into, shellWords(line).slice(1));
          expect(out.code, `${name}: ${line}\n${out.out}${out.err}`).toBe(0);
        }
        expect(readFileSync(file, "utf8"), name).toBe(text);
      }
    } finally {
      rmSync(into, { recursive: true, force: true });
    }
  });
});

/** A line's words as a POSIX shell reads them: single quotes, and words apart at spaces. */
function shellWords(line: string): string[] {
  const words: string[] = [];
  let word: string | undefined;
  for (let i = 0; i < line.length; i++) {
    const c = line[i] as string;
    if (c === " ") {
      if (word !== undefined) words.push(word);
      word = undefined;
    } else if (c === "'") {
      const end = line.indexOf("'", i + 1);
      word = (word ?? "") + line.slice(i + 1, end);
      i = end;
    } else if (c === "\\") {
      word = (word ?? "") + line[i + 1];
      i++;
    } else word = (word ?? "") + c;
  }
  if (word !== undefined) words.push(word);
  return words;
}
