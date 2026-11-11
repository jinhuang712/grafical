# 066. An edge's label sits on its edge

Decided: 2026-11-06

## The problem

An edge was routed first and its label then looked for room beside it, so a crowded gutter ended in `label-blocked`. A picture the owner drew on 2026-11-06 shows the other way: labels cannot sit on each other, so they spread out, and the edges follow them. The owner holds that a label is a plain label and that an edge carries it.

## The choice

An edge's label sits on its edge by default, and the edge passes through it, whether the edge runs straight or turns. A label wraps first where it lacks room, and then the edges move apart for it. An agent may take one edge's label off the edge, and it then sits beside the edge.

## Not chosen

- A label on the edge only where an agent asks.
  - The owner holds that on the edge is the right form, so it is the default.
- One switch for a whole diagram.
  - A label belongs to its edge, so the choice is the edge's.
- Keeping the refusal for an edge's label with no room.
  - Where an edge can move nothing is hidden, and the only cost is room and bends that are reported.

## Consequences

A label on its edge needs no room beside it. Over 2,000 fuzz seeds on 2026-11-06, `label-blocked` fell from 50 to 0 and `title-blocked` from 15 to 1, with 0.4% more width and 4.0% less height.

The last step is not built: no edge moves apart for a label, and a label with no clear seat still refuses the write ("A label moves no node and no edge"). An edge with a step's badge keeps its label beside it.
