// A link from one document to another names a file and often a heading in it (CONTRIBUTING.md, "The documents"):
// This test fails on a link whose file is gone or whose target is no heading and no anchor of that file.

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..", "..");

/** A document's lines outside its code blocks, each with its number. */
function prose(path: string): [number, string][] {
  const out: [number, string][] = [];
  let fenced = false;
  readFileSync(path, "utf8")
    .split("\n")
    .forEach((line, i) => {
      if (line.startsWith("```")) fenced = !fenced;
      else if (!fenced) out.push([i + 1, line]);
    });
  return out;
}

/** The anchor a heading gets: lowercase, spaces as hyphens, and no punctuation but hyphens and underscores. */
const anchor = (heading: string) =>
  heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}_\- ]/gu, "")
    .replaceAll(" ", "-");

/** Every anchor of a document: those `pmo` writes, and those of its headings, where one that repeats takes `-1`, `-2` and so on. */
function anchors(path: string): Set<string> {
  const seen = new Map<string, number>();
  const out = new Set<string>();
  for (const [, line] of prose(path)) {
    const written = /^<a id="([^"]+)"><\/a>$/.exec(line)?.[1];
    if (written !== undefined) out.add(written);
    if (!line.startsWith("#")) continue;
    const a = anchor(line.replace(/^#+/, ""));
    const n = seen.get(a) ?? 0;
    seen.set(a, n + 1);
    out.add(n === 0 ? a : `${a}-${n}`);
  }
  return out;
}

/** The targets of the links in a line that stay in the repository, a link with a scheme such as https: leaving it. */
function localTargets(line: string): string[] {
  return [...line.matchAll(/(?<!!)\[[^\]]*\]\(([^)\s]+)\)/g)]
    .map((m) => m[1] ?? "")
    .filter((target) => !/^[a-z]+:/.test(target));
}

/** What is wrong with a link from the document `from` to `target`, or nothing. */
function problemOf(
  from: string,
  target: string,
  known: Map<string, Set<string>>,
): string | undefined {
  const [path = "", heading] = target.split("#");
  const to = path === "" ? from : resolve(dirname(from), path);
  if (!existsSync(to)) return "names no file";
  if (heading === undefined || !to.endsWith(".md")) return undefined;
  const has = known.get(to) ?? anchors(to);
  known.set(to, has);
  return has.has(heading) ? undefined : "names no heading";
}

/** How many links a document holds to places in the repository, and the problems of those that are broken. */
function checkDocument(file: string, known: Map<string, Set<string>>) {
  const from = join(ROOT, file);
  const broken: string[] = [];
  let links = 0;
  for (const [n, line] of prose(from)) {
    for (const target of localTargets(line)) {
      links++;
      const problem = problemOf(from, target, known);
      if (problem !== undefined) broken.push(`${file}:${n} ${problem}: ${target}`);
    }
  }
  return { links, broken };
}

describe("the links between the documents", () => {
  it("each name a file that exists and a heading it has", () => {
    const files = execFileSync("git", ["ls-files", "*.md"], { cwd: ROOT, encoding: "utf8" })
      .split("\n")
      .filter(Boolean);
    const known = new Map<string, Set<string>>();
    const broken: string[] = [];
    let links = 0;
    for (const file of files) {
      const found = checkDocument(file, known);
      links += found.links;
      broken.push(...found.broken);
    }
    expect(links).toBeGreaterThan(0);
    expect(broken).toEqual([]);
  });
});
