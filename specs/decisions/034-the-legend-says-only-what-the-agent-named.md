# 034. The legend says only what the agent named

Decided: 2026-10-15

## The problem

A legend that the engine fills states meanings nobody gave it. It printed "call" on a flowchart, a state machine and two lane processes and "related" on an org chart, and each was wrong. A legend that explains only lines also left a reader to guess what a color, a shape or a dashed frame means, and agents drew a key from plain nodes that each brought `lonely-node`.

## The choice

- An entry shows only when the agent names it and the picture draws what it explains.
  - A diagram that names nothing draws no legend.
  - A name for something not drawn is kept, and its entry shows once it is drawn.
- The agent gives the words, and the sample is drawn from what the entry explains.
  - A sample draws only what its entry explains and never the look of the objects drawn, as the owner held on 2026-11-12.
  - So a type's sample keeps the type's color when a style recolors its edges, and a style's sample is a solid line when its edges are dashed.
- The legend may explain every look a reader could ask the meaning of:
  - the colors of a style
  - the shape or the frame of a type
  - the dash of a type of edge
  - a width
  - a mark
- An entry is named by what the agent named: `style:<style>` · `type:<type>` · `weight:<level>` · `mark:<text>`.
  - A line's dash is explained through the type of edge that draws it.
  - Marks with the same name share one entry.
- Entries keep the order the agent gave them, and `legend --move` changes it ("The agent states every order").
- `show --drawn` lists each entry the picture could draw and the agent left unnamed.

## Not chosen

- Default words such as "call or read" and "main path".
  - They suit an architecture diagram and are wrong on a flowchart, and they are the engine stating a meaning.
- Default words for each diagram type.
  - A type sets only the diagram's space ("An optional type sets the diagram's space").
- Free entries that need not match what is drawn.
  - The legend could then list what the picture does not draw.
- Lines and widths only.
  - Colors and shapes take any value, and a mark's meaning is what a reader cannot guess.
- `style:` kept for a line's dash with a second word for a style.
  - A dashed line would have two names.
- An order by name or by width.
  - It breaks an order the agent means, such as a status from good to bad.
- A switch that hides an entry.
  - Naming nothing already does that.
- A sample that follows what is drawn.
  - Where objects of one type look different, the engine would pick one of their looks for the agent.
- A warning when a sample differs from what is drawn.
  - It would sound on a picture where the agent keeps a sample plain on purpose.

## Consequences

Two types drawn with the same dash take two entries with the same sample. A legend may hold many entries, so its form matters ("A legend is a grid beside the title unless the agent states otherwise"). A look the agent leaves unnamed stays unexplained, and `grafical` does not judge that. A reader matches a recolored edge to its type by its dash, and an agent that wants the colors to match sets the entry's own look.
