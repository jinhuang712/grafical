# 141. An object takes the agent's ID and otherwise one the engine makes

Decided: 2026-11-12

## The problem

The agent gave every object its ID, as the first argument of a verb such as `node --set api`. The blocks of a mark, an edge's label and an order took IDs the engine made from their owner, such as `api-top-left`, `x-z-label` and `a-order`. Those IDs follow the rule of every other ID, so `node --set api-top-left` was written beside the mark's block of the same ID, and `check` answered `OK`. Refusing such an ID would reserve words, which "The file is blocks of attributes, and a reference carries @" rules out. Each case needed a rule of its own, and the owner found them too messy.

## The choice

- One rule covers every object: it takes the ID the agent gives with `--id`, and otherwise one the engine makes.
- No two objects share an ID.
  - An ID the agent gives that another object holds is refused as `duplicate-id`, an ID the engine made included.
  - The engine makes an ID that no object holds.
- `--set` with `--id` makes the object when the ID is new and changes it otherwise, so running it twice changes nothing.
- `--set` without `--id` makes a new object each time, and the answer gives its ID.
- The word is ID as everywhere else on the command line, and the text a node shows is its label and never its name.

## Not chosen

- IDs for those blocks with a colon that no other ID can hold, such as `api:top-left`.
  - It fixes those blocks alone and still leaves every other ID to the agent.
- Those blocks with no ID.
  - They would read unlike every other block.
- An ID the engine makes from what the object holds, so that the same command twice names one object.
  - Two nodes labelled `Cache` in two systems would become one, with no refusal.
- `--name` for the flag.
  - The command line called a node's label its name, so one word would have meant two things.

## Consequences

A command with no ID run twice makes two objects, and the answer's `MADE` names the second. An agent that wants to change an object later names it, or reads its ID from the answer. How the engine makes an ID and how a mark is named on the command line are still to design.
