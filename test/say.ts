// The one place the tests and their scripts print from.

import { format } from "node:util";

// A reader that stops early, such as `head`, closes the pipe; like `console.log`, drop what it no longer reads.
process.stdout.on("error", () => undefined);

/** Prints one line to the standard output, formatted as `console.log` formats its arguments. */
export function say(...parts: unknown[]): void {
  process.stdout.write(`${format(...parts)}\n`);
}
