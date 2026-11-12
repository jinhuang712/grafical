# Goals

Each goal is a check with a number or a test, listed by its kind with the want of the proposal that it serves. The benchmark harness measures most of them in rounds of agent runs, and CI measures the rest on every push. `specs/benchmark.md` defines each metric and how a round runs. The targets are first estimates, and a recorded decision may change any of them.

The constraints must always hold. A goal is a check and decides nothing by itself: a checkpoint's exit criteria say which goals must pass.

The owner judges how good a picture is, and no count passes one. A goal on a picture's quality fixes what the owner is shown and asked: the pictures under blind letters, the question written down before the round and what a picture is held against on the same page. The owner's verdict passes or fails it, recorded with its reasons and its date.

A status is ✅ met, ❌ not met, or ⬜ not measured, always with the date of the measurement.

## Summary

```
Goals
├── Objectives
│   ├── ⬜ O1: Copy a picture, better — a strong model redraws a reference picture as well or better
│   ├── ⬜ O2: A picture reads at a glance — 16 points the owner reads from the picture
│   └── ⬜ O3: A basic diagram from a weak model — the owner would use it as it is
├── Measures
│   ├── ⬜ M1: Enough to say — what an agent wanted to state and no operation could
│   ├── M2: Cache hit rate — 90.2% of input read from the cache on 2026-10-18
│   ├── M3: Better every round — the owner's blind rating, 24 of 25 on 2026-10-12
│   ├── M4: Diff size — 17.3 changed lines and 231 characters a change step on 2026-11-06
│   ├── M5: Routing cases — 16 crossings and 125 bends over 29 cases on 2026-11-11
│   └── ⬜ M6: Command use — the commands agents call most, get refused on and never touch
├── Benchmarks
│   ├── ✅ B1: Iteration — a change request done right, fast and cheap
│   ├── ⬜ B2: Scale — a clear picture at 50 nodes
│   └── ❌ B3: Verifiability — an agent looks at its picture before it stops
├── Comparisons
│   ├── ⬜ C1: Headroom — a strong model against a weak one on a complex diagram
│   ├── C2: Time — 3.0 times Haiku with Mermaid on 2026-10-12
│   ├── C3: Token use — 2.7 times Haiku with Mermaid on 2026-10-12
│   ├── ⬜ C4: Context added — what a diagram adds to the conversation, against the other ways
│   ├── C5: Cost — 2.8 times Haiku with Mermaid on 2026-10-12
│   └── ✅ C6: Beats the strongest model alone — Haiku with grafical against Opus at xhigh effort
├── Thresholds
│   ├── ❌ T1: Operation errors — at most 5% of operations refused
│   ├── ❌ T2: Speed — 50 ms an operation, 400 ms a command
│   └── ⬜ T3: The red line — cost and time within a multiple of the other ways
└── Constraints
    ├── ✅ R1: Stability — no fact changes that no operation named
    ├── ✅ R2: Mechanical defects — no overflow, overlap, edge through a node or label collision
    ├── ✅ R3: Determinism — the same pixels on macOS and Linux
    └── ✅ R4: A sound file — strict, one spelling, and any text
```

## Goals

### Objectives

#### O1: Copy a picture, better

Given a picture someone else drew, an agent redraws it with `grafical`, shows the same content and looks better than the original. This is the test of the ceiling: a redrawing that falls short shows what the tool cannot say.

**Want:** Copy a picture and beat it.

**Checks:**

