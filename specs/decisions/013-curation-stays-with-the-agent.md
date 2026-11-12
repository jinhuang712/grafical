# 013. Curation stays with the agent

Decided: 2026-10-11

## The problem

A good diagram leaves things out, and only the agent knows what can go.

## The choice

- The agent decides what a diagram holds: what to merge · what to leave out · the order of the layers · how to split a wide layer.
- `grafical` helps in three ways and never changes what the agent stated:
  - **Counts.** It reports how many nodes a diagram has and states measured conditions, and it never asks for a merge.
  - **Coaching.** The guide on composition says to keep a diagram to one story and to merge only nodes with the same edges ("Help for the tool, guides for best practice").
  - **Honesty.** A diagram may carry a subtitle and a line that names what it leaves out, and both are facts in the file.

## Not chosen

- Refusing diagrams over a node count.
  - Some diagrams need more, and a hard limit would push agents into merging things a reader needs apart.
- Letting the engine drop nodes.
  - That would change facts nobody named.

## Consequences

A diagram stays as cluttered as the agent made it. A merged node claims every edge of every member, so a careless merge draws calls the system does not have, and only the agent can see that.
