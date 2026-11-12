// A link from one document to another names a file and often a heading in it (AGENTS.md, "Rules for the documents"):
// an ID that is renumbered or a heading that is renamed changes in every link. This test fails on a link whose file
// is gone or whose heading is no heading of that file.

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

/** Every anchor of a document; a heading that repeats takes `-1`, `-2` and so on. */
function anchors(path: string): Set<string> {
  const seen = new Map<string, number>();
  const out = new Set<string>();
  for (const [, line] of prose(path)) {
    if (!line.startsWith("#")) continue;
    const a = anchor(line.replace(/^#+/, ""));
    const n = seen.get(a) ?? 0;
    seen.set(a, n + 1);
    out.add(n === 0 ? a : `${a}-${n}`);
  }
  return out;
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
      const from = join(ROOT, file);
      for (const [n, line] of prose(from)) {
        for (const m of line.matchAll(/(?<!!)\[[^\]]*\]\(([^)\s]+)\)/g)) {
          const target = m[1] ?? "";
          // A link with a scheme, such as https:, leaves the repository.
          if (/^[a-z]+:/.test(target)) continue;
          links++;
          const [path = "", heading] = target.split("#");
          const to = path === "" ? from : resolve(dirname(from), path);
          if (!existsSync(to)) broken.push(`${file}:${n} names no file: ${target}`);
          else if (heading !== undefined && to.endsWith(".md")) {
            const has = known.get(to) ?? anchors(to);
            known.set(to, has);
            if (!has.has(heading)) broken.push(`${file}:${n} names no heading: ${target}`);
          }
        }
      }
    }
    expect(links).toBeGreaterThan(0);
    expect(broken).toEqual([]);
  });
});
