# 020. Every layered diagram type

Decided: 2026-10-12

## The problem

grafical began with layered architecture diagrams. The owner asked on 2026-10-12 for every kind that layers can draw: C4 context and container diagrams, cloud and infrastructure, event flow, flowcharts, state machines, lane processes, dependency graphs, data flow and deployment.

## The choice

- Every kind of diagram that layers can draw is drawn with the same blocks: layers · groups · lanes · edges.
- What a kind needs beyond them is a shape, so it comes as node types: a state · a decision · a terminal · the start and end dots of a state machine.
  - Shape, text room and edge ends live with each shape, and layout, the checker and the renderer share them.
- A group may sit inside another, as a region holds a network that holds hosts ("Layers unseen, groups as systems").

## Not chosen

- A mode for each kind of diagram with rules of its own.
  - Every such diagram is composed from the same blocks, and the node types already say what is drawn.
- Sequence diagrams, entity-relationship and class diagrams, mind maps and timelines in the same step.
  - Each needs a layout of its own ("An optional type sets the diagram's space").

## Consequences

Each new kind that layers can draw costs only shapes, kept in one module. A kind with a layout of its own waits for that layout, and is not ruled out ("grafical draws structure and workings and never a likeness").
