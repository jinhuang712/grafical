// The levels of src/objects (specs/decisions, "A sort's file reads no other sort, and what links two sorts lies with
// the whole diagram"): the whole diagram reads the sorts, a sort's file reads no other sort and nothing of the whole
// diagram, and the words the sorts share read neither. An import that runs against the levels is held as one record
// in test/code/sorts.txt, "<importer> -> <imported>". The list can only shrink: a record that is not there fails, and
// so does a record there that no file makes any more. After a clean-up, the commit saves the shorter list with
//   UPDATE_SORTS=1 pnpm test test/code/sorts.test.ts
// which refuses to save while a record is new.

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "../..");
const SAVED = join(import.meta.dirname, "sorts.txt");
const OBJECTS = "src/objects/";

/** The sorts of object, each with one file that says what one object of the sort is. */
const SORTS: readonly string[] = [
  "column",
  "edge",
  "group",
  "label",
  "lane",
  "layer",
  "legend",
  "mark",
  "node",
  "note",
  "style",
  "text",
  "type",
  "wall",
];

/** The files of the whole diagram: which objects it holds, what links two sorts, and the reading and writing of a file. */
const WHOLE: readonly string[] = [
  "bars",
  "diagram",
  "index",
  "io",
  "issues",
  "labels",
  "marks",
  "meeting",
  "members",
  "order",
  "places",
  "runs",
];

/** The folders of src/objects: the words the sorts share, and the column grid, which asks the whole diagram. */
const FOLDERS = { file: "shared", cells: "whole" } as const;

type Level = "shared" | "sort" | "whole";

const IMPORT = /(?:from|import)\s+"(\.{1,2}\/[^"\n]+)"/g;

/** The level of a file of src/objects, or undefined for a file that no list names. */
function levelOf(file: string): Level | undefined {
  const [first, ...rest] = file.slice(OBJECTS.length).split("/");
  if (rest.length > 0) return FOLDERS[first as keyof typeof FOLDERS];
  const name = (first ?? "").replace(/\.ts$/, "");
  if (SORTS.includes(name)) return "sort";
  return WHOLE.includes(name) ? "whole" : undefined;
}

/** Whether one import inside src/objects runs against the levels: only the whole diagram reads a sort, and all read the shared words. */
function breaks(importer: string, imported: string): boolean {
  return levelOf(importer) !== "whole" && levelOf(imported) !== "shared";
}

/** The files of src/objects that git holds. */
function files(): string[] {
  return execFileSync("git", ["ls-files", OBJECTS], { cwd: ROOT, encoding: "utf8" })
    .split("\n")
    .filter((f) => f.endsWith(".ts"));
}

/** Every import inside src/objects that runs against the levels, as "<importer> -> <imported>", sorted. */
function found(): string[] {
  const out = new Set<string>();
  for (const importer of files()) {
    const text = readFileSync(join(ROOT, importer), "utf8");
    for (const m of text.matchAll(IMPORT)) {
      const imported = normalize(join(dirname(importer), m[1] ?? ""));
      if (imported.startsWith(OBJECTS) && breaks(importer, imported))
        out.add(`${importer} -> ${imported}`);
    }
  }
  return [...out].sort();
}

describe("the levels of src/objects", () => {
  it("name every file as a sort's, the whole diagram's or the shared words'", () => {
    expect(files().filter((f) => levelOf(f) === undefined)).toEqual([]);
  });

  it("are read only from above, but for the imports saved in test/code/sorts.txt", () => {
    const now = found();
    const saved = readFileSync(SAVED, "utf8").split("\n").filter(Boolean);
    const fresh = now.filter((r) => !saved.includes(r));
    if (process.env.UPDATE_SORTS && fresh.length === 0) {
      writeFileSync(SAVED, `${now.join("\n")}\n`);
      return;
    }
    expect({ new: fresh, gone: saved.filter((r) => !now.includes(r)) }).toEqual({
      new: [],
      gone: [],
    });
  });
});
