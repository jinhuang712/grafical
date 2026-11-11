# 123. The legend may explain a style's colors and a type's shape

Decided: 2026-11-11

## The problem

The legend explains line styles, widths and marks. A picture whose node colors mean a status, or whose dashed frame means a system run by others, leaves its reader to guess. Four decisions already name the legend as the place where such a meaning is said: "An edge may take a color of its own", "A type may choose its shape", "Built-in styles name colors by hue, and each stylesheet draws them its own way" and "A group takes a type, and `boundary` draws a dashed frame". An agent that wanted a key of colors drew a group of plain nodes, and each of them brought `lonely-node`.

## The choice

The owner chose on 2026-11-11 from three drawings of one picture: the legend as built · with colors · with colors and shapes.

- The legend may explain every look a reader could ask the meaning of:
  - the colors of a style, on a node · an edge · a group
  - the shape or the frame of a type, such as a cylinder or a dashed boundary
  - a line style · a width · a mark, as before
- An entry still needs the agent's words ("The legend says only what the agent named").
- How entries are named, how they run and how each sample is drawn are decided apart.

## Not chosen

- The legend as built.
  - Colors take any value, and nothing could say what one means.
- Colors without shapes.
  - A type may choose its own shape and a boundary means what the agent says, so a reader would still guess.

## Consequences

A legend may hold many more entries, so how they run and wrap matters more. An entry named `style:` today means the dash of a line, while a style is a named look everywhere else, so the entries need names that do not collide.
