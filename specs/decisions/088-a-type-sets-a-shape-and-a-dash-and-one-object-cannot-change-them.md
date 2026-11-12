# 088. A type sets a shape and a dash, and one object cannot change them

Decided: 2026-11-06

## The problem

A node's shape came with its built-in type, so an agent that wanted one look had to take a shape it did not mean. A group may stand for a boundary, as a C4 system boundary does, which readers expect drawn dashed, and a group had no type. Looks may take any value, and a reader must still be able to trust what a shape and a dash mean.

## The choice

- `shape` is an attribute of a type, chosen from the shapes `grafical` draws.
  - The built-in types keep their shapes, and a type of the diagram's own may choose another.
- Whether a line is solid or dashed follows the type, for an edge and for a group's frame.
  - A group takes a type as a node and an edge do, and the built-in `boundary` draws its frame dashed.
- One object cannot change its shape or its dash, so one type has one of each and a reader can trust it.

## Not chosen

- A shape on one node.
  - A reader could no longer trust a shape.
- A shape that follows what a node holds, such as a `decision` that shrinks when its label is empty.
  - The agent could not tell from the file which shape it would get, so the small diamond is a type of its own: `choice`.
- A dash any edge or any group may set.
  - A dash says what a line means, and a reader trusts it.
- A switch for a dashed frame.
  - It serves one case, and the next kind of group would need another switch.

## Consequences

A shape no longer says one thing across diagrams, so a type with its own shape needs the legend to say what it means ("The legend says only what the agent named"). Only a dashed type takes a dash, so a stylesheet may change its pattern and cannot dash a solid type.
