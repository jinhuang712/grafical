# 117. `show` gives what the picture shows and never the engine's inside

Decided: 2026-11-11

## The problem

An agent reads a diagram through `show` and never the file, yet `show` gave little: a layer showed only its ID, a style could not be shown at all, and nothing said where a look came from or what an object touched. An agent read the file or guessed, and spent calls to learn what the picture already showed.

## The choice

- Whatever the picture shows, `show` gives.
- What the file holds and the picture does not, such as where a look comes from or what refers to an object, `show` gives as far as it can.
- `show <id>` takes any object and gives as much meaningful information as it can: its own values, its place, what it touches, each look with its source, how it is drawn and the problems that name it.
- `show` never gives the engine's inner workings, such as tracks, corridors, stand-ins or scores.
- `show` never gives a coordinate, and gives places as relative facts: an order, the neighbours, a size, a gap.

## Not chosen

- `show` as a short look at the diagram.
  - The agent would still read the file or guess.
- How an object is drawn only under `--drawn`.
  - An agent asking about one object wants all of it in one call.
- The x and y of every object.
  - No command takes a coordinate, and it would lead an agent to think in pixels.

## Consequences

`show` grows with everything grafical learns to draw, and each new object comes with what `show` says of it. A fact that only the engine needs stays out, even when a test or a benchmark reads it.
