# 152. An agent states relations, and the engine turns them into cells of its grid

Decided: 2026-11-27

## The problem

A node placed by steps counts the columns of the grid, which the engine works out from the orders and the edges, and nothing names those columns. A text of a cell in another layer can change the columns, so the same steps name another cell: on fuzz seed 1948 a node was drawn a column off the cell its steps name, and no answer said so. The steps also hold the grid among the objects, since a node placed by steps stands in a layer only through it. The owner wants freer places later, such as a node beside another or above it to the right.

The owner put the question on 2026-11-27 and answered it the same day:

> 我们到底是要严格让整个 Graph 都依赖于 Grid，还是本质上只是把 Grid 当作一个辅助工具？如果是后者，我们的 Agent 就不需要接触太底层的坐标系（当然，最终映射到底层的那一层，其实都是坐标）。映射到坐标这个部分，以及把东西放到对应的位置上，其实就是我们这个引擎最大的价值之一了
>
> (Do we make the whole graph depend on the grid, or is the grid at heart a tool that helps? If it is the latter, our agent need not touch a coordinate system that far down, though what maps to the lowest layer is coordinates in the end. Mapping to coordinates and putting things in their places is one of the greatest values of our engine.)

> 我们的引擎本身就需要先把它转化成 grid 和格子，只是在 CLI agent 那个层面它不感知这些事情……它只是想把一个 node 放到另一个 node 的旁边，或者放在另一个 node 斜上方的一个某个位置之类的，它不知道具体的 grid 情况。但是，实际上我们的引擎层需要帮它做这些 dirty work。
>
> (Our engine itself first turns it into a grid and cells, and the agent on the command line does not see any of that… It only wants to put a node beside another node, or somewhere above another node to the right, and it does not know how the grid stands. Our engine does that dirty work for it.)
>
> — the owner, 2026-11-27, translated

## The choice

- The agent states a place as a relation to something the diagram names, and it never sees the grid.
  - A layer, an order, a group, a lane, a column and an alignment are such relations.
  - A place relative to another node is one too, such as beside it or above it to the right.
    - The owner narrowed it on 2026-11-29 to a part attached to a side of its node, and a node of its own takes a layer and a column.
- The engine turns every place of a layered diagram into a cell of its grid, and every cell into coordinates.
  - The grid has strict rows and columns, which keep the alignments and the straight edges.
  - A place relative to another node lands on finer cells of the same grid, so that it lines up with the rest.
- That dirty work is the engine's, and it is one of the greatest values the engine gives.
- Each relation is a hard fact, and the engine holds it exactly or refuses it.
  - The same words give the same place, found by a rule and not by a search.
  - A relation that no change names stays as it was.
  - A relation that cannot hold refuses the write and names what stands in its way.
- Where no relation speaks the engine places freely, and it owes a picture drawn well: straight edges · a parent between its children · even room.

## Not chosen

- The grid as the agent's words, with a place counted in its cells or in fractions of them.
  - The columns are the engine's to work out, so one change could move what another fact names.
  - Steps across and offsets were such places.
- A place relative to another node drawn with no grid.
  - It would not line up with the rest of the picture.
- A relation as a hint the engine may weigh against others, as `d2` takes a place near another object.
  - The engine would choose where a thing sits, and the picture's composition is the agent's.
- A grid the agent declares for a part of the picture, as `d2` and the tables of draw.io have one.
  - The agent would speak in the engine's tool, and the owner wanted a way of `grafical`'s own and not theirs.

## Consequences

Steps from another node, which counted the columns of the grid, and an offset by part of a cell, which was measured from the grid, give way to an attachment ("Where a thing sits is said by eight relations, each held exactly"). No fact counts the grid's cells since, so the grid moves from the objects to the layout. That settles where its solver lies, which "Objects say what a diagram is, the layout says where things go, and each thing has one home" left open, and the family of cells among the objects goes with it.
