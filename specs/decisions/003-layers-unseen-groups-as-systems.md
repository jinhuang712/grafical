# 003. Layers unseen, groups as systems

Decided: 2026-10-11

## The problem

A layered diagram needs layers to place its nodes and a way to show which nodes form one system. A band and a label drawn for every layer frame the picture by layer, which is rarely what a reader needs. Yet agents named their layers and found that the names never appeared: 8 of 49 reflections of one round said so.

## The choice

- A layer places its nodes, and by default nothing of it is drawn.
  - Its nodes sit side by side in their order.
- A layer is drawn when something makes it visible: an edge ends at it, or the agent gives it a look.
  - One with nodes is a band around them with its name in the band's head.
  - One with no node is one bar ("A layer with no node as one bar").
- A layer's label is optional, and a drawn layer with none draws no name.
  - A band in a lane of the same name draws no label either, so a reader does not see one word twice.
- A group is a system, and its members may sit in several layers.
  - The engine draws it as one frame around them and keeps every other node out of the frame.
  - Groups nest up to three levels.

## Not chosen

- Labelled bands for every layer.
  - They frame the picture by layer and take a column of width for labels.
- A layer drawn only when an edge ends at it.
  - An agent that names a layer and wants it seen had no way to say so.
- A label every layer must have.
  - An agent that wants a layer only to place nodes would invent a name nobody sees.
- Groups within one layer only.
  - A system almost always spans layers.

## Consequences

A group's frame stretches over a layer between two of its layers that holds no member, and that layer's nodes sit wholly left or right of the frame. Blind judges scored a hand-drawn grouped target 57 of 60 and the engine's banded output 22.
