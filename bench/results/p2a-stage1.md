# Round p2a: the first round with today's commands

## Expectation

Written on 2026-12-09, before the round runs (CONTRIBUTING.md, "Benchmark rounds"). The owner chose that day that models draw first (DECISIONS.md, "Models draw first, and the release holds what the MVP bar needs").

No agent has drawn since the command line was rebuilt on 2026-11-10. The Haiku parts repeat round p1g, so the new commands stand beside the old ones on the same tasks:

- `p2a-stage1` (part `e1e2`): the public brief, a draft and the 8 change requests, grafical, raw and Mermaid, Haiku, 3 runs each.
- `p2a-scale` (part `scale`): the 10-, 25- and 50-component briefs, all three arms, Haiku, 3 runs.
- `p2a-intent` (part `intent`): the 10 loose prompts, grafical, Haiku, one run each.
- `p2a-strong`: the 50-component brief, grafical, a strong model, 3 runs. The harness has no part for it yet.

What is expected, and what each outcome drives:

1. **The floor.** The owner looks at the drafts of the public brief and of 10 components under blind letters and answers: would I use these as they are, and are they better than the other ways? Expected: better than the other ways, and not all usable as they are. What the owner names decides the order of the work in "A good picture with nothing tuned".
2. **The headroom.** The owner looks at the drafts of 50 components by both models under blind letters and answers: are the strong model's pictures better, and in what? Expected: better. If not, what facts cannot say comes before the default look.
3. **Iteration** (23 of 24 change steps in p1g). Expected: about the same. Under 90%: the words of the command line come before the shapes.
4. **Operation errors** (0% to 26% of calls refused in p1g on these parts). Expected: more refusals than in p1g, since one command is one write and a chain of commands runs on past a refusal.
5. **Cost and time.** Expected: more calls than in p1g, since batch files are gone. The multiples of the other ways go to the owner for the red line.
6. **Command use.** Counted from the logs of commands: which commands and flags nobody calls.

Cost: one chain runs first, and the owner approves the total from its real cost (rule 4).

## The first chain

`grafical-haiku-r1` of `p2a-stage1` ran on 2026-12-09 at 9b712791 for $0.041, and all 9 steps are complete. It stays in the round as run 1.

- The harness found grafical in 1 of its 23 Bash calls, which ran 108 commands, since the agent called it through a shell function. The harness now logs each command (specs/benchmark.md, "What each step records").
- The numbers of this chain come from a replay of its Bash commands with the log, which gave the same diagram file after each of the 9 steps: 108 commands, 70 edits, 4 refused. Its `metrics.json` keeps the old counts.
- p1g counted Bash calls and this round counts commands, so their shares of refused calls do not compare. In p1g too, 10 of the 46 grafical steps hold a call that the old counter could not see or read, by a search of the transcripts for shell functions, `./bin/grafical` and `/dev/null`.

## Stopped after the first chain

On 2026-12-09 the owner looked at the first chain and chose to improve the tool before more models draw (DECISIONS.md, "The default look and the shapes come before the rest of the round"). The other 48 chains did not run.

The draft recomposed with grafical's own commands, with the same nodes and edges:

| | Crossings | Bends | Width |
|---|---|---|---|
| Haiku's draft | 16 | 38 | 824 px |
| one `node --move` of the stores and the outside systems into one layer | 1 | 22 | 1232 px |
| six commands | 0 | 18 | 1344 px |
