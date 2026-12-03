// The layers of src (specs/ARCHITECTURE.md): a file imports only from its own folder and from the layers
// under it, and the layout's folders keep an order of their own. An import that runs against an order is
// held as one record in test/code/layers.txt, "<importer> -> <imported>". The list can only shrink:
// a record that is not there fails, and so does a record there that no file makes any more. After a
// clean-up, the commit saves the shorter list with
//   UPDATE_LAYERS=1 pnpm test test/code/layers.test.ts
// which refuses to save while a record is new.

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "../..");
const SAVED = join(import.meta.dirname, "layers.txt");

/** The layers of src from the top down. Folders of one level read neither one another nor a level above. */
const SRC: readonly (readonly string[])[] = [
  ["cli"],
  ["pipeline"],
  ["render", "check"],
  ["layout", "operations"],
  ["theme"],
  ["objects"],
  ["shapes"],
  ["text"],
  ["core"],
];

/** The folders of src/layout from the top down, under its entry. */
const LAYOUT: readonly (readonly string[])[] = [
  ["stages"],
  ["labels"],
  ["route"],
  ["place"],
  ["grid"],
  ["base"],
];

/** The entry of the package and the entry of the layout read every layer under them, and nothing reads the first. */
const ENTRIES: readonly string[] = ["src/index.ts", "src/layout/index.ts", "src/layout/stats.ts"];

/** What the layout gives back, the picture with its positions, and what each thing drawn in it is: every folder of the layout reads them, and they read none of them. */
const PRODUCTS = ["src/layout/scene.ts", "src/layout/things.ts"];

const IMPORT = /(?:from|import)\s+"(\.{1,2}\/[^"\n]+)"/g;

/** The level of a folder in an order, or -1 when the order does not name it. */
function levelOf(order: readonly (readonly string[])[], folder: string): number {
  return order.findIndex((level) => level.includes(folder));
}

/** The folder of src a file lies in, by its first folder under src. */
function srcFolder(file: string): string {
  return file.split("/")[1] ?? "";
}

/** The folder of the layout a file lies in, by its first folder under src/layout. */
function layoutFolder(file: string): string {
  return file.split("/").slice(2, -1)[0] ?? "";
}

/** Whether an import from one folder to another runs against an order: to its own level or to one above. */
function against(order: readonly (readonly string[])[], from: string, to: string): boolean {
  if (from === to) return false;
  return levelOf(order, to) <= levelOf(order, from);
}

/** Whether one import breaks the layers of src or the order inside the layout. */
function breaks(importer: string, imported: string): boolean {
  if (imported === "src/index.ts") return true;
  if (ENTRIES.includes(importer)) return false;
  const [from, to] = [srcFolder(importer), srcFolder(imported)];
  if (from !== to) return against(SRC, from, to);
  if (from === "layout" && PRODUCTS.includes(imported)) return false;
  if (PRODUCTS.includes(importer)) return !PRODUCTS.includes(imported);
  if (from !== "layout" || ENTRIES.includes(imported)) return ENTRIES.includes(imported);
  return against(LAYOUT, layoutFolder(importer), layoutFolder(imported));
}

/** Every import of src that runs against an order, as "<importer> -> <imported>", sorted. */
function found(): string[] {
  const files = execFileSync("git", ["ls-files", "src"], { cwd: ROOT, encoding: "utf8" })
    .split("\n")
    .filter((f) => f.endsWith(".ts"));
  const out = new Set<string>();
  for (const importer of files) {
    const text = readFileSync(join(ROOT, importer), "utf8");
    for (const m of text.matchAll(IMPORT)) {
      const imported = normalize(join(dirname(importer), m[1] ?? ""));
      if (imported.startsWith("src/") && breaks(importer, imported))
        out.add(`${importer} -> ${imported}`);
    }
  }
  return [...out].sort();
}

describe("the layers of src", () => {
  it("names every folder of src and of the layout in an order", () => {
    const files = execFileSync("git", ["ls-files", "src"], { cwd: ROOT, encoding: "utf8" })
      .split("\n")
      .filter((f) => f.endsWith(".ts") && !ENTRIES.includes(f) && !PRODUCTS.includes(f));
    const unnamed = files.filter(
      (f) =>
        levelOf(SRC, srcFolder(f)) < 0 ||
        (srcFolder(f) === "layout" && levelOf(LAYOUT, layoutFolder(f)) < 0),
    );
    expect(unnamed).toEqual([]);
  });

  it("are read only from above, but for the imports saved in test/code/layers.txt", () => {
    const now = found();
    const saved = readFileSync(SAVED, "utf8").split("\n").filter(Boolean);
    const fresh = now.filter((r) => !saved.includes(r));
    if (process.env.UPDATE_LAYERS && fresh.length === 0) {
      writeFileSync(SAVED, `${now.join("\n")}\n`);
      return;
    }
    expect({ new: fresh, gone: saved.filter((r) => !now.includes(r)) }).toEqual({
      new: [],
      gone: [],
    });
  });
});
