# 131. A text is the picture's own words, and a note is words about one object

Decided: 2026-11-11

## The problem

Words about no single object were first planned as a note with no target ("A text sits in a cell, at a side of the picture or at its foot"). A note's name, its life and its place all come from the object it is about, and words about no object have none of these.

## The choice

The owner agreed on 2026-11-11 to tell them apart by what they are.

| | Note | Text |
|---|---|---|
| What it is | words about one object | words of the picture's own |
| Its object | required | none |
| Its name | its object's | an ID of its own |
| It goes | with its object | only when removed |
| Its place | the engine's, beside its object | a fact the agent states |
| Tie to an object | a dotted line or a footnote's number | none |

- A text is a noun of its own on the command line as `text`, and not a note without a target.
- A line at the foot with no number is a text, since a footnote's number points at an object.
- A text is no node: no edge ends at it, and it brings no `lonely-node`.
- The title, the subtitle and the caption are words of the picture's own in fixed places.

## Not chosen

- A note whose ID names no object, placed by the flags of a node or a region's label.
  - One noun would hold two things that differ in all of these: how they are made · named · kept · placed.
  - A typo in a note's target would make a free note where the agent meant a note on an object.

## Consequences

The command line gains the noun `text`, and a note keeps its rule that it names its object.
