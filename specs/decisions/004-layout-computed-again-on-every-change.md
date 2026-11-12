# 004. Layout computed again on every change

Decided: 2026-10-11

## The problem

Every write must leave a tidy picture, and a reader who knew the picture before must still find everything where it was.

## The choice

- After every operation `grafical` lays out the whole diagram again from the facts, the way LaTeX typesets a document again after every edit.
  - Positions are never stored.
  - Layout must be fast enough to feel instant.
- Every node sits in a column of one grid shared by all layers, chosen so that edges between layers run straight and every group's members stay together.
  - The choice of columns is deterministic, so the same file always gives the same picture.
- A change keeps every fact it does not name, and positions may shift ("A change keeps the structure and positions may shift").
- A gutter whose tracks no longer fit grows to the next fixed height, so most edge additions change no gutter height.
- An aligned node sits directly above or below its target.

## Not chosen

- Layers each centred and spread on their own, as first built.
  - Almost every edge between layers jogged sideways, which judges read as staircases.
- Left-aligned layers that never re-spread.
  - They keep more pixels still, but layers end up ragged and the picture stops looking finished.
- Reordering nodes on every change to reduce crossings.
  - Any change could reshuffle the structure, and order is the agent's to state ("The agent states every order").
- Gutters that grow by any amount.
  - Nearly every edge addition would then move the layers below.
- A defect for a full gutter.
  - Its fix costs the agent a round and moves more than growing would.
- An aligned node that slides alone within its layer's spacing.
  - None of the three alignments in the public brief could hold that way.

## Consequences

Every write pays for a full layout. A gutter that grows in fixed steps makes some pictures taller than they need be, which is the price of never squeezing edges together: 221 of 500 fuzz diagrams grew, 23 of them by more than 20%.
