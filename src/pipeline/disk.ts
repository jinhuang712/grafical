// The one way grafical touches the disk with a path it was given. A path stays as it was typed everywhere, and answers
// name it so; the folder it is typed in is applied here alone, at the moment the disk is touched (specs/decisions, "A
// command runs on one context, and a typed path meets its folder only at the disk").

import {
  existsSync,
  type FSWatcher,
  readFileSync,
  renameSync,
  type WatchListener,
  watch,
  writeFileSync,
} from "node:fs";
import { resolve } from "node:path";

/** Reads and writes paths as typed in one folder. */
export interface Disk {
  /** Where a typed path is: absolute, against the folder. */
  where: (path: string) => string;
  exists: (path: string) => boolean;
  readText: (path: string) => string;
  readBytes: (path: string) => Buffer;
  /** Writes a file whole or not at all: to a file beside it first, then renamed over it. */
  write: (path: string, content: string | Uint8Array) => void;
  /** Watches a folder for changes to what it holds. */
  watch: (folder: string, listener: WatchListener<string>) => FSWatcher;
}

/** The disk as seen from `folder`, which every typed path is read against. */
export function diskAt(folder: string): Disk {
  const where = (path: string) => resolve(folder, path);
  return {
    where,
    exists: (path) => existsSync(where(path)),
    readText: (path) => readFileSync(where(path), "utf8"),
    readBytes: (path) => readFileSync(where(path)),
    write: (path, content) => {
      const at = where(path);
      const tmp = `${at}.tmp`;
      writeFileSync(tmp, content);
      renameSync(tmp, at);
    },
    watch: (path, listener) => watch(where(path), listener),
  };
}
