# 129. A legend entry may take a look of its own

Decided: 2026-11-11

## The problem

A sample is drawn in the look of what it explains ("A legend sample is a small swatch beside the agent's words"). A pale look that reads on a large frame, such as a boundary's grey dash, nearly vanishes at 20 × 14. A built-in type's look cannot be changed in a diagram, and a type or a stylesheet of the agent's own would change the frames in the picture too.

## The choice

The owner chose on 2026-11-11 to keep the samples as they are drawn and to let the agent tune one entry.

- A legend entry takes `--fill` · `--border` · `--border-width` · `--color` as every object that fits them does ("Every attribute of a style may be set on the object itself").
  - `fill` and `border` paint its sample, and `border` is the line of a sample that is a line.
  - `color` paints its words.
- The file holds one `<legend>` block for each entry, as it holds one for each note and each mark.
  - The block names what it explains with `names`, a reference for a type or a style and a string for a weight or a mark.
  - Its words are `text`, and its looks follow as attributes.
  - The blocks run in the order the agent gave, which "A legend's entries keep the order the agent gives them" sets.

## Not chosen

- One strength for every sample, set in the stylesheet's `<type> legend`.
  - Lines and swatches would change with the pale frame that needed it.
- Only through the type's look.
  - The frames in the picture would change with their sample.
- The lists of each sort kept, with looks after the words on a line.
  - A line would need a syntax of its own that no other block uses.

## Consequences

An entry with no look of its own is drawn as before. The lists of each sort, built the same day, give way to blocks, and a file that holds them is rewritten with no old form kept before the first release.
