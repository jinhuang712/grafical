# 125. A legend runs as a grid by kind unless the agent chooses across or down

Decided: 2026-11-11

## The problem

The legend ran in rows that wrap to the right of the title. Once it explains colors and shapes too ("The legend may explain a style's colors and a type's shape"), seven entries ran in four ragged rows and pushed the subtitle 66 px down, and a reader had to scan every row to find the colors.

## The choice

The owner chose on 2026-11-11 from three drawings of one picture with seven entries: across · down · a grid.

- By default the legend runs as a grid with one row for each kind of entry, and its columns line up.
  - The kinds are lines · colors · shapes · marks, in that order.
  - A legend of one kind is one row, as the legend ran before.
- The agent may choose instead:
  - across, in rows that wrap as the legend ran before
  - down, in one column
- The agent states its choice on the whole diagram, as it states where the title sits.
- Where the legend sits is decided apart.

## Not chosen

- The grid and down only, since the grid draws a legend of one kind as across does.
  - The owner allowed all three.
- Across as the default.
  - Its rows mix the kinds and end ragged.
- Rows by kind that flow, with no columns lined up.
  - The owner found them messy on 2026-11-11, from the same four designs drawn both ways.

## Consequences

A legend with several kinds is wider than before, so the picture may widen to hold the title and the legend. A column as wide as its widest entry leaves a gap beside a narrow one, such as a short color in a column with a long shape. The legend gains a fact that applies to it as a whole, while `legend --set` today names only entries.
