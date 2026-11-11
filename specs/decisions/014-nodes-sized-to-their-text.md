# 014. Nodes sized to their text

Decided: 2026-10-11

## The problem

An agent should not size nodes in pixels, yet every label must fit its node. Text overflow was the most common reason grafical refused a weak model's first draft, and the fix it suggested was to remove the node and add it again larger.

## The choice

- A node given no size is fitted to its text: it is medium when its text fits a medium node and large when it does not.
  - Such a node overflows only when its text does not fit the largest size either ("Defects owned by who can fix them").
- The file stores no size for it, so the size follows the text on every layout: a rename that shortens the label shrinks the node again.
- A diagram can turn fitting off, and the switch is a fact in the file, because the file alone decides the picture.
- Every plain node of a layer is drawn as tall as the layer's tallest, so that the tops of a layer line up.
  - A node with a height multiple keeps its own height ("A node's width and height take a multiple of its size").

## Not chosen

- Fitting short text to the small size.
  - Nodes of three widths in one layer look uneven.
- Storing the chosen size in the file.
  - A later rename could then not shrink the node, and the file would hold a value the engine derived.
- A setting outside the diagram file, such as a user config.
  - The same file would then draw differently on two machines.
- Each node as tall as its own text.
  - Five of six judge verdicts on one brief named a node taller than its neighbours.

## Consequences

A rename can change a node's size and with it the width of its column. Text that fits no size is refused as `overflow`.
