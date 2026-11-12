# 019. Edges meet any side

Decided: 2026-10-12

## The problem

In the stage 1 round every comment on `grafical`'s pictures named the edges. The owner's view was that the agent lacked the means to make a picture clear, and not only that the router drew edges badly. Every edge then left a node by its bottom and entered one by its top, and an edge could say little about what it means.

## The choice

- An edge may meet a node on any side, and the router chooses every side the agent left unstated ("An agent may state the side of an edge").
  - An edge may turn once into its target's side instead of bending twice through the gutter.
  - An edge that skips layers may leave or enter by a side.
- Every edge meets its side at a port of its own, and ports spread over the side.
  - Only a side with more edges than ports merges them.
- A straight edge meets its nodes' shared centre where nothing bends for it.
- An edge keeps out of the margin and border of a group that holds neither of its ends.
- An edge that skips layers pays for every crossing that placement already makes certain, and not only for distance.
- A crossing hops so that it never reads as a join, and a dot marks a join on purpose.
- An edge may say what it means: a type with no direction · a type for a call that happens only sometimes · arrowheads at both ends.

## Not chosen

- Every edge out of a bottom and into a top.
  - A loop back bent twice through the gutter where one turn into a side reads at once.
- A port for every edge with no merging at all.
  - A side with twenty edges became a wide ribbon that crossed everything below it.
- Margins of every group closed to every edge.
  - Edges between a group's own members lost their room, and crossings rose.
- A dash pattern per edge.
  - The reader would have to decode each one.
- Curves drawn freely, outside the routed channels.
  - They could cross nodes and text, and the router could no longer keep edges apart.

## Consequences

Some labels have no clear seat unless two edges cross. Each rule here was kept only after it was measured on the saved drafts or the fuzz seeds.
