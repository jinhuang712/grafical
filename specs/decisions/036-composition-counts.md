# 036. Composition counts

Decided: 2026-10-16

## The problem

`crossings` and `bends` miss pictures that are wrong in ways an agent can fix by choosing layers differently: an edge that runs over a system it has nothing to do with, two edges drawn almost on top of each other, a label with no air. Agents saw how many edges cross and not how a picture is composed.

## The choice

- **Three counts of composition:**
  - `across` for edges through a group that holds neither end.
  - `tight` for runs of two edges side by side.
  - `crowded` for labels with little room.
- **Separate counts and never one score.** Each count is a fact the agent weighs, and `--try` shows the change in each.
- **Gutters.** `show --drawn` gives the same counts for the space between each pair of neighbouring layers, so the agent sees which layer order costs.
- Each place a count names is also a warning ("A warning states a measured condition and judges nothing").

## Not chosen

- One composition score.
  - A weighted sum hides which of the three costs, and readers differ in what they find hard.
- Counting an edge once per group it crosses.
  - The agent's fix is the same: another layer or group for one end.
- Counting a bundle's own runs as tight.
  - A bundle is drawn as one trunk on purpose.

## Consequences

The counts say where a picture may cost a reader and never that it is good ("A picture is judged by how it reads"). Over the 306 drafts saved by 2026-10-16, 29 had an edge across a group and 51 a crowded label.
