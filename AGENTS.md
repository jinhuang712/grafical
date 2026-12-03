# AGENTS.md

What an agent must know before it acts in this repository. Every window loads this file.

**Read again after a compaction.** A window that is new or was compacted reads the `what-we-build` skill's SKILL.md and guides in full if the skill is installed, then every document of the read order, before anything else.

## Where to learn the project

Read these documents in full and in this order, then scan `plan/ISSUES.md` and `plan/TODO.md`:

1. [PROPOSAL.md](PROPOSAL.md)
2. [PHILOSOPHY.md](PHILOSOPHY.md)
3. [DESIGNS.md](DESIGNS.md)
4. [plan/GOALS.md](plan/GOALS.md)
5. [FEATURES.md](FEATURES.md)
6. [CLI.md](CLI.md)
7. [plan/ROADMAP.md](plan/ROADMAP.md)
8. [GLOSSARY.md](GLOSSARY.md)
9. [specs/ARCHITECTURE.md](specs/ARCHITECTURE.md)

| Where | What |
|---|---|
| The root | the reasons and the contract |
| `features/` | one file per feature group |
| `specs/` | how each part works |
| `specs/decisions/` | the forks taken |
| `plan/` | the goals · the roadmap · the issues · the open items |
| `plan/evidence/` | the files that issues and open items point to |
| `docs/images/` | the pictures of the README |
| `src/` | the engine with the `grafical` command at `src/cli/main.ts` |
| `bench/` | the benchmark harness |
| `test/` | the tests and the fixtures |

How to set up, run the checks and commit is in [CONTRIBUTING.md](CONTRIBUTING.md). Read it before the first change.

- [WHEN]  you are about to change a part: read its spec in `specs/` first.
- [WHEN]  a decision is cited or its area changes: read it in `specs/decisions/`.

## While you work

These are the `what-we-build` skill's rules for the work, copied so that they reach a window that never loaded the skill, with the owner in place of the user. The sections after them hold what this project adds.

- [YES]   follow these rules strictly unless the owner rejects one.
- [YES]   read every doc you work on in full.
- [YES]   scan these to see where things stand: `ROADMAP.md` · `ISSUES.md` · `TODO.md` · `GOALS.md`.
- [NO]    give a doc to a subagent to read or write.
- [NO]    a script or a search in place of reading a doc in full.
- [NO]    check the goals for a small change.
- [WHEN]  you are about to change something: read the doc that owns it first.
- [WHEN]  the work needs the code: a subagent may read it.
- [WHEN]  you make a choice the DECISIONS guide counts as one: write it down at once.
- [WHEN]  you change a fact or a rule: search the docs for what it now contradicts.
- [WHEN]  the owner says something a doc contradicts: say so before you act.
- [WHEN]  you find a contradiction: tell the owner and pick no side.
- [WHEN]  other developers build on the project: say it may need a wiki, and let the owner pick its form.
- [WHEN]  the work at hand is done and nothing is next: go through `TODO.md` with the owner.
- [WHEN]  you change something: check what you touched against the rules.
- [WHEN]  a change lands: before you report, fix what it left behind in the docs and `TODO.md`.
- [WHEN]  a checkpoint ends or a release is near: check the goals it names.
- [WHEN]  a checkpoint ends: run the skill's start pass if it is installed.
- [WHEN]  something in this tree happens: update the docs it names in the same change.
- [WHEN]  the owner stops you: stop at once, with all your agents.

Update only the docs an event affects.

```
What just happened?
├── A requirement was agreed
│   ├── FEATURES ········· what it does
│   ├── ROADMAP ·········· when it comes
│   └── GOALS ············ the effect it must have
├── Other work was agreed
│   ├── ISSUES ··········· what it is and why
│   └── ROADMAP ·········· when it comes
├── A change was done
│   ├── CHANGELOG ········ what shipped
│   ├── FEATURES ········· its status
│   ├── ROADMAP ·········· its progress
│   ├── ISSUES ··········· without the issue it did
│   ├── specs/ ··········· how the part works now
│   ├── ARCHITECTURE ····· how the parts fit now
│   ├── CLI ·············· how it is called now
│   └── README, INSTALL ·· how it is used now
├── A decision was made ····· decisions/
├── A question stayed open ·· TODO
├── A todo was done ········· delete it from TODO
├── A number moved ·········· GOALS
├── A commitment changed ···· DESIGNS
└── A new term appeared ····· GLOSSARY
```

## What must never happen

- [NO]    anything of a real company system in a file or a commit message: a name · a host · a topic · a database · its architecture.
  - This repository is public, and its history was rewritten twice to take such names out.
  - Benchmarks on real systems use private briefs kept outside the repository, and fixtures use fictional systems.
