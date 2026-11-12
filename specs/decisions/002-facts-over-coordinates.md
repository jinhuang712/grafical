# 002. Facts over coordinates

Decided: 2026-10-11

## The problem

An agent must say where every node goes, but coordinates are the work models get wrong, and a free position would let one change move everything around it.

## The choice

An operation says which layer, which position in the layer, which group, what to align with, and what to connect. No operation takes an x, a y, a width or a bend point.

## Not chosen

Coordinate operations, as offered by the draw.io and Excalidraw MCP servers. They move the hardest part of the work back to the model, which is exactly where the 2026-10-10 test failed.

- Free positions.
  - They make every diagram look different and give a weak model too many ways to be wrong.
- A general graph layout over a plain node and edge list, such as ELK layered or dagre.
  - Those compute positions globally, so adding one node can reorder others.
- Nodes that take any size their text needs.
  - Nodes of many sizes look uneven in one layer, so a node takes one of a few steps ("Nodes sized to their text").

## Consequences

An agent moves one node only by a stated fraction of the grid, and every new need for placement becomes a new fact, as columns and steps later did.
