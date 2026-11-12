# 009. Git as the history

Decided: 2026-10-11

## The problem

A diagram's changes must be reviewable and undoable, without `grafical` keeping a history of its own.

## The choice

The file holds the current state only, and git keeps the history. `grafical diff` compares the file with a git revision and reports the difference as command lines, which a shell replays on the revision's file. Undo is git too: every change is a commit that can be reverted.

## Not chosen

- An operation log inside the file, which could replay any past version.
  - The file grows without limit and git merges get harder.
- A `grafical undo` command.
  - It would duplicate git with less safety.

## Consequences

A diagram kept outside git has no history and no undo. A group or an edge whose order changed comes back removed and added again, since an operation adds one only at the end. `diff` must give command lines that replay to the same file, and a test holds that on pairs of random diagrams.
