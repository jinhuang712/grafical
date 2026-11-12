# 039. Step badges ride the edge

Decided: 2026-10-16

## The problem

A flow in steps needs each step numbered, and the owner asked for "a small badge on the line". The first badge was a thin grey ring in its edge type's color, which the owner found ugly, and an agent had no way to change how it looks.

## The choice

- **The number is the agent's fact.** A step is a whole number from 1 to 99 on an edge.
  - `grafical` draws it and never numbers, renumbers or checks the order.
  - Two edges may share a number, and numbers may skip.
- **The badge rides the edge** on the run that carries the edge's label, and the router finds its seat as it finds a label's.
  - A numbered edge keeps a port of its own, since a badge on a shared trunk could not say whose step it is ("Fan-outs of three bundle").
  - A badge that touches anything is the engine's defect `step-collision`.
- **The badge is an object of its own**, named by its edge's ID as a label is.
  - Its value stays the edge's number, and the badge holds only how it looks.
  - By default it is a solid pill in its line's color and width, and it may be hollow.
  - It takes a look of its own as other objects do ("Every attribute of a style may be set on the object itself").
- A footnote's number is a filled circle beside what it is about, so a reader tells the two apart ("Notes as callouts or footnotes").

## Not chosen

- The number as text before the label, as in Structurizr and PlantUML.
  - It does not stand out from the words, and an edge with no label would need one only for its number.
- A badge beside the edge.
  - It reads like a footnote's number, and in a crowded gutter like the next edge's.
- A badge at the edge's start by its port.
  - The badges of neighbouring edges would touch.
- Numbers the engine chooses, such as creation order.
  - The engine never chooses a fact.
- Leaving a badge off where it finds no room.
  - It would drop a fact the agent stated.
- Numbers past 99 or text such as "2a".
  - Either needs a wider badge for a rare need.
- The badge's look as attributes of the edge.
  - The owner holds that a badge is an object with a look of its own.
- The value moved into the badge.
  - An edge with its number would take two commands.

## Consequences

A numbered edge keeps its own port, and its label stands a little further from the edge, so a picture with numbers grows a little taller: 10.1% over the saved drafts with every edge numbered. The word badge names this object alone, so the colored back of a text mark is its plate.
