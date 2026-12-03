// What one run of the command line is given: the words, where it runs, and where its answer goes. The shell entry
// builds it from the process; a test builds its own, so that many runs share one process.

/** One run of the command line. */
export interface Context {
  /** The command line as typed, after `grafical`. */
  words: readonly string[];
  /** The working folder, which every path the command line is given is read against. */
  cwd: string;
  /** The environment, which git runs with. */
  env: Readonly<Record<string, string | undefined>>;
  /** Writes to standard output. */
  out: (text: string) => void;
  /** Writes to standard error. */
  err: (text: string) => void;
}
