# 033. The agent states every order

Decided: 2026-10-15

## The problem

The engine does not choose for the agent, and it still made one choice of structure: the order of a layer, for a node added or moved into it without a position. It searched every slot of the layer for the one that crossed least.

## The choice

- **A place is required.** A node added to a layer or moved into another layer says where it goes: first · last · before a node · after a node.
  - Without one it is refused.
- **No tidying.** No command reorders a layer for the agent.
  - An agent that wants fewer crossings compares orders with `--try` and keeps the one it prefers ("Records over prose").
- **No exception left.** Every order in the file is one the agent stated.

## Not chosen

- Keeping the engine's slot as the default when no place is given.
  - That is the engine choosing structure for the agent.
- Putting a node with no place last.
  - A fixed rule would still choose the order, and the agent might never notice that it chose none.
- A command that reorders a layer when the agent asks for it.
  - The agent would choose to reorder, but the engine would still choose the order.

## Consequences

A weak model's drafts may cross more: ordering the nodes of a draft together had cut the crossings of three drafts from 8, 7 and 6 to 0, 2 and 1. The search for a slot went with the choice, and it had laid the whole diagram out once for every slot of a layer.
