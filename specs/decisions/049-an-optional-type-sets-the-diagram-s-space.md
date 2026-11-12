# 049. An optional type sets the diagram's space

Decided: 2026-10-19

## The problem

Every diagram was drawn in one space: layers from top to bottom with an order in each. A sequence diagram or a mind map cannot be said in it. A node type says what a node is, and nothing said what a place and an edge mean.

## The choice

- A diagram has no type by default and is drawn in layers.
- An agent may give it a type, and the type sets the space the diagram is drawn in.
  - With the space it sets which operations apply and which are refused.
- A space gives four things a meaning: a place across · a place down · an edge · a frame around nodes.
  - Two layouts share a space only when all four agree.
- Two spaces never share one picture.
- The spaces found so far:
  - No type: layers from top to bottom, where groups are frames and lanes are bands.
  - Sequence: participants across in a stated order, and messages down in a strict order.
  - A time scale: one axis in units of time, where each item is placed and sized by its dates.
  - A radial tree: a centre, and depth as the distance from it.
  - A shape that is the content: pyramids, funnels and cycles.
  - Overlapping sets, where an overlap is an intersection.
- A type does not check a diagram against the conventions of its kind, and it adds no default words ("The legend says only what the agent named").

## Not chosen

- One space for every diagram.
  - It cannot draw a sequence or a mind map.
- Spaces mixed in one picture.
  - An edge or a place would mean two things, and a reader could not tell which rule it follows.
- No type, with the operations used deciding the space.
  - The first sequence operation would change what the diagram is without the agent saying so.

## Consequences

Each space needs a layout, checks and help of its own, and none but the first is built. Some kinds need no space of their own: time in order only is columns and lanes, and concentric layers are nested groups. A type that checks its conventions stays out, since `grafical` would be judging content.
