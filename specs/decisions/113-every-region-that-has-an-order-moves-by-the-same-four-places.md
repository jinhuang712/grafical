# 113. Every region that has an order moves by the same four places

Decided: 2026-11-11

## The problem

Moving takes many shapes: an order, left and right, up and down, into a container and out of it. Layers and columns moved to `--first`, `--last`, `--before` and `--after`, a group only `--before` and `--after`, and a lane could not move at all, so its order was the order it was made in. An agent had to learn which region moves how.

## The choice

- Every move is one of two facts: a place in an order, or a container.
  - `--move` changes the place, and left, right, up and down are places in an order across or down.
  - A container stays a membership set on the member with `--set` ("Every noun is changed by `--set`, `--move` and `--remove`").
- Every region that has an order moves with `--first` · `--last` · `--before` · `--after`, and several IDs keep the order given.
  - A layer and a column have a place of their own, and they take it on `--set` too.
  - A group and a lane follow their members, so they take no place on `--set`, and `--move` moves the whole block.
  - A lane that runs as layers moves its layers as one block.

## Not chosen

- Moving into and out of a container with `--move`, as in `node --move x --into g`.
  - A membership would have two homes.
- A move by a number of slots, as in `--left 1`.
  - It moves one thing a step at a time, and it repeats `--before`.

## Consequences

`group --move` takes `--first` and `--last`, and `lane --move` is new. A group still cannot move up or down a layer, since that moves the layer of every member. Whether agents reach for `--move` to change a container is left for the counts of a round to show.
