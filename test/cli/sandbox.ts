// What the tests of the command line share: a folder to run it in, and the runs. A run calls the command line in this
// process with a context of its own; the entry file is started as a child process only where the shell entry itself is
// under test.

import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll } from "vitest";
import { run } from "../../src/cli/main.ts";
import { typed } from "./argv.ts";

/** The entry file of the command line, which the tests of the shell entry start as a child process. */
export const MAIN = resolve(import.meta.dirname, "../../src/cli/main.ts");

/**
 * The environment without git's own variables. Run from a git hook or `git rebase --exec`, they
 * would point git at the repository under test and not at the temporary folder's own repository.
 */
export const GIT_FREE_ENV = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_")),
);

/** What a run of the command line gave back: its exit code and what it printed to each stream. */
export interface Run {
  code: number;
  out: string;
  err: string;
}

/** A folder for the test file that calls this, removed when the file's tests end. */
export function tempDir(name: string): string {
  const dir = mkdtempSync(join(tmpdir(), `grafical-${name}-`));
  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });
  return dir;
}

/** Runs the command line in this process, in `cwd` with `args` as given. */
export async function runMain(
  cwd: string,
  args: readonly string[],
  env: NodeJS.ProcessEnv = process.env,
): Promise<Run> {
  let out = "";
  let err = "";
  const code = await run({
    words: [...args],
    cwd,
    env,
    out: (s) => {
      out += s;
    },
    err: (s) => {
      err += s;
    },
  });
  return { code, out, err };
}

/** Starts the command line as a child process, in `cwd` with `args` as given: the shell entry, as a caller meets it. */
export function runShell(cwd: string, args: readonly string[], env = process.env): Run {
  const r = spawnSync("node", [MAIN, ...args], { cwd, env, encoding: "utf8" });
  return { code: r.status ?? -1, out: r.stdout, err: r.stderr };
}

/** Runs the command line in `cwd` with `args` stated by their parts, as `typed` puts them in the form a caller types. */
export function runTyped(cwd: string, args: readonly string[], env = process.env): Promise<Run> {
  return runMain(cwd, typed(args), env);
}

/** Runs the command line on `file` in `cwd`: the exit code, and both streams in `out`. */
export async function runOnFile(
  cwd: string,
  file: string,
  args: readonly string[],
  env = process.env,
): Promise<{ code: number; out: string }> {
  const r = await runMain(cwd, ["-f", file, ...args], env);
  return { code: r.code, out: r.out + r.err };
}
