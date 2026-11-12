# AGENTS.md

How agents develop in this repository. Every window loads this file. What `grafical` is and why it exists are in the documents of the read order.

## Read order

A window that is new or was compacted first reads the `what-we-build` skill's SKILL.md and guides in full if the skill is installed. It then reads these documents in full and in this order:

1. [PROPOSAL.md](PROPOSAL.md)
2. [PHILOSOPHY.md](PHILOSOPHY.md)
3. [DESIGNS.md](DESIGNS.md)
4. [plan/GOALS.md](plan/GOALS.md)
5. [FEATURES.md](FEATURES.md)
6. [CLI.md](CLI.md)
7. [plan/ROADMAP.md](plan/ROADMAP.md)
8. [GLOSSARY.md](GLOSSARY.md)
9. [specs/ARCHITECTURE.md](specs/ARCHITECTURE.md)

Then it scans `plan/TODO.md`.

## Layout

| Where | What |
|---|---|
| The root | the reasons and the contract |
| `features/` | one file per feature group |
| `specs/` | how each part works |
| `specs/decisions/` | the forks taken |
| `plan/` | the goals · the roadmap · the open items |
| `plan/evidence/` | the files that open items point to |
| `docs/images/` | the pictures of the README |
| `src/` | the engine with the `grafical` command at `src/cli/main.ts` |
| `bench/` | the benchmark harness |
| `test/` | the tests and the fixtures |

## While you work

- [YES]   follow these rules strictly unless the owner rejects one.
- [YES]   read every document you work on yourself and in full.
- [YES]   delete what is out of date at once in documents and code alike, since git keeps the history.
- [YES]   scan the open items, the roadmap and the goals to see where things stand.
- [NO]    give a document to a subagent to read or write.
- [NO]    check the goals for a small change.
- [NO]    keep an old form for compatibility before the first release, in code or in documents.
- [WHEN]  a change needs no choice of the owner: make it, land it and report it after.
  - A change to what `grafical` can do or one with a lasting effect still goes to the owner first.
  - This replaces the skill's rule to show every change before it is committed.
- [WHEN]  you are about to change something: read the document that owns it first.
- [WHEN]  you are about to change a part: read its spec in `specs/` first.
- [WHEN]  a decision is cited or its area changes: read it in `specs/decisions/`.
- [WHEN]  the work needs the code: a subagent may read the code.
- [WHEN]  a change to the code repeats a pattern already built and a machine can check it: give it to a subagent on a cheaper model, in a worktree of its own.
  - It changes only the files it is given and no document or test.
  - It stops and reports what does not fit the pattern.
  - The main window reads its change, runs the checks and lands it.
  - A change that needs a choice stays in the main window.
- [WHEN]  you change something: find every document that mentions it, read each in full and cut what went stale or serves nothing.
  - The change grows as large as that takes.
- [WHEN]  the owner says something a document contradicts: say so before you act.
- [WHEN]  you find a contradiction: tell the owner and pick no side.
- [WHEN]  you make a choice that closes a fork: write its decision at once.
- [WHEN]  a feature is agreed: propose its class in FEATURES and let the owner confirm it.
- [WHEN]  something cannot be done now: add it to the open items at once.
- [WHEN]  the documents and the code disagree: tell the owner and let the owner decide.
- [WHEN]  other developers build on the project: say it may need a wiki and let the owner pick its form.
- [WHEN]  a change is done: update the changelog and the feature's status in the same change.
- [WHEN]  a change lands: before you report, fix what it left behind in the documents and the open items.
- [WHEN]  an open item is done: delete it in the same change.
- [WHEN]  you change something: check only what you touched against the rules.
- [WHEN]  the work at hand is done and nothing is next: go through the open items with the owner.
- [WHEN]  a checkpoint ends or a release is near: check the goals.
- [WHEN]  a checkpoint ends: run the `what-we-build` skill's start pass if it is installed.
- [WHEN]  a checkpoint's features are done: start its clean-up without being asked.
  - Its only aim is code that is easy to keep and to extend, and speed is work of its own.
  - Refactor what the work made tangled · delete what it made dead · settle what it left open.
  - A clean-up changes no picture unless it says so, and `pnpm bench diff` shows it.
  - A series of commits that only moves code runs the tests on each commit and `pnpm bench diff` once at its end, with `--seeds 200`.
