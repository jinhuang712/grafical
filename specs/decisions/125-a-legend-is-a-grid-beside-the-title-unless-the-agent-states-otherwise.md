# 125. A legend is a grid beside the title unless the agent states otherwise

Decided: 2026-11-11

## The problem

Once the legend explains colors and shapes too ("The legend says only what the agent named"), seven entries ran in four ragged rows beside the title and pushed the subtitle 66 px down. A pale look that reads on a large frame nearly vanished in a small sample. The owner chose each part of the form on 2026-11-11 from drawings of one picture.

## The choice

- **How it runs.** By default the legend is a grid with one row for each kind of entry, and its columns line up.
  - The kinds are lines · colors · shapes · marks.
  - The agent may run it across in rows that wrap, or down in one column.
- **Where it sits.** By default it sits with no frame beside the title, in the corner the title leaves empty.
  - The agent may put it under the title or under the picture.
  - The agent may draw it in a light frame in any place.
- **A sample** is a small swatch beside the agent's words, and every swatch has one height.
  - A color's swatch takes the style's fill and border.
  - A shape's swatch is the type's outline in the type's own look.
  - A line's swatch is a short edge with its arrowhead.
- **One entry may take a look of its own**: `fill` · `border` · `border-width` · `color` ("Every attribute of a style may be set on the object itself").
  - The file holds one `<legend>` block for each entry.
- The agent states the form and the place on the whole diagram, as it states where the title sits.

## Not chosen

- Across as the default.
  - Its rows mix the kinds and end ragged.
- Rows by kind with no columns lined up.
  - The owner found them messy.
- One place and one look only.
  - The owner allowed three places and both looks.
- A frame by default.
  - A reader may take a framed legend for one more group.
- A small copy of each object as its sample.
  - The corner grew heavy.
- Dots for colors.
  - A dot takes the border's color while a node shows its pale fill.
- The words inside the swatch.
  - The owner found the swatch beside its words more comfortable.
- One strength for every sample set in the stylesheet.
  - Lines and swatches would change with the one pale frame that needed it.
- Tuning a sample only through its type's look.
  - The frames in the picture would change with their sample.

## Consequences

A legend of several kinds is wider than a row, so the picture may widen to hold the title and the legend: a picture of seven entries grew from 552 px to 648 px. Under the title the same legend moves the picture down, and under the picture it makes the picture taller. A column as wide as its widest entry leaves a gap beside a narrow one.
