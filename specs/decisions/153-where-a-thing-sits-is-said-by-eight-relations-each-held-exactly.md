# 153. Where a thing sits is said by eight relations, each held exactly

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
  - Attachment: a node is attached to one of 8 sides of another node: top-left · top · top-right · left · right · bottom-left · bottom · bottom-right.
    - It is a part of that node that sits on its outside, such as a service's own database, as the owner chose on 2026-11-29.
    - It takes no layer of its own and moves with the node it is attached to.
    - No edge ends at it, and no node is attached to it, so its node lies in a layer.
    - Its group and its lane are its node's, and the engine writes its group in the file, as the owner chose on 2026-11-29.
    - The command line says it with `--attach` and `--side`, as the owner chose on 2026-11-27.
    - The sides are those of the screen whatever the flow, as the owner chose on 2026-11-27.
  - Room: the margins of an object and the gaps of the diagram, which also set how far an attachment sits from its node.
  - Parting: a wall.
  - Balance: no relation; where no relation speaks the engine sets a parent between its children and the room even.
- An attachment takes room as part of the node it is attached to, as the owner chose on 2026-11-27.
  - Its neighbours move aside as they do for a wider node, and no fact of theirs changes.
- Nothing overlaps.
  - Two stated relations that would put two things in one place refuse the write and name both, such as two nodes attached to one side.
  - A node that would fall inside the frame of a group it does not belong to overlaps that group.
- A text of a cell takes its place by the relations of a node in a layer and is attached to no node, since words about one node are its note.

## Not chosen

- Steps from another node, down and across.
  - Steps across count the engine's columns, and steps down say a layer again.
- An offset by part of a cell.
  - It counts the engine's cells, and an attachment with a margin says the same against a node.
- An attachment that is a node of its own, with edges, nodes attached to it and a group stated apart, as built first.
  - Every rule of a node needed a second answer for it: its group stored twice, a chain of nodes carried along and the labels of its edges crowded against its node.
  - Every use of it was a peer of its node: the two routing cases that used it and the fuzz generator. Layers and columns draw both cases with the same pixels, so it said one place a second way.
- No attachment at all, weighed on 2026-11-29.
  - A part tight against its node has no other relation: a layer keeps a gutter from the next, and a mark sits inside the node.
- A column that is also an alignment, named by another node on it.
  - A column holds several nodes of one layer, so it cannot say that one stands right under another.
- A column made a strict line of one node in each layer.
  - A stage of a roadmap could then hold one item in each lane.
- Sides that follow the flow of the diagram.
  - The same words would draw another picture once the flow turns.
- A balance the agent states.
  - Where the facts leave a coordinate open it is the engine's, and every tree would need one more fact.
- An attachment as a sort of its own rather than a node.
  - Attachment is a relation on a node, decided on 2026-11-29.
- A fixed tight gap for attachments.
  - How far two things sit apart belongs to room, not to the attachment relation, decided on 2026-11-29.

## Consequences

"Steps from another node" and "A node may sit off its cell by a fraction" go in the change that takes steps out of the code, with the line of FEATURES.md that rules out "beside". The list of places in DESIGNS.md, the commands of `node`, the file form and GLOSSARY change with it. A file that places a node by steps is refused once that change lands, since the form has no release yet. A part that needs an edge to its node, such as a database a service is drawn writing to, takes a layer of its own instead of an attachment. On the engine's grid a wide node takes several fine cells and no longer widens its column in every layer, which changes many pictures, and the owner sees them before and after.