- [WHEN]  something in this tree happens: update the documents it names in the same change.
- [WHEN]  the owner stops you: stop at once.
- [WHEN]  the owner stops you: stop every agent you started and every agent those started.

Each event names the documents it touches. Update only the ones it affects.

```
What just happened?
├── A requirement was agreed
│   ├── FEATURES ········· what it does
│   ├── ROADMAP ·········· when it comes
│   └── GOALS ············ the effect it must have
├── A change was done
│   ├── CHANGELOG ········ what shipped
│   ├── FEATURES ········· its status
│   ├── ROADMAP ·········· its progress
│   ├── specs/ ··········· how the part works now
│   ├── ARCHITECTURE ····· how the parts fit now
│   ├── CLI ·············· how it is called now
│   └── README, INSTALL ·· how it is used now
├── A fork was closed ······· decisions/
├── Something stayed open ··· TODO
├── A todo was done ········· delete it from TODO
├── A number moved ·········· GOALS
├── A commitment changed ···· DESIGNS
└── A new term appeared ····· GLOSSARY
```

## Rules for the documents

- An item another document points to carries an ID that follows the structure.
  - A new item gets a new number.
  - When the structure changes, its items are renumbered.
  - A renumbered ID changes in every link and mention in the same change.
  - `test/docs/links.test.ts` checks that every link names a file and a heading that exist.
  - An ID is always written with its name.
  - `test/docs/ids.test.ts` checks every mention of a checkpoint, a feature and a goal.
- A feature has one name and one line of words in `FEATURES.md`, in its own file and in the roadmap.
  - `test/docs/features.test.ts` checks them, and that a feature not yet built has a checkpoint.
- Code and documents cite an item by its name, such as `GOALS.md, "Speed"`.
  - `test/docs/citations.test.ts` checks that the name exists.
  - A decision cites only other decisions.
- A status mark sits on a `Status:` line and never in a heading.
- The roadmap's summary states each checkpoint and task as its section does.
  - `test/docs/roadmap.test.ts` checks each status, each name and the order of the tasks.
- A document writes the tool's name as `grafical`, in a heading too, so that it stands apart from the words around it.
  - A path, a link's target and the `.grafical` file keep their own form.
  - `bench/` stays as it is: its prompts and briefs are what agents are given, and its results are records.
  - `test/docs/name.test.ts` checks every line of prose.
- Only the owner changes the philosophy.
- Only the owner changes the MVP bar, which is the exit criteria of its checkpoint.
- A change that conflicts with the philosophy stops until the owner decides.
- A choice that affects scope, the file format or what a user sees goes to the owner with its options.

## The history before the rewrite

Commits up to and including `f9af06e` (2026-09-11) hold an earlier design that was abandoned. Do not read, restore or quote those files as a source.

The published history was rewritten on 2026-09-26 to remove a company name. It was rewritten again on 2026-10-11 to remove internal service names. An older clone may still hold the unrewritten commits. Never push, merge or force-push that history, and base new work on `origin/main`.

## Nothing internal enters this repository

This repository is public. Names, hosts, topics, databases and architecture of real company systems never go into a file or a commit message.

- Benchmarks on real systems use private briefs kept outside the repository.
- Fixtures and examples use fictional systems.

## Environment

- Node 24 or later with pnpm.
  - The toolchain is in `package.json`.
- macOS is the main development machine.
  - CI runs on macOS and Linux because output must match on both.

## Commands

| Command | Does |
|---|---|
| `pnpm install` | installs the dependencies |
| `pnpm typecheck` | type-checks with `tsc --noEmit` |
| `pnpm lint` | lints and checks the format with Biome |
| `pnpm test` | runs every test but the fuzz test |
| `pnpm fuzz` | runs the fuzz test in `test/fuzz/` |
| `pnpm bench <name>` | runs one part of the benchmark harness |

CI runs `pnpm fuzz` after `pnpm test` so that the other tests report first.

The parts of `pnpm bench`:

- The parts that run agents cost money: `baseline` · `chain` · `report` · `smoke` · `stage1`.
  - `report`, `smoke` and `stage1` need `--approved`.
