# 109. Every attribute of a style may be set on the object itself

Decided: 2026-11-10

## The problem

A node's colors came with its type, which also sets its shape, so a "fixed" node had to be a cylinder only for its color. An edge's color came from the theme, so a failure path could only be drawn thicker, and every group drew alike. Styles then gave every object a look, the room around it and a node's size, but coloring or widening one node took two commands: a style, then its mark.

## The choice

- Every attribute a style holds may also be set on an object it fits, with a flag of the same name ("An attribute means the same on every object it fits").
  - That holds for a node · an edge · a group · a lane · a layer · a label · a badge · a text · a legend entry.
- A look comes from the first of these that holds it: the object · its styles · what it follows with `like` · its type · the stylesheet.
- `-` gives the attribute back to the styles.
- Each way serves its own situation ("One shortest way for each situation"):
  - One object: set it on the object.
  - Many objects or a look a team shares: a style.

## Not chosen

- More types, one for each color.
  - A type says what a node is and not how it looks.
- One color for all edges and one look for all groups.
  - A legend can say what a color means, and looks may take any value.
- Styles only.
  - One colored node took two commands.
- The object only.
  - A team could not change one look in one place.
- Both ways for sizes only.
  - An agent would have to remember which attributes take which way.

## Consequences

Every noun's `--set` takes the flags of the style attributes that fit it, so its help grows. A color written as a hex value stays when the stylesheet changes, so `dark` may leave it wrong ("Built-in styles name colors by hue, and each stylesheet draws them its own way"). A dark fill can hide dark text and a fill under a node can hide what the node's colors say, and `grafical` does not judge that.
