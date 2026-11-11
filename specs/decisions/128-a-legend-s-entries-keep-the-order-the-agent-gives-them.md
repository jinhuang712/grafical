# 128. A legend's entries keep the order the agent gives them

Decided: 2026-11-11

## The problem

The engine ordered the legend: line styles in a fixed order, widths from the thinnest and marks as the nodes met them. A key of colors such as "Works", "Broken" and "Fixed" has an order of its own, and a fixed order by name would read "Broken", "Fixed", "Works". The agent states every order ("The agent states every order").

## The choice

The owner chose on 2026-11-11.

- Each row of the legend shows its entries in the order the agent gave them.
  - An entry takes its place when the agent first names it.
  - `legend --move` puts entries in another order, as `--move` does on every noun.
- The file keeps the entries in that order, and a style or a type is written as a reference such as `@broken`.
  - A file that names a missing one is refused.
  - "A legend entry may take a look of its own" sets the blocks that hold them.
- The row of lines shows the types of edge before the widths.

## Not chosen

- An order by name, as the legend ran before.
  - It breaks an order the agent means, such as a status from good to bad.
- One list of every entry, each named as a string such as `"style:works"`.
  - A string is not checked as a reference is.

## Consequences

Widths are no longer sorted from the thinnest. `diff` writes the entries in their order so that a replay keeps it.