- `report` has one clean session draw one picture and write its report beside it.
- `gallery` builds the owner's blind rating page of a round.
- `geometry` checks every picture of a round for mechanical defects.
- `routes` lays out every routing case in `bench/routes/` and compares it with its saved baseline.
- `speed` times one operation and one command.
- `lines` measures a round's lines and how often the agent tried a command with `--try`.
- `reflections` prints the report each agent writes after its chain.
- `summary` turns a round's runs into its results file in `bench/results/`.
- `diff <ref>` lays out every fixture and fuzz seed with the engine at `<ref>` and with the working tree.
  - It prints key=value records of what changed: bends · crossings · sizes · defects.
  - The fuzz generator shortens or drops a label with no place, so the fuzz seeds show `label-blocked` near 0 whatever an engine does.
    - Its `fitted` record counts those labels for each engine by sort, which is the number to quote for labels.
  - `--seeds <n>` sets the number of fuzz seeds, 2000 by default.
  - `--render <dir>` writes the PNGs before and after.
  - Quote its numbers in an engine commit message.

A command added to `package.json` gets a row here in the same change.

## The development loop

1. Change code, a fixture or a benchmark brief.
2. Render the affected fixture and look at the PNG.
   - A passing test does not show what the picture looks like.
3. Run the checks: `pnpm typecheck` · `pnpm lint` · `pnpm test` · `pnpm fuzz`.
4. Read your own diff before reporting.

A change an agent meets is tried with `pnpm bench report`, since a picture drawn by hand in the working session shows no cost and no discomfort. Its report goes to the owner with its cost and its picture.

When a picture looks bad, first draw the better picture with `grafical`'s own commands as an agent would. Use rows, order, groups, alignment and what to cut. Only what the commands cannot reach is engine work. On 2026-10-16 the owner's composition took a dispatch draft from 21 crossings to 1, where a day of router fixes had moved the agents' drafts by 3.

## Definition of done

- Type check, lint and tests pass.
- At least one affected fixture was rendered and looked at.
- A change to layout, routing or text measurement meets four more checks.
  - The stability and determinism tests pass.
  - Every fixture whose picture changed was rendered before and after with `pnpm bench diff --render`, and each pair was looked at.
  - The fixtures and fuzz seeds were laid out before and after with `pnpm bench diff`.
  - The commit states how many changed and the change in bends, crossings and defects by code.
- A fixture that stays the same shows that nothing broke and not that anything got better.
- A document changes in the same change as the fact it holds.
- The report states what changed with the command output that proves it.
  - "The code looks right" is not proof.

## Tests

- The diagram file is compared byte for byte.
  - The same operations give the same file.
- SVG output is compared byte for byte, by a hash of its text that `test/render/` pins.
- PNG output is compared as decoded pixels and not as compressed bytes, by a pinned hash too.
  - The promise is the same pixels and not the same PNG bytes.
  - A hash that changes says only that a picture changed, and `pnpm bench diff --render` shows the pictures.
- Stability tests apply one operation and assert what stayed the same.
- Fixtures live in `test/fixtures/`.
  - Each fixture diagram is a `.grafical` file.
- The counts test in `test/layout/counts.test.ts` compares what every fixture's picture measures with `test/fixtures/counts.txt`.
  - It fails when any number moves and judges none.
  - Save new records with `UPDATE_COUNTS=1 pnpm test test/layout/counts.test.ts` in the commit that means the change.
- Public benchmark briefs live in `bench/briefs/`.
- The fuzz test lays out random diagrams from fixed seeds.
  - It asserts that none has a defect the engine owns.
  - CI runs 100 seeds and every seed past them that once failed.
  - Run more with `FUZZ_SEEDS=5000 pnpm fuzz`.
  - A failing seed becomes a fixture before it is fixed.
- The refusal test in `test/check/refusals.test.ts` refuses random changes to the fixtures and to fuzz diagrams.
  - It asserts that every refusal has its code's description.
  - It asserts that `next` names only commands that exist in the help's order.
  - CI runs 12 seeds.
  - Run more with `REFUSAL_SEEDS=150 pnpm test test/check/refusals.test.ts`.
- A new refusal code needs its sentence and its commands in `src/cli/problems.ts`.
  - `test/cli/problems.test.ts` holds that list.
