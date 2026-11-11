# 115. A step's badge is an object of its own on its edge

Decided: 2026-11-11

## The problem

A step's number was drawn as a thin grey ring in its edge type's color, even on an edge with a color of its own. The owner found it ugly, and an agent had no way to change how it looks.

## The choice

- The badge is an object of its own, named by its edge's ID as a label is.
  - Its value stays the edge's `--number`, and `badge --set` changes only how it looks.
  - It takes `--set` alone, as a label does.
- It takes the line's color and width unless it sets its own.
  - By default it is a solid `pill` in the line's color with a white or dark number, whichever reads better.
  - `--hollow on` fills it with the canvas's color and draws its outline and number in the line's color.
- It takes these flags: `--shape` · `--hollow` · `--fill` · `--border` · `--border-width` · `--color` · `--style`.
  - A style may hold `shape` and `hollow`, which fit a badge alone.
- The number sits optically centred, at half a digit's height and with a correction for the narrow `1`.

## Not chosen

- Two attributes on the edge, `number-shape` and `number-fill`.
  - The owner holds that a badge is an object with a look of its own.
- The name `number`.
  - It reads oddly as a noun.
- The name `tag` or `marker`.
  - Tags are not planned, and `marker` is one letter off `mark`.
- The value moved into the badge, as `badge --set pay --value 3`.
  - An edge with its number would take two commands.
- A hollow badge through a fill of `none`.
  - Every color would gain a value where one switch says it.
- A fixed outline of 1.5 px.
  - The owner chose that a badge follows its line's width as well as its color.

## Consequences

A badge with two digits is wider than 18 px, so the label beside it makes room. The stylesheet holds a badge's default look, as it holds every other. A thick line draws a thick outline on a hollow badge, which `--border-width` changes. The word badge now names this object alone, so the colored back of a text mark is its plate.
