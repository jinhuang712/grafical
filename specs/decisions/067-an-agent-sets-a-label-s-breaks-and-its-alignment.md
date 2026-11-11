# 067. An agent sets a label's breaks and its alignment

Decided: 2026-11-06

## The problem

The engine wrapped a label where it chose, and a line break in a label was refused as `missing-glyph`. Every wrapped text was centred, and an agent could not change that.

## The choice

A label may hold a line break, which the engine keeps. Any label may be aligned left, centre or right with one command that takes any element's ID. A label with no stated alignment keeps the one its kind has.

## Not chosen

- A command for each kind of element.
  - IDs are unique in a diagram, so one command reaches them all.
- A place in pixels inside a node.
  - An alignment is a look, and a position is not ("Facts over coordinates").

## Consequences

A stated break can make a label taller than the engine would, and a label that no longer fits is refused as before. A title and the label of a group, a layer or a wall stay on one line, since their room is made for one line. A note has no ID, so its alignment names the note by what it is about.