- [NO]    a company identity in a commit's metadata.
- [NO]    a force-push to `main`, or a rewrite of a commit that is on the remote.
- [NO]    a push before the change is verified and the owner has agreed on its scope.
- [NO]    reading, restoring or quoting the files of commits up to and including `f9af06e` (2026-09-11).
  - They hold a design that was abandoned.
  - An older clone may hold history from before the rewrites of 2026-09-26 and 2026-10-11: never push or merge it, and base new work on `origin/main`.
- [NO]    discarding uncommitted changes you did not make.

## What goes to the owner first

- [NO]    a change to the philosophy or to the MVP bar, which only the owner makes.
  - The MVP bar is the exit criteria of its checkpoint.
- [WHEN]  a change carries out what the owner decided or needs no choice: make it, land it and report it after.
  - This replaces the skill's rule to show every change before it is committed.
- [WHEN]  a change needs a new choice between ways that each hold up: bring the ways to the owner with a recommendation.
  - This holds when the choice touches scope · the file format · what a user sees · what `grafical` can do.
- [YES]   weigh every concept and design from first principles by whether it is good, and never by what moving to it costs.
  - A better design replaces a worse one however many conflicts and breaking changes it brings to the repository.
  - The report states what the move cost, and the cost decides nothing.
  - The owner set it on 2026-11-27.
- [WHEN]  a change conflicts with the philosophy: stop until the owner decides.
- [WHEN]  the documents and the code disagree: tell the owner and let the owner decide.
- [WHEN]  a feature is agreed: propose its class in FEATURES and let the owner confirm it.
- [WHEN]  a benchmark run would spend money on a model: get the owner's approval of its total first.

## What done means

- Type check, lint and tests pass.
- A passing test does not show what a picture looks like, so at least one affected fixture was rendered and looked at.
- A change to layout, routing or text measurement meets four more checks.
  - The stability and determinism tests pass.
  - Every fixture whose picture changed was rendered before and after with `pnpm bench diff --render`, and each pair was looked at.
  - The fixtures and fuzz seeds were laid out before and after with `pnpm bench diff`.
  - The commit states how many changed and the change in bends, crossings and defects by code.
- A fixture that stays the same shows that nothing broke and not that anything got better.
- Passing checks are the floor of done and not its bar: each question a change touches has one answer in one place, with no fallback and no exception kept to hold a number still.
  - The owner set it on 2026-11-27, after a branch kept two grids so that fewer pictures changed.
- A change an agent meets is tried with `pnpm bench report`, since a picture drawn by hand in the working session shows no cost and no discomfort.
  - Its report goes to the owner with its cost and its picture.
- When a picture looks bad, first draw the better picture with `grafical`'s own commands as an agent would: rows · order · groups · alignment · what to cut.
  - Only what the commands cannot reach is engine work.
  - On 2026-10-16 the owner's composition took a dispatch draft from 21 crossings to 1, where a day of router fixes had moved the agents' drafts by 3.
- Every document that mentions what changed was read in full, and what went stale or serves nothing was cut.
  - The change grows as large as that takes.
- A document changes in the same change as the fact it holds, with the changelog and the feature's status.
- Work that cannot be done now is an issue in a checkpoint, and a question that stays open is an open item.
  - An issue or an open item that is done is deleted in the same change.
- Problems are looked for and not only met: each one found on the way is recorded at once and put in its checkpoint in the order of the work.
  - The owner set it on 2026-11-27.
- What is out of date goes at once in documents and code alike, and no old form stays for compatibility before the first release.
- The report states what changed with the command output that proves it.
  - "The code looks right" is not proof.
- [WHEN]  a checkpoint's features are done: start its clean-up without being asked.
  - Its only aim is code that is easy to keep and to extend, and speed is work of its own.
  - Refactor what the work made tangled · delete what it made dead · settle what it left open.
  - A clean-up changes no picture unless it says so, and `pnpm bench diff` shows it.
  - A series of commits that only moves code runs the tests on each commit and `pnpm bench diff` once at its end.
    - It samples 200 seeds by itself when no code that draws changed, and a move inside the code that draws passes `--seeds 200`.

## How windows share the repository

- Branches, worktrees and how work lands follow the owner's global instructions.
- Stage only the files the task changed, and never use `git add -A` or `git add .`.
- Read `git status --short` and `git diff --staged` before every commit.
- Do not commit while a design is still under discussion.
- A change to the code that repeats a pattern already built and that a machine can check goes to a subagent on a cheaper model, in a worktree of its own.
  - It changes only the files it is given and no document or test.
  - It stops and reports what does not fit the pattern.
  - The main window reads its change, runs the checks and lands it.
  - A change that needs a choice stays in the main window.
