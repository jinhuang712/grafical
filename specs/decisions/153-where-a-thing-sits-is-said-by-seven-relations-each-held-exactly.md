# 153. Where a thing sits is said by seven relations, each held exactly

Decided: 2026-11-27

## The problem

The places of a diagram grew one at a time over a month, around a grid the engine works out: a layer · an order · an alignment · a column · steps from a node · an offset by part of a cell. "Beside" and "between" were ruled out since steps covered them. Several places said one thing, and steps and offsets counted the engine's cells. "An agent states relations, and the engine turns them into cells of its grid" asks for words that name only what the diagram names. The owner had every place designed again as one whole on 2026-11-27, from the things an agent needs to say of where a thing sits.

## The choice

- Each need has one relation, which the engine holds exactly or refuses.
  - Rank: a node lies in a layer.
  - Order: a layer lists its nodes from left to right, and nodes of different columns follow the columns.
  - Line: a node lies directly above or below another node, aligned to it.
  - Phase: a node lies in a column, a band that keeps every node of it left of every node of the next column in all layers.
    - A layer may hold several nodes of one column, and a column may carry a heading.
    - A line and a phase are two needs, as the owner chose on 2026-11-27: one says a node stands right under another, and the other says it belongs to a stage.
  - Belonging: a node lies in a group or in a lane.
  - Room: the margins of an object and the gaps of the diagram.
  - Parting: a wall.
  - Balance: no relation; where no relation speaks the engine sets a parent between its children and the room even.
- A node is never a part of another node, as the owner held on 2026-12-03.
  - A part belongs to one element and is drawn with it: a mark · a label · a badge · a note.
  - A node that belongs with another, such as a service's own database, is a node of its own: a layer and an alignment place it, a group says that it belongs, and room says how close it sits.
- Nothing overlaps.
  - Two stated relations that would put two things in one place refuse the write and name both.
  - A node that would fall inside the frame of a group it does not belong to overlaps that group.
- A text of a cell takes its place by the relations of a node in a layer, since words about one node are its note.

## Not chosen

- Steps from another node, down and across.
  - Steps across count the engine's columns, and steps down say a layer again.
- An offset by part of a cell.
  - It counts the engine's cells, which no fact of the diagram names.
- A node attached to one of 8 sides of another node, built on 2026-11-29 and taken out on 2026-12-03.
  - The owner held that a node attached to a node as its part is the wrong abstraction.
  - Every use of it was a peer of its node: the two routing cases that used it and the fuzz generator draw the same pixels with layers and columns.
  - Narrowed to a part, it was a node that no edge may end at, that no node may be attached to and whose group was its node's, so half of what a node may do was refused.
  - How close it sat is room, and that it belonged to its node is a group.
- A part as a sort of its own that a node owns, with its text, its type and its side.
  - A database or a cache is a node in its own right, so a sort of its own keeps the same wrong abstraction under another name.
- A column that is also an alignment, named by another node on it.
  - A column holds several nodes of one layer, so it cannot say that one stands right under another.
- A column made a strict line of one node in each layer.
  - A stage of a roadmap could then hold one item in each lane.
- A balance the agent states.
  - Where the facts leave a coordinate open it is the engine's, and every tree would need one more fact.

## Consequences

A node's place is its layer, its order, its column, its alignment, its group and its lane, and walls and room part it from others and space it. A node that belongs with another sits at least a gutter or a gap away, since no relation sets two nodes closer than the diagram's gaps. A file that places a node by steps or attaches it to another node is refused, since the form has no release yet. On the engine's grid a wide node takes several fine cells and no longer widens its column in every layer, which changes many pictures, and the owner sees them before and after.