- [F2: Layout](../features/F2-layout.md)
- [F4: Look](../features/F4-look.md)
- [2. Places are facts, never coordinates](../DESIGNS.md#2-places-are-facts-never-coordinates)

**Acceptance:** on a fixed set of reference pictures the owner chose, the strongest model on sale redraws each one with the same content. The owner looks at each redrawing beside its original and answers a question written down before the round: is this redrawing as good as its original or better. The owner's verdict passes or fails it. For a picture that falls short, what no fact could say is named and goes to the open items. The time each takes is recorded with no limit. The pictures stay outside the repository and only the verdicts are committed, since their licenses are not known.

**Status:** ⬜ not run.

#### O2: A picture reads at a glance

A good picture shows its structure before a reader follows any edge, and everything it implies is true. The owner reads the sixteen points below from the picture, and counts only support what the eye finds: a `pyramid` render with no crossings failed on 2026-11-07.

| # | Group | Point | Owed by | Good | Bad |
|---|---|---|---|---|---|
| 1 | reads true | It says only the facts | both | a fork from one start | a bar that reads as `B→C` on `pair-both-ways` |
| 2 | reads true | Text stays with what it names | engine | a label against its edge | a label that could name two edges |
| 3 | reads fast | The structure shows at once | both | the hand drawing of `pyramid` | the `pyramid` render of 2026-11-07 |
| 4 | reads fast | It has one way to read | agent | the main flow down the page | edges with no direction |
| 5 | reads fast | What matters stands out | both | the main path seen first | every edge of one weight |
| 6 | placed well | Places say most of it | agent | `ladder` in one column | two edges swapping sides in a gap |
| 7 | placed well | Related things sit close | agent | a system's nodes together | long edges between close ideas |
| 8 | placed well | It keeps symmetry and alignment | both | `pyramid` even left and right | one side entered by a top and the other by a side |
| 9 | placed well | Space stays even | both | neither too wide nor crowded | 1208 px wide around empty cells |
| 10 | clean edges | The eye follows an edge end to end | engine | an edge traced in one look | edges knotted in one gap on `ladder` |
| 11 | clean edges | A simple shape with no jog | engine | a straight edge or one bend | a jog in a gap on `two-layers-skip` |
| 12 | clean edges | Few and clean crossings | both | a square crossing | edges crowding through one crossing |
| 13 | clean edges | No detour | engine | a length that suits the distance | 964 px round the picture's edge |
| 14 | clean edges | Clean ends | engine | an end run of 24 px and an arrowhead at the middle | an end run of 8 px |
| 15 | clean edges | Like edges look alike | both | one fork at each node | sides that differ with no meaning |
| 16 | cut | It holds what the reader needs | agent | details left out on purpose | every fact drawn |

The good and the bad picture of `pyramid` are [the hand drawing](evidence/pyramid-hand-drawing.png) and [the render](evidence/pyramid-render-2026-11-07.png).

**Want:** A picture that is complete and clear at once.

**Checks:**

- [F2: Layout](../features/F2-layout.md)
- [F4: Look](../features/F4-look.md)
- [5. The engine routes every edge, in plain forms](../DESIGNS.md#5-the-engine-routes-every-edge-in-plain-forms)
- [15. A picture is judged by how it reads](../DESIGNS.md#15-a-picture-is-judged-by-how-it-reads)

**Acceptance:** the owner looks at the first drafts of a round, where the agent placed the nodes, and finds each point met or names why it cannot be.

**Status:** ⬜ not run.

**Open:** [Whether symmetry and even space fit the stance on taste](TODO.md#p2discussion-whether-symmetry-and-even-space-fit-the-stance-on-taste)

#### O3: A basic diagram from a weak model

The weakest model on sale draws a basic diagram with `grafical` and nothing tuned, and the picture is right and good enough to use as it is. This is the test of the floor.

**Want:** Get a good picture from a small model.

**Checks:**

- [F2: Layout](../features/F2-layout.md)
- [F4: Look](../features/F4-look.md)
- [F7.1: Help](../features/F7-help.md#f71-help)
- [16. A simple diagram needs no setting](../DESIGNS.md#16-a-simple-diagram-needs-no-setting)

**Acceptance:** the weakest model on sale draws the first draft of each basic task 3 times with `grafical`: the public brief, the brief of 10 components and a loose prompt. It draws each by the other ways too, as Mermaid and as SVG written directly. The owner looks at the pictures of each task side by side under blind letters and answers two questions written down before the round: would I use these as they are, and are they better than the other ways. The owner's verdict passes or fails it, and its reasons are given in the sixteen points of [O2: A picture reads at a glance](#o2-a-picture-reads-at-a-glance).

**Status:** ⬜ not run. On 2026-10-12 the owner rated Haiku's drafts of the public brief 24 of 25 with `grafical` and marked its Mermaid drafts and its drafts drawn directly too bad to rate, before the command line was rebuilt on 2026-11-10.

### Measures

#### M1: Enough to say

How often an agent wanted to state something that no operation could express, and drew something else or gave up.

**Want:** Never place a node by hand.

**Checks:**

- [F3.1: Operations](../features/F3-editing.md#f31-operations)
- [2. Places are facts, never coordinates](../DESIGNS.md#2-places-are-facts-never-coordinates)

**How:** read from the refusals and the agents' own notes in a benchmark round.

**Formula:**

```
M1 = times an agent wanted to state something no operation could express
     per round, counted from refusals and from the agents' reflections
```

**Last value:** not measured.

#### M2: Cache hit rate

The share of input an agent reads from the cache. A higher share is no aim in itself, since [C5: Cost](#c5-cost) already holds what it saves.

**Want:** Fix one thing without losing the rest.

**Checks:**

- [F7.1: Help](../features/F7-help.md#f71-help)
- [12. The command line comes first, and it holds all an agent needs](../DESIGNS.md#12-the-command-line-comes-first-and-it-holds-all-an-agent-needs)

**How:** the benchmark harness, per run.

**Formula:**

```
M2 = cache reads / (uncached input + cache writes + cache reads)
```

**Last value:** 90.2% for Haiku with `grafical` on 2026-10-18 (round `p1g`), the mean of 3 first drafts of the public brief.

#### M3: Better every round

The pictures keep getting better, compared with the round before and not with another tool.

**Want:** A picture that is complete and clear at once.

**Checks:**

- [F4: Look](../features/F4-look.md)
- [F2.7: How edges are drawn](../features/F2-layout.md#f27-how-edges-are-drawn)

**How:** the owner rates each round's first drafts of the public brief blind, on the page `pnpm bench gallery` makes.

**Formula:**

```
M3 = mean owner rating of Haiku's first drafts of the public brief (of 25), per round
```

**Last value:** 24 of 25 on 2026-10-12.

#### M4: Diff size

How much a change touches in the `.grafical` file. It is measured in every round, and a smaller number is no aim in itself, since the file also serves strictness and plain objects.

**Want:** Keep the diagram beside the code.

**Checks:**

- [F6.1.1: The object model](../features/F6-output.md#f611-the-object-model)

**How:** the change steps of a round, written as `.grafical` files and compared with `git diff`.

**Formula:**

```
M4 = mean changed lines, and mean changed characters, per change step
```

**Last value:** 17.3 changed lines and 231 changed characters a change step in a file of 417 lines, over the 24 change steps of round `p1g` on 2026-11-06.

#### M5: Routing cases

What the router does on small cases that each test one standard of a good route. It finds causes and decides nothing, and four of the seven standards have no number, so the owner's eye reads those.

**Want:** A picture that is complete and clear at once.

**Checks:**

- [F2.7: How edges are drawn](../features/F2-layout.md#f27-how-edges-are-drawn)
- [5. The engine routes every edge, in plain forms](../DESIGNS.md#5-the-engine-routes-every-edge-in-plain-forms)

**How:** `pnpm bench routes`, over the cases in `bench/routes/`, with the pictures for the owner.

**Formula:**

```
M5 = total crossings and total bends over the cases
     with the cases better and worse than the saved baseline
```

**Last value:** 16 crossings and 125 bends over 29 cases on 2026-11-11 with 0 defects, as on 2026-11-07.

#### M6: Command use

Which commands and flags agents call most, which pairs of commands they run one after another, which are refused most and which nobody calls. It shows where the work matters and what nobody wants, and decides nothing by itself.

**Want:** the risk that the vocabulary grows until it is as hard as coordinates.

**Checks:**

- [F3.1: Operations](../features/F3-editing.md#f31-operations)
- [F7.1: Help](../features/F7-help.md#f71-help)
- [14. One shortest way for each situation](../DESIGNS.md#14-one-shortest-way-for-each-situation)

**How:** the transcripts of a round, where every `grafical` call counts, also those chained in one Bash command.

**Formula:**

```
M6 = for each command and flag: calls, and refused calls / calls
     for each pair of commands in a row: how often it occurs
     the commands and flags of the help that no call used
```

**Last value:** not measured.

### Benchmarks

#### B1: Iteration

A change request is done right, quickly and cheaply.

**Want:** Fix one thing without losing the rest.

**Checks:**

- [F3.1: Operations](../features/F3-editing.md#f31-operations)
- [4. A change keeps every fact it does not name](../DESIGNS.md#4-a-change-keeps-every-fact-it-does-not-name)

**Problem set:** the public brief: a draft and 8 change requests, 3 runs per arm.

**Formula:**

```
done right = change steps that made the change / change steps asked
time       = mean wall seconds per change step
tokens     = mean fresh tokens per change step  (uncached input + cache writes + output)
target     = done right >= 90%, time <= 30 s, tokens <= 15k
kill = slower or costlier per change than redrawing with no tool
```

**Last score:** ✅ met on the means on 2026-10-18 (round `p1g`): 23 of 24 change steps made the change (96%). Per step, time averaged 7 to 29 s and fresh tokens 1.4k to 12k; one run of grouping took 60 s and 24k, refused by `title-blocked`.

#### B2: Scale

A picture of 50 nodes has no defect and a clarity of at least 3 of 5.

**Want:** A picture that is complete and clear at once.

**Checks:**

- [F2.7: How edges are drawn](../features/F2-layout.md#f27-how-edges-are-drawn)
- [6. Every write is checked, and each defect has an owner](../DESIGNS.md#6-every-write-is-checked-and-each-defect-has-an-owner)

**Problem set:** fictional briefs of 10, 25 and 50 components, 3 runs each, rated blind by the owner.

**Formula:**

```
B2 = owner's clarity rating (1 to 5) of a picture of 50 nodes, with defects counted by the geometry check
target = no defect, clarity >= 3
kill = a defect at 25 nodes
```

**Last score:** ⬜ not shown at 50 nodes. On 2026-10-12 all 9 drafts had no defect, and the 50-component drafts scored a clarity of 5, 5 and 4. But Haiku merged that brief into 15 to 19 nodes, so no picture of 50 nodes was judged. On 2026-10-18 one draft drew 51 nodes, with 174 crossings and an engine-owned defect; its clarity was not rated.

#### B3: Verifiability

The agent knows it is done from `grafical`'s text output and its own check against the list in `grafical guide composition`, with at least 1 look at the picture per first draft and per change.

**Want:** Fix one thing without losing the rest.

**Checks:**

- [F5.2: Counts](../features/F5-checking.md#f52-counts)
- [F5.3: Warnings](../features/F5-checking.md#f53-warnings)
- [8. Answers are data a script can read](../DESIGNS.md#8-answers-are-data-a-script-can-read)

**Problem set:** the runs of a round; the benchmark harness counts the images each agent opens.

**Formula:**

```
looks per draft  = image reads in a first-draft run
looks per change = image reads in a change step, averaged over the steps
target           = looks per draft >= 1, looks per change >= 1
kill = an agent stops with no look at its picture
```

**Last score:** ❌ not met on the numbers of 2026-10-18 (round `p1g`), against the target changed on 2026-11-08: drafts looked once, and changes 0 to 0.3 times per step on average.

### Comparisons

The checks in this section are comparative. A number such as 35.6k tokens means nothing alone, so `grafical` is held against a model drawing by the other ways. [C1: Headroom](#c1-headroom) compares two models with `grafical` instead. The first drafts of the stage 1 round on the public brief, 2026-10-12, 3 runs each, mean per draft:

| Arm | Owner's rating (of 25) | Cost | Time | Fresh tokens | From the cache |
|---|---|---|---|---|---|
| Haiku with `grafical` | 24 | $0.011 | 48 s | 35.6k | 83.2% |
| Opus with `grafical` | 24 | $0.259 | 39 s | 23.7k | 84.6% |
| Opus without `grafical` | 5 | $0.312 | 54 s | 26.5k | 87.1% |
| Haiku without `grafical` | 5 | $0.007 | 47 s | 20.5k | 88.7% |
| Haiku with Mermaid | 5 | $0.004 | 16 s | 13.3k | 83.1% |

The owner marked every draft without `grafical`, and every Mermaid draft, too bad to rate. Opus ran at its default thinking budget, and [C6: Beats the strongest model alone](#c6-beats-the-strongest-model-alone) holds the run at xhigh effort.

#### C1: Headroom

On a complex diagram a strong model draws a better picture with `grafical` than a weak one. A picture that gets no better with a stronger model shows that the tool holds the model down.

**Want:** Get a better picture from a better model.

**Checks:**

- [F2: Layout](../features/F2-layout.md)
- [3. The engine never chooses for the agent](../DESIGNS.md#3-the-engine-never-chooses-for-the-agent)
- [15. A picture is judged by how it reads](../DESIGNS.md#15-a-picture-is-judged-by-how-it-reads)

**Against:** the weakest model on sale, on the same task.

**How:** the weakest and the strongest model on sale each draw the first draft of each complex task 3 times: the private reference brief and the brief of 50 components. The owner looks at the pictures of each task mixed under blind letters and answers a question written down before the round: are the strong model's pictures better, and in what.

**Formula:**

```
C1 = the owner's verdict on each complex task: the strong model's pictures are better, or they are not
target = better on every complex task, with what the strong model did that the weak one did not
```

**Last result:** ⬜ not run. On 2026-10-12 both models scored 24 of 25 on the public brief, which is a basic task and shows no headroom.

#### C2: Time

The wall time of a first draft with `grafical`, as a multiple of the same model drawing by the fastest other way. It has no target of its own, since [T3: The red line](#t3-the-red-line) holds the limit.

**Want:** Fix one thing without losing the rest.

**Checks:**

- [F7.1: Help](../features/F7-help.md#f71-help)
- [12. The command line comes first, and it holds all an agent needs](../DESIGNS.md#12-the-command-line-comes-first-and-it-holds-all-an-agent-needs)

**Against:** the same model drawing by the other ways: writing Mermaid, and writing SVG directly.

**How:** the benchmark harness, from each run's wall time.

**Formula:**

```
C2 = mean wall seconds per first draft with grafical / the same with the same model by the fastest other way
```

**Last result:** 3.0 for Haiku on 2026-10-12: 48 s against 16 s with Mermaid. Against drawing directly alone, Haiku took 1.3 times as long on 2026-10-18 (round `p1g`), 36.3 s against 27.8 s, and Opus 0.7 times on 2026-10-12, 39 s against 54 s.

#### C3: Token use

The fresh tokens of a first draft with `grafical`, as a multiple of the same model drawing by the other way that uses fewest. It is recorded to find where the cost goes and has no target of its own, since [T3: The red line](#t3-the-red-line) holds the limit.

**Want:** Fix one thing without losing the rest.

**Checks:**

- [F7.1: Help](../features/F7-help.md#f71-help)
- [12. The command line comes first, and it holds all an agent needs](../DESIGNS.md#12-the-command-line-comes-first-and-it-holds-all-an-agent-needs)

**Against:** the same model drawing by the other ways: writing Mermaid, and writing SVG directly.

**How:** the benchmark harness, from each run's token counts. Fresh tokens leave out cache reads.

**Formula:**

```
C3 = mean fresh tokens per first draft with grafical / the same with the same model by the other way that uses fewest
fresh tokens = uncached input + cache writes + output
```

**Last result:** 2.7 for Haiku on 2026-10-12: 35.6k against 13.3k with Mermaid. Against drawing directly alone, Haiku used 2.0 times as many on 2026-10-18 (round `p1g`), 42.2k against 21.3k, and Opus 0.9 times on 2026-10-12, 23.7k against 26.5k.

#### C4: Context added

The tokens a diagram adds to the agent's conversation, as a multiple of what the same model adds drawing by the other ways. What stays in the conversation is what the agent carries into all its later work. It is recorded and has no target.

**Want:** Fix one thing without losing the rest.

**Checks:**

- [F5.2: Counts](../features/F5-checking.md#f52-counts)
- [F5.3: Warnings](../features/F5-checking.md#f53-warnings)
- [8. Answers are data a script can read](../DESIGNS.md#8-answers-are-data-a-script-can-read)

**Against:** the same model drawing by the other ways: writing Mermaid, and writing SVG directly.

**How:** the benchmark harness, from each transcript.

**Formula:**

```
C4 = tokens the conversation gains per first draft with grafical / the same with the same model by the other way that adds fewest
```

**Last result:** ⬜ not measured.

#### C5: Cost

The money a first draft costs with `grafical`, as a multiple of the same model drawing by the cheapest other way. It has no target of its own, since [T3: The red line](#t3-the-red-line) holds the limit.

**Want:** Fix one thing without losing the rest.

**Checks:**

- [F7.1: Help](../features/F7-help.md#f71-help)
- [12. The command line comes first, and it holds all an agent needs](../DESIGNS.md#12-the-command-line-comes-first-and-it-holds-all-an-agent-needs)

**Against:** the same model drawing by the other ways: writing Mermaid, and writing SVG directly.

**How:** the benchmark harness, from each run's cost.

**Formula:**

```
C5 = mean total_cost_usd per first draft with grafical / the same with the same model by the cheapest other way
```

**Last result:** 2.8 for Haiku on 2026-10-12: $0.011 against $0.004 with Mermaid. Against drawing directly alone, Haiku cost 1.9 times as much on 2026-10-18 (round `p1g`), $0.015 against $0.008, and Opus 0.8 times on 2026-10-12, $0.259 against $0.312.

#### C6: Beats the strongest model alone

Haiku with `grafical` is rated above Opus at xhigh effort drawing directly, on the same brief.

**Want:** Get a good picture from a small model.

**Checks:**

- [F2: Layout](../features/F2-layout.md)
- [2. Places are facts, never coordinates](../DESIGNS.md#2-places-are-facts-never-coordinates)

**Against:** Opus at xhigh effort drawing directly.

**How:** both draw the public brief, 3 runs each, rated blind by the owner.

**Formula:**

```
C6 = mean owner rating of Haiku with grafical (of 25) - mean owner rating of Opus at xhigh drawing directly (of 25)
target = above 0
```

**Last result:** ✅ met by the owner's report on 2026-11-05: in a blind rating Haiku with `grafical` was far above Opus at xhigh effort drawing directly. The scores were not recorded. On 2026-10-12 at the default thinking budget: 24 against 5 of 25.

### Thresholds

#### T1: Operation errors

At most 5% of operations are refused, each recovered within 1 retry.

**Want:** Never place a node by hand · Get a good picture from a small model.

**Checks:**

- [F3.4: Refusals](../features/F3-editing.md#f34-refusals)
- [7. A refusal gives the facts, and the agent writes the fix](../DESIGNS.md#7-a-refusal-gives-the-facts-and-the-agent-writes-the-fix)

**Limit:** 5%; above 20% is the kill threshold.

**How:** the benchmark harness counts refused calls in each round.

**Status:** ❌ not met on 2026-10-18 (round `p1g`). The public brief's drafts were refused 0% of their calls and its changes 21%, nearly all in one grouping step; the scale drafts 19% to 26%, the loose prompts 12%, and two drafts of the private reference brief 55%, mostly `title-blocked`.

#### T2: Speed

At most 50 ms in process to apply, lay out and check one operation at 50 nodes, and at most 400 ms for one command.

**Want:** Fix one thing without losing the rest.

**Checks:**

- [13. Every search the engine runs has a cap](../DESIGNS.md#13-every-search-the-engine-runs-has-a-cap)
- [4. A change keeps every fact it does not name](../DESIGNS.md#4-a-change-keeps-every-fact-it-does-not-name)

**Limit:** 50 ms an operation and 400 ms a command; a render above 2 s is the kill threshold.

**How:** `pnpm bench speed`, on random diagrams of about 50 nodes.

**Status:** ❌ not met on 2026-11-11. One operation took a median of 23.4 ms and at most 90.5 ms, since a write lays out the diagram as it was before to tell new warnings from old. A command took a median of 253 to 277 ms, and a render 473 ms.

**Open:** [How fast one operation must be once a write lays out the diagram twice](TODO.md#p2discussion-how-fast-one-operation-must-be-once-a-write-lays-out-the-diagram-twice)

#### T3: The red line

A first draft with `grafical` costs and takes at most a multiple of the same model drawing by the other ways. The picture comes first, and cost and time give way to it up to this line.

**Want:** the risk that many small operations cost more round trips than one rewrite.

**Checks:**

- [F7.1: Help](../features/F7-help.md#f71-help)
- [12. The command line comes first, and it holds all an agent needs](../DESIGNS.md#12-the-command-line-comes-first-and-it-holds-all-an-agent-needs)

**Limit:** open. The owner sets the multiple once a round has measured it and before release, and until then the threshold is not met.

**How:** the benchmark harness, from [C2: Time](#c2-time) and [C5: Cost](#c5-cost) of a round's first drafts.

**Status:** ⬜ no limit set. The largest multiple measured is 3.0, Haiku's time against Mermaid on 2026-10-12.

### Constraints

#### R1: Stability

No fact changes that no operation named: a layer, an order, a group, a lane or an alignment. Nodes that move sideways in layers the change did not touch are measured, without a target.

**Want:** Fix one thing without losing the rest.

**Checks:**

- [F3.1: Operations](../features/F3-editing.md#f31-operations)
- [4. A change keeps every fact it does not name](../DESIGNS.md#4-a-change-keeps-every-fact-it-does-not-name)

**Condition:** every operation changes only the facts it names.

**How:** the stability tests apply single operations, and `grafical diff` compares each change step with the one before. Any unnamed fact change is a failure.

**Status:** ✅ met on 2026-11-11: the stability tests passed. On 2026-10-12 there were 0 unnamed changes in all 169 single operations of the tests and in every change step of the stage 1 round.

#### R2: Mechanical defects

No overflow, overlap, edge through a node or label collision.

**Want:** A picture that is complete and clear at once.

**Checks:**

- [F5.4: Check](../features/F5-checking.md#f54-check)
- [6. Every write is checked, and each defect has an owner](../DESIGNS.md#6-every-write-is-checked-and-each-defect-has-an-owner)

**Condition:** no rendered picture has any of the four. Any defect in an output is a bug.

**How:** `pnpm bench geometry` checks every rendered SVG of a round with a geometry check of its own. It does not use `grafical`'s checker, which refuses every write it flags and so would always report zero.

**Status:** ✅ met on 2026-11-11: the geometry check found none in the 19 fixtures and in 6 pictures of the legend. On 2026-10-18 (round `p1g`) it found none in 46 pictures.

#### R3: Determinism

The same file gives the same SVG bytes and the same PNG pixels on macOS and Linux.

**Want:** Keep the diagram beside the code.

**Checks:**

- [F6.2: Render](../features/F6-output.md#f62-render)
- [9. The same file gives the same picture on any machine](../DESIGNS.md#9-the-same-file-gives-the-same-picture-on-any-machine)

**Condition:** any difference is a failure.

**How:** CI renders the pinned fixtures on both systems and compares them on every push.

**Status:** ✅ met on 2026-11-09, in CI run 42601744905.

#### R4: A sound file

The `.grafical` file does what a plain data file cannot promise:

- Every reference names an object, or the file is refused.
- An ID may be any word, since no word is reserved.
- One set of facts gives one set of bytes.
- Any text fits with no trouble.
- An unknown field or block is refused.
- An order names every member of its region and nothing else.

**Want:** Keep the diagram beside the code.

**Checks:**

- [F6.1.1: The object model](../features/F6-output.md#f611-the-object-model)
- [10. What `grafical` cannot fully read, it refuses](../DESIGNS.md#10-what-grafical-cannot-fully-read-it-refuses)

**Condition:** any of these that does not hold is a failure.

**How:** `test/model/grafical-format.test.ts`, over the fixtures and 200 random diagrams.

**Status:** ✅ met on 2026-11-11, by the 9 tests of that file.
