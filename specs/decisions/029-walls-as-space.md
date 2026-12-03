# 029. Walls as space

Decided: 2026-10-14

## The problem

The owner asked for "breaks" and "invisible walls that anything cannot be put into". Shown a wall drawn as a line with gates, the owner answered "walls can have thickness", then "a space! not a layer, not a line, not a thick line", that it "doesn't have to be entirely across the whole image, could be partial", and that edges cross it "only when the wall allows".

## The choice

- A wall is empty space between two named sides, and the agent names what it separates.
  - Which way the wall runs, how long it is and how thick are the engine's.
- A wall with a label draws a dashed divider through its middle, so a divider is a wall with a label and not a second fact.
- Edges cross a wall only where it allows.
  - An edge between the sides is refused unless the wall allows it.
  - The router keeps every other edge out of the wall's space, across as up and down ("What a drawn thing keeps off follows where its place comes from").
  - An edge that the agent's places still lead through the wall is a defect the agent owns.
- A wall's label stays along its wall, and one with no place there refuses the write ("A text the engine seats moves no node and no edge").

## Not chosen

- A line between two layers, with gates.
  - The owner: a wall is "a space", "not a line".
- A layer drawn as a band, whose nodes are the gates.
  - The owner: "not a layer".
- A wall across the whole picture only.
  - The owner: "could be partial".
- Edges that cross freely, or a sealed wall.
  - The owner: edges cross "only when the wall allows".
- A wall placed by coordinates or by size.
  - Where it goes and how thick it is are the engine's ("Facts over coordinates").

## Consequences

An agent that wants an edge past a wall allows it on the wall or moves a node, and an edge it does not allow goes round the wall. A wall takes room in the picture that holds nothing.
