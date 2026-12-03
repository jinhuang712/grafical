# 154. A command runs on one context, and a typed path meets its folder only at the disk

Decided: 2026-12-03

## The problem

The tests of the command line started it as a child process for every command, and on 2026-12-03 its 117 tests took 41.3 of the 43.3 s that `pnpm test` took on the clock. One start took about 195 ms for `--help` and 245 ms for `check`, against 35 ms for an empty Node process, and Node's compile cache brought them only to about 117 and 180 ms. So the cost was the start itself, and the tests could save it only by running many commands in one process. The command line read its words, its folder and its environment from the process and wrote to its streams, so two commands could not share one process without changing it for each other.

## The choice

- A command is a function of one context that gives back its exit code.
  - The context holds the words as typed, the working folder, the environment and a writer for each of the two streams.
  - Every part of the command line takes what it needs from the context, and none reads the process.
  - The shell entry builds the context from the process and sets the exit code, and a test builds one of its own.
- A path stays as it was typed everywhere, and every answer names it as it does today.
  - The folder is applied in one place: a value of the disk that reads a typed path against the context's folder at the moment it reads or writes.
  - The pipeline, the marks, the stylesheets, `render` and `view` touch a typed path only through it, and git runs in the context's folder with its environment.
- The tests run the command line in their own process and change nothing of it.
  - A few tests start the real program as a child process, so that the shell entry and its exit codes stay proven.

## Not chosen

- Each path resolved against the folder once, where the command line reads it.
  - Every answer that names a path would print it absolute, such as `file-unreadable` · `not-in-git` · the files `render` wrote, where it prints the path as typed today.
- A path carried in both forms through the pipeline: the absolute one to touch the disk and the typed one for answers.
  - Every part that reads a file would take two values for one thing.
- Absolute paths printed back in their typed form when an answer is written.
  - It mends one form into the other after the fact, which is a fallback.
- A faster start for each child process, by Node's compile cache or by one bundled file.
  - It saves 27% to 40% of a start and keeps one process for each command.
- Tests that change the process's folder or its streams before each command.
  - Tests that run side by side would change them for each other.

## Consequences

`pnpm test` took 8.8 s on the clock where it took 43.3 s, and `test/cli/` 6.7 s where it took 41.3 s. Every answer, file and picture stayed the same bytes, which a script of 26 commands checked on the old and the new command line. About 300 calls in the tests now wait on a command that runs in the same process. The tables a stylesheet and the pictures of marks fill are still shared by every command of one process, and no test has failed on them.
