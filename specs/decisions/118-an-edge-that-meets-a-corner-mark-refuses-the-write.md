# 118. An edge that meets a corner mark refuses the write

Decided: 2026-11-11

## The problem

A corner mark sits centred on its node's corner and takes no room, so an edge that leaves the node near that corner can run under the mark or crowd it. Nothing checked it, and `check --all` reported nothing on a picture where an edge left a few pixels from a large mark.

## The choice

A mark's place is fixed, so the router keeps every edge off it as off every fixed thing ("What a drawn thing keeps off follows where its place comes from"). An edge that still meets a corner mark is a defect the agent owns, `mark-covers`, and the write is refused. The refusal names the mark and the edge, and the agent moves the mark to another slot or states another side for the edge.

## Not chosen

- A router that ignores the marks so that the agent settles every meeting.
  - The owner chose on 2026-12-03 one rule for every fixed thing over a boundary for each sort.
- Nothing checked, since a corner mark covers its corner anyway.
  - A reader loses the start of the edge or the mark.

## Consequences

An agent that puts a large mark on a busy corner gets a refusal only where its side or slot leaves the edge no other way, and makes one more move.
