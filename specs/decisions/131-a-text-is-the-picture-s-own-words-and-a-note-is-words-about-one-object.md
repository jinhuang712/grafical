# 131. A text is the picture's own words, and a note is words about one object

Decided: 2026-11-11

## The problem

A note hangs on one node, edge or group ("Notes as callouts or footnotes"). Words about the whole picture or about several objects, such as "All times are UTC", had no place. They were first planned as a note with no target, but a note's name, its life and its place all come from the object it is about.

## The choice

A text is a noun of its own, told from a note by what it is.

| | Note | Text |
|---|---|---|
| What it is | words about one object | words of the picture's own |
| Its object | required | none |
| Its name | its object's | an ID of its own |
| It goes | with its object | only when removed |
| Its place | the engine's, beside its object | a fact the agent states |
| Tie to an object | a dotted line or a footnote's number | none |

- A text takes one of three places, each for another situation:
  - **In a cell:** it takes a layer and an order as a node does, beside the objects it is about.
  - **At a side of the picture:** it takes a side and a fraction along it, as a region's label does.
  - **At the foot:** it is a line below the picture.
- A text is words alone with no box, and it may take a fill, a border and a color of its own.
- A text is no node: no edge ends at it, and it brings no `lonely-node`.
- The title, the subtitle and the caption are words of the picture's own in fixed places.

## Not chosen

- A note whose ID names no object.
  - One noun would hold two things that differ in all of these: how they are made · named · kept · placed.
  - A typo in a note's target would make a free note where the agent meant a note on an object.
- A text in a cell only.
  - A text about the whole picture would take room in the drawing.
- The caption in place of a line at the foot.
  - The owner wanted the line at the foot as a text of its own.
- A card like a note's.
  - A reader would take it for a note on the object beside it.
- A tinted card.
  - In a picture whose colors mean a status, its tint could read as one more status.

## Consequences

The command line gains the noun `text`, and a note keeps its rule that it names its object. A text in a cell takes room as a node does, so the nodes of its layer may sit further apart.