- A change to layout or routing keeps three tests passing.
  - The fuzz test.
  - The stability tests.
  - The replay of a real agent run in `test/layout/haiku.test.ts`.
- `node test/debug/check-fixtures.ts <dir>` lays out and renders every fixture with the real engine.
  - It is for looking at the pictures.

## Benchmark rounds

1. Write the expectation first.
   - Before a round runs, its results file states what is expected and which decision the outcome drives.
2. Repeat.
   - Every cell runs at least three times, reported as the mean and the range.
3. Call differences honestly.
   - A difference counts only if the ranges do not overlap.
   - Otherwise it is "no clear difference": add runs or record it as such.
4. Measure before spending.
   - Each round first runs one cell and proposes a total from its real cost.
   - The owner approves the total before the rest runs.
   - Each run is capped at $1.
5. Keep failures.
   - A run that fails, errors or hits its cap is reported and never dropped or rerun silently.

## Change discipline

- The repository builds and its tests pass after every commit.
- One intent per commit.
  - If the subject needs "and", split it.
- No abstraction without a second caller.
- No option without a second value.
- Do not refactor unrelated code in passing.
  - Note it and change it in its own step.
- A function in `src/` holds at most 150 lines of code, which `pnpm lint` checks.
  - `biome.json` gives each file with a longer function that function's length as its limit.
  - A limit there only goes down.
- A runtime dependency is under one of these licenses: MIT · ISC · BSD · MPL-2.0.
  - `test/docs/licenses.test.ts` checks every installed one.
  - The fonts are under the SIL Open Font License.
  - The Twemoji graphics are CC-BY 4.0, which asks for attribution.
  - LGPL, GPL and EPL libraries are out.
  - So `libavoid-js` and `elkjs` are out.

## Git

Branches, worktrees and how work lands follow the owner's global instructions. This section holds only what is particular to this repository.

### Identity

This is a personal and public repository. A company identity never appears in commit metadata.

| Setting | Value |
|---|---|
| `user.name` | `jinhuang712` |
| `user.email` | `36698563+jinhuang712@users.noreply.github.com` |

Set both in the repository so that the global identity stays untouched:

```sh
git config --local user.name jinhuang712
git config --local user.email "36698563+jinhuang712@users.noreply.github.com"
```

- Run `git config user.email` before the first commit in a new clone.
- A commit with a company email address is a defect.
- Use plain `git` and no company git tooling.

### Remote

`origin` is `https://github.com/jinhuang712/grafical`, a public repository. There are no pull requests and no release branches yet.

- Never force-push `main`.
- Never rewrite a commit that is on the remote.
- Push only once a change is verified and the owner has agreed on its scope.

### Commit messages

```text
<type>(<scope>): <subject>
```

| Type | For |
|---|---|
| `feat` | a new capability |
| `fix` | correcting wrong behavior |
| `refactor` | the same behavior in a new shape |
| `perf` | the same behavior made faster |
| `test` | tests and fixtures only |
| `docs` | documents only |
| `build` | packaging · dependencies · toolchain |
| `ci` | CI configuration |
| `bench` | a benchmark run and its results |
| `chore` | anything else that deserves its own commit |

- The scope is optional.
- The scope is the folder or module touched in lowercase, such as `layout`.
- A breaking change adds `!` after the type or scope.
  - Its `BREAKING CHANGE:` footer says what callers must do differently.
- The subject is lowercase except for names and identifiers.
- The subject has no trailing period and at most 72 characters.
- The subject says the effect and not the process.
  - Write `keep layer order on node.remove` and not `fixed some layout stuff`.
- A change that carries out a decision names it in the body by its title, such as `specs/decisions, "Our own gap router"`.
- The body explains why, since the diff already shows what.
- No agent attribution: no `Co-Authored-By`, no `Generated with` and no session links.

### Staging

- Stage only the files the task changed.
  - Never use `git add -A` or `git add .` as a shortcut.
- Read `git status --short` and `git diff --staged` before every commit.
- Never discard uncommitted changes you did not make.
- Do not commit while a design is still under discussion.

### What is tracked

Source, documents, fixtures and the records that tests compare against are tracked. Dependencies, build output, render output and benchmark runs are not, and the patterns live in `.gitignore`. Generated output is never committed, except those records: the pinned hashes and `test/fixtures/counts.txt`.
