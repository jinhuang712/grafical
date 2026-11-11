# 032. Who chose is punished

Decided: 2026-10-14

## The problem

A picture can be right and still cost a reader: a node placed far from the two nodes it connects to, an edge to the node right under it that bends, an edge that winds through four bends. The owner asked on 2026-10-14 that such things be punished, and nothing said who pays for which.

## The choice

Who pays follows who chose ("Defects owned by who can fix them").

- **An edge bent for no reason is the engine's**, as the defect `needless-bend`.
  - It joins the bottom of a node and the top of a node in the next layer down, and bends although one straight run would join them.
  - The route was the engine's choice, so the engine must avoid it.
- **An edge with more than two bends is reported**, as the warning `bent-edge`.
  - It joins nodes that the agent placed in layers that are not neighbours.
- **A node beside every node it connects to is reported**, as the warning `node-aside`.
  - It lies wholly left or right of them, with edges to two or more nodes whose centres lie at least its own width apart.
  - It is reported however the node was placed: in a layer or by steps.
- Both warnings only cost a reader, so neither refuses a write ("Unreadable is refused and costly is reported").

## Not chosen

- Refusing an edge with more than two bends unless the agent allows it.
  - Some structures need an edge that skips layers, and a dense diagram might not be drawable at all.
- Refusing a node placed by steps beside its neighbours, as first built.
  - The same node placed in a layer was not refused, and the difference lost its reason once the agent stated every order ("The agent states every order").
- A rule against layers that hold stores and services together.
  - Which nodes share a layer is the agent's taste.

## Consequences

An agent hears of a bent edge and of a node aside when a write brings one, and decides. Of the 306 drafts saved by 2026-10-16, 81 had an edge with more than two bends, and every such edge joined nodes that are not in neighbouring layers.
