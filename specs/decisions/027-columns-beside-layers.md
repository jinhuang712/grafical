# 027. Columns beside layers

Decided: 2026-10-13

## The problem

A layer says how far down a node sits, and nothing said how far across. The owner asked on 2026-10-13 for "another thing called columns". A lane process with lanes across and a column for each phase then drew a node of the fifth column right above one of the fourth. A roadmap by quarter had to draw its quarters as nodes, each warned of as a `lonely-node`.

## The choice

- A column is a guide, and nothing of it is drawn but a heading it may carry.
- Every node of a column lies left of every node of the next column, in all layers.
  - So the phases of a process line up across lanes.
- A node in no column keeps the place the agent stated beside its neighbours ("The agent states every order").
- A column may carry a heading above the first layer.
  - It is text and draws no band.
- Columns and lanes that run as columns are two ways to say one thing, so a diagram has one or the other ("Lanes run one way").

## Not chosen

- Drawing columns as bands.
  - Lanes that run as columns are already that.
- Columns that order nodes only within a layer.
  - Lanes across with phases could not be drawn.
- A node in no column that drifts to the mean column of what it connects to.
  - An edge added elsewhere would move it ("Layout computed again on every change").
- Nodes standing in for headings.
  - They are nodes in the file, and every write warns of them.
- Waiting for lanes that run both ways to give a heading.
  - It is the larger feature, and it would give the agent a second way to say one thing.

## Consequences

A picture that uses columns may grow wider, since edges between nodes of different columns can no longer run straight: one lane process grew from 944 px to 1448 px. A heading's place is a fact, so the edges keep off it, and one that still comes near it refuses the write ("What a drawn thing keeps off follows where its place comes from").
