// What the tests of the documents share: which files are documents, and a document's lines in and outside its code
// blocks.

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const ROOT = join(import.meta.dirname, "..", "..");

/**
 * Every document that is tracked, by its path from the root. `bench/` is left out: its prompts and briefs are what
 * agents are given, and its results are records (AGENTS.md, "Rules for the documents").
 */
export function documents(): string[] {
  return execFileSync("git", ["ls-files", "*.md"], { cwd: ROOT, encoding: "utf8" })
    .split("\n")
    .filter((file) => file !== "" && !file.startsWith("bench/"));
}

/** A document's lines, each with its number and whether it lies in a code block. */
export function lines(file: string): { n: number; text: string; fenced: boolean }[] {
  let fenced = false;
  return readFileSync(join(ROOT, file), "utf8")
    .split("\n")
    .flatMap((text, i) => {
      if (/^\s*(```|~~~)/.test(text)) {
        fenced = !fenced;
        return [];
      }
      return [{ n: i + 1, text, fenced }];
    });
}

/** A document's lines outside its code blocks. */
export const prose = (file: string) => lines(file).filter((line) => !line.fenced);

/** A document's lines inside its code blocks, where its trees are drawn. */
export const fenced = (file: string) => lines(file).filter((line) => line.fenced);
