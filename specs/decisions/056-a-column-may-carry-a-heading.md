# 056. A column may carry a heading

Decided: 2026-11-05

## The problem

A roadmap by quarter drawn on 2026-10-19 had lanes for its teams and columns for its quarters. A column draws nothing, so the quarters became nodes in a layer of their own, and each was warned of as a `lonely-node`. Lanes that run as columns have a heading, but they cannot share a diagram with lanes that run as layers.

## The choice

A column may carry a heading above its first layer. It is text and draws no band, and the column stays a guide.

## Not chosen

- Nodes standing in for headings.
  - They are nodes in the file, and every write warns of them.
- Waiting for lanes that run both ways.
  - It is the larger feature, and it would give the agent a second way to say one thing.

## Consequences

One more text needs a clear place. An edge that comes near a heading refuses the write, as one near a group's label does.

Built on 2026-11-11:

- The code is `title-blocked`, and its sentence now names a region's title rather than a group's.
- A heading takes a fraction along its column and no side, as "A region's label sits at a fraction of a side" asked of a column.
