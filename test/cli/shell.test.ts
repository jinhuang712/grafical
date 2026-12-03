// The shell entry as a caller meets it: the program started as a child process, its exit code and its two streams.
// Every other test of the command line runs it in this process.

import { describe, expect, it } from "vitest";
import { runShell, tempDir } from "./sandbox.ts";

const dir = tempDir("shell");

describe("the shell entry", () => {
  it("exits 0 with the answer on standard output", () => {
    const r = runShell(dir, ["-f", "a.grafical", "diagram", "--set", "--title", "T"]);
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/^WRITTEN\n/);
    expect(r.err).toBe("");
  });

  it("exits 1 when a write is refused, with the refusal on standard output", () => {
    const r = runShell(dir, ["-f", "a.grafical", "node", "--set", "x"]);
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/^REFUSED\n/);
    expect(r.err).toBe("");
  });

  it("exits 2 on a usage error, with its text on standard error", () => {
    const r = runShell(dir, ["-f", "a.grafical", "nodee", "--set", "x"]);
    expect(r.code).toBe(2);
    expect(r.out).toBe("");
    expect(r.err).toContain("ERROR unknown-command");
  });
});
