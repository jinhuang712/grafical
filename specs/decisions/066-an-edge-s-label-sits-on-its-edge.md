# 066. An edge's label sits on its edge

Decided: 2026-11-06

## The problem

An edge was routed first and its label then looked for room beside it, so a crowded gutter ended in `label-blocked`. A picture the owner drew on 2026-11-06 shows the other way: labels cannot sit on each other, so they spread out, and the edges follow them. The owner holds that a label is a plain label and that an edge carries it.

## The choice

An edge's label sits on its edge by default, and the edge passes through it, whether the edge runs straight or turns. A label wraps first where it lacks room. Where it still has none the write is refused, and the agent makes the room ("A text the engine seats moves no node and no edge"). An agent may take one edge's label off the edge, and it then sits beside the edge.

## Not chosen

- A label on the edge only where an agent asks.
  - The owner holds that on the edge is the right form, so it is the default.
- One switch for a whole diagram.
  - A label belongs to its edge, so the choice is the edge's.
- Edges that move apart for a label with no room.
  - The owner chose on 2026-11-12 that making room is the agent's work and not the engine's.

## Consequences

A label on its edge needs no room beside it. Over 2,000 fuzz seeds on 2026-11-06, the pictures came out 0.4% wider and 4.0% less high.

A label may still find no seat. Over 2,000 fuzz seeds on 2026-11-12, 805 of 36,057 labels found none, in 360 of the diagrams, and each costs the agent one more move. An edge with a step's badge keeps its label beside it.
