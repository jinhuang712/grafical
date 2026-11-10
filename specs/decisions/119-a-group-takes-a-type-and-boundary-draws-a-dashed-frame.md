# 119. A group takes a type, and `boundary` draws a dashed frame

Decided: 2026-11-11

## The problem

A group may stand for a boundary, as a C4 system boundary does, which readers expect drawn dashed. A dash follows an object's type so that a reader can trust what it means, and a group had no type.

## The choice

- A group takes `--type`, as a node and an edge do.
  - The built-in `group` draws a group as today, and the built-in `boundary` draws its frame dashed.
  - `type --set` makes a group type of the diagram's own from either.
- The dash of a group's frame follows its type, as the dash of an edge does.

## Not chosen

- A dash as a look any group may set, as `--border-dash`.
  - A reader could no longer trust what a dashed frame means.
- A switch, as `--dashed on`.
  - It serves one case, and the next kind of group would need another switch.

## Consequences

The `<group>` block gains `type`, and the stylesheet gains a `<type> boundary`. A group of the built-in type writes none, so files today keep their bytes.
