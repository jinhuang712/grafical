// What the tests of the command line share: the entry file to start, a folder to start it in, and the runs.

import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, vi } from "vitest";
import { typed } from "./argv.ts";

/** The entry file of the command line, which the tests start as a child process. */
export const MAIN = resolve(import.meta.dirname, "../../src/cli/main.ts");

/**
 * Each test starts the command line several times, and each start loads the fonts and the
 * harfbuzz WASM: about 0.1 s locally, slower on CI runners. 60 s is far above the slowest start.
 */
const SPAWN_TIMEOUT = 60_000;

/**
 * The environment without git's own variables. Run from a git hook or `git rebase --exec`, they
 * would point git at the repository under test and not at the temporary folder's own repository.
 */
export const GIT_FREE_ENV = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_")),
);

/** What a run of the command line gave back: its exit code and what it printed to each stream. */
export interface Run {
  code: number | null;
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

/**
 * A folder for the test file that calls this, to run the command line in.
 * The file gets the timeout that starting the command line asks for, for a test and for a hook.
 */
export function sandbox(name: string): string {
  vi.setConfig({ testTimeout: SPAWN_TIMEOUT, hookTimeout: SPAWN_TIMEOUT });
  return tempDir(name);
}

/** Runs the command line in `cwd` with `args` as given. */
export function runMain(cwd: string, args: readonly string[], env = process.env): Run {
  const r = spawnSync("node", [MAIN, ...args], { cwd, env, encoding: "utf8" });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

/** Runs the command line in `cwd` with `args` stated by their parts, as `typed` puts them in the form a caller types. */
export function runTyped(cwd: string, args: readonly string[], env = process.env): Run {
  return runMain(cwd, typed(args), env);
}

/** Runs the command line on `file` in `cwd`: the exit code, and both streams in `out`. */
export function runOnFile(
  cwd: string,
  file: string,
  args: readonly string[],
  env = process.env,
): { code: number | null; out: string } {
  const r = runMain(cwd, ["-f", file, ...args], env);
  return { code: r.code, out: r.out + r.err };
}
