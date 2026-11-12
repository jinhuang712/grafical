# 001. Operations over whole-file rewrites

Decided: 2026-10-11

## The problem

An agent that changes a diagram by writing the whole file again changes parts nobody asked about, and a weak model rewrites more than it should.

## The choice

Every change is a named operation, such as `node.set` or `layer.remove`, that `grafical` applies to the diagram file. Agents never write the file directly.

## Not chosen

- Agents writing the whole file.
  - That is the one-shot pattern this project exists to replace.

## Consequences

Every new ability needs an operation. A file written by hand is read with the same checks an operation gets.
