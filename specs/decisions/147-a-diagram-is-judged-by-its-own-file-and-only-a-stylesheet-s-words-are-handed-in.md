# 147. A diagram is judged by its own file, and only a stylesheet's words are handed in

Decided: 2026-11-20

## The problem

The code that applies an operation read the looks and the layout to check a diagram, in 13 imports against the order of the layers ("The parts of src are layers, and a part reads only the parts under it"). It took the weight levels of a diagram's stylesheet from a table inside the looks, which a part above it had to fill first, and nothing in its own signature said so. After each operation it called the layout to learn whether alignments, groups and steps could hold.

## The choice

- What the diagram's own file can say is judged with nothing handed in: ids · references · the form and range of a value · what an operation changes.
  - Whether alignments, groups and steps can hold is among it, since the column grid reads only the facts of the file and lies with the objects.
- What a file's form fixes lies in the objects, and the looks read it there: the range of a width · the form of a level's name · the suffix of a stylesheet.
- What another file says is handed in by the part that runs a command:
  - the names of the built-in stylesheets;
  - the weight levels and style names of a stylesheet, asked for by its name, since one write may change the stylesheet.
- No answer changes: a refusal keeps its code, its words, its detail and its place among the others.

## Not chosen

- The checks of alignments, groups and steps handed in as functions of the layout.
  - Built on 2026-11-20 and taken back the same day: the column grid and the placing by steps import only the objects, so they were moved to them.
- The part above running those checks after the operations.
  - Several operations in one call each need their own index, their stage and the stop at the first one refused, and only the loop of the operations holds them.

## Consequences

The operations import no part above them, and the list of imports against the order is empty. Which nodes have a slot for a mark left of their text was a list of types in the objects until 2026-11-26, and the shape says it since ("The code is cut by five concepts: element, shape, class, theme and layout"). One write still places the nodes by steps and builds the column grid more than once. A level or a stylesheet is found by a name its list holds and never by a word every object answers to: `--weight constructor` was written and is refused now, and a stylesheet named so made `grafical` throw.
