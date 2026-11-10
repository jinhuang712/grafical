# 118. An edge that meets a corner mark refuses the write

Decided: 2026-11-11

## The problem

A corner mark sits centred on its node's corner and takes no room, so an edge that leaves the node near that corner can run under the mark or crowd it. Nothing checked it, and `check --all` reported nothing on a picture where an edge left a few pixels from a large mark.

## The choice

An edge that meets a corner mark is a defect the agent owns, `mark-covers`, and the write is refused. The refusal names the mark and the edge, and the agent moves the mark to another slot or states another side for the edge.

## Not chosen

- The router keeps every edge clear of the marks, and refuses only when it cannot.
  - The owner holds that a mark's place is the agent's choice, so the agent settles what meets it.
- Nothing checked, since a corner mark covers its corner anyway.
  - A reader loses the start of the edge or the mark.

## Consequences

An agent that puts a large mark on a busy corner gets a refusal and makes one more move. The router does not change.
