# 147. The model judges a diagram by its own file and is handed what lies outside it

Decided: 2026-11-20

## The problem

The model read the looks and the layout to check a diagram, in 13 imports against the order of the layers ("The parts of src are layers, and a part reads only the parts under it"). It took the weight levels of a diagram's stylesheet from a table inside the looks, which a part above it had to fill first, and nothing in its own signature said so. After each operation it called the layout to learn whether alignments, groups and steps could hold.

## The choice

- The model judges what the diagram's own file can say: ids, references, the form and range of a value, and what an operation changes.
- What a file's form fixes lies in the model, and the looks read it there: the range of a width, the form of a level's name, the suffix of a stylesheet, and which types of node have a left slot for a mark.
- What lies outside the file is handed to the model by the part that runs a write:
  - the names of the built-in stylesheets;
  - the weight levels and style names of a stylesheet, asked for by its name, since one write may change the stylesheet;
  - the diagram with every node placed by steps in its layer;
  - the checks only the layout can make, which the model runs after its own.
- No answer changes: a refusal keeps its code, its words, its detail and its place among the others.

## Not chosen

- The part above running the layout's checks after the model: several operations in one call each need their own index, their stage and the stop at the first one refused, and only the model's loop holds them.
- The model working out where a node placed by steps lands: its layer follows from its steps, but where it stands in the layer only the column grid says, and the rules of walls, edge ends and lanes read that order.
- The rules that read that order moved above the model: they stand in one list with the model's other rules, and moving them would change the order of problems in an answer.

## Consequences

The model imports no part above it, and the list of imports against the order is empty. It still runs the layout's checks it is handed, so one write places the nodes by steps and builds the column grid more than once, as before. A level or a stylesheet is found by a name its list holds and never by a word every object answers to: `--weight constructor` was written and is refused now, and a stylesheet named so made `grafical` throw.
