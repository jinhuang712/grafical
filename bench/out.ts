// The one place where `pnpm bench` writes to the terminal.

/** Prints one line, or several, to the standard output. */
export function out(text: string): void {
  process.stdout.write(`${text}\n`);
}

/** Prints one line, or several, to the standard error. */
export function err(text: string): void {
  process.stderr.write(`${text}\n`);
}
