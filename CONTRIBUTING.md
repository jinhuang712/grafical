# Contributing

How a change is made in this repository, by a person or by an agent.

## Before you start

The owner decides what `grafical` is, so a change to what it can do starts with the owner. [DESIGNS.md](DESIGNS.md) holds the commitments every change must meet, and a change meets this bar too:

- The repository builds and its tests pass after every commit.
- One intent per commit.
  - If the subject needs "and", split it.
- No abstraction without a second caller.
- No option without a second value.
- Do not refactor unrelated code in passing.
  - Note it and change it in its own step.
- Code in `src/` meets a bar of two levels, which the owner set on 2026-11-13, with lines as Biome counts them:

  | Smell | Warning | Alarm |
  |---|---|---|
  | a function | over 50 lines | over 100 lines |
  | a file | over 300 lines | over 500 lines |
  | a number | a named number with no reason given | a bare number, as Biome's `noMagicNumbers` finds it |

  - An alarm fails `pnpm test`, through `test/code/alarms.test.ts` and `biome.alarm.json`.
    - `test/code/alarms.txt` holds the alarms of 2026-11-13, and each may only go down.
    - Save the shorter list with `UPDATE_ALARMS=1 pnpm test test/code/alarms.test.ts` in the commit that clears an alarm.
  - A warning prints on `pnpm lint` through `biome.warn.json`, and it fails nothing.
    - Each checkpoint's clean-up lowers the count of warnings, and no change raises it.
  - CP3.3: Clean up clears every smell the `broom` plugin finds as well, as decision 145 records, and its limits are stricter.
  - A named number says what it holds and why it has its value, which a reader checks since no tool can.
- A runtime dependency is under one of these licenses: MIT · ISC · BSD · MPL-2.0.
  - `test/docs/licenses.test.ts` checks every installed one.
  - The fonts are under the SIL Open Font License.
  - The Twemoji graphics are CC-BY 4.0, which asks for attribution.
  - LGPL, GPL and EPL libraries are out.
  - So `libavoid-js` and `elkjs` are out.

## Set up

- Node 24 or later with pnpm.
  - The toolchain is in `package.json`.
- macOS is the main development machine.
  - CI runs on macOS and Linux because output must match on both.

| Command | Does |
|---|---|
| `pnpm install` | installs the dependencies |
| `pnpm typecheck` | type-checks with `tsc --noEmit` |
| `pnpm lint` | lints, checks the format and prints the warnings of the bar with Biome |
| `pnpm test` | runs every test but the sweeps over random diagrams |
| `pnpm fuzz` | runs the sweeps over random diagrams, the files named `*.sweep.test.ts` |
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
- `diff <ref>` lays out every fixture and the fuzz seeds with the engine at `<ref>` and with the working tree.
  - It prints key=value records of what changed: bends · crossings · sizes · defects.
  - The fuzz generator shortens or drops a label with no place, so the fuzz seeds show `label-blocked` near 0 whatever an engine does.
    - Its `fitted` record counts those labels for each engine by sort, which is the number to quote for labels.
  - `--seeds <n>` sets the number of fuzz seeds.
  - Without it, it lays out 2000 when the code that draws changed since `<ref>`, and a sample of 200 when it did not, and its first record says which as `seeds_why`.
    - The code that draws is `src/layout` · `src/render` · `src/shapes` · `src/text` · `src/theme` · the fuzz generator `test/fuzz/gen.ts`.
    - The tool picks, since a brief that left the count out ran 2000 seeds after each of six batches of a refactor that drew nothing, on 2026-12-04.
  - `--render <dir>` writes the PNGs before and after.
  - Quote its numbers in an engine commit message.

A command added to `package.json` gets a row here in the same change.

## Make a change

1. Change code, a fixture or a benchmark brief.
2. Render the affected fixture and look at the PNG.
   - A passing test does not show what the picture looks like.
3. Run the checks: `pnpm typecheck` · `pnpm lint` · `pnpm test` · `pnpm fuzz`.
4. Read your own diff before reporting.

### The documents

These rules hold for every document, and `pnpm test test/docs` runs the tests named under them:

- An item another document points to carries an ID that follows the structure.
  - A new item gets a new number.
  - When the structure changes, its items are renumbered.
  - A renumbered ID changes in every link and mention in the same change.
  - `test/docs/links.test.ts` checks that every link names a file and a heading that exist.
  - An ID is always written with its name.
  - `test/docs/ids.test.ts` checks every mention of these: a checkpoint · a feature · a goal · an issue.
- A feature has one name and one line of words in `FEATURES.md`, in its own file and in the roadmap.
  - `test/docs/features.test.ts` checks them, and that a feature not yet built has a checkpoint.
- An issue has one name in its heading, in the tree of `plan/ISSUES.md` and in the roadmap.
  - `test/docs/issues.test.ts` checks them, and that every issue has a checkpoint.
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

### What is tracked

Source, documents, fixtures and the records that tests compare against are tracked. Dependencies, build output, render output and benchmark runs are not, and the patterns live in `.gitignore`. Generated output is never committed, except those records: the pinned hashes and `test/fixtures/counts.txt`.

## Checks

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
- `pnpm test` holds tests of one behaviour each on small named cases, as the owner set on 2026-11-27.
  - It holds no sweep over random diagrams and asserts no speed.
  - A test's time limit only catches a hang, so a test that is slow on a busy machine still passes.
  - `pnpm bench speed` measures the speed.
- A sweep lays out random diagrams from fixed seeds in a file named `*.sweep.test.ts`, beside the tests of what it checks.
  - `pnpm fuzz` runs every sweep, and the generator of random diagrams lies in `test/fuzz/`.
  - A sweep's time limit grows with the diagrams it lays out and only catches a hang.
  - A seed a sweep fails on becomes a fixture or a named case before it is fixed.
- The fuzz test in `test/fuzz/fuzz.sweep.test.ts` asserts that no random diagram has a defect the engine owns.
  - CI runs 100 seeds and every seed past them that once failed.
  - Run more with `FUZZ_SEEDS=5000 pnpm fuzz`.
- The refusal test in `test/check/refusals.sweep.test.ts` refuses random changes to the fixtures and to fuzz diagrams.
  - It asserts that every refusal has its code's description.
  - It asserts that `next` names only commands that exist in the help's order.
  - CI runs 12 seeds.
  - Run more with `REFUSAL_SEEDS=150 pnpm exec vitest run test/check/refusals.sweep.test.ts`.
- A new refusal code needs its sentence in `src/cli/codes.ts` and its commands in `src/cli/problems.ts`.
  - `test/cli/problems.test.ts` holds that list.
- The layers of `src` are held by `test/code/layers.test.ts`, as specs/decisions, "The parts of src are layers, and a part reads only the parts under it" says.
  - An import against the order is a record in `test/code/layers.txt`, and the list may only shrink.
  - Save the shorter list with `UPDATE_LAYERS=1 pnpm test test/code/layers.test.ts` in the commit that clears a record.
- The levels of `src/objects` are held by `test/code/sorts.test.ts`, as specs/decisions, "A sort's file reads no other sort, and what links two sorts lies with the whole diagram" says.
  - An import against the levels is a record in `test/code/sorts.txt`, and the list may only shrink.
  - Save the shorter list with `UPDATE_SORTS=1 pnpm test test/code/sorts.test.ts` in the commit that clears a record.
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
