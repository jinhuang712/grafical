// How the children of `pnpm bench diff` (bench/diff.ts) load a module of the engine under a root. A file keeps
// its job when it moves, so each module is asked for by every path it has had, the newest first.

import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

/** A loader for the engine under `root`: it imports the first of the paths given that the engine holds. */
export function loaderOf(root: string) {
  return (...paths: string[]) => {
    const held = paths.find((p) => existsSync(join(root, p)));
    if (held === undefined) throw new Error(`no ${paths.join(" or ")} under ${root}`);
    return import(pathToFileURL(join(root, held)).href);
  };
}
