# 124. A legend entry is named by the style or the type it explains

Decided: 2026-11-11

## The problem

A legend entry was named `style:<line>` for the dash of a line, while a style is a named look everywhere else. Once the legend explains a style's colors and a type's shape ("The legend may explain a style's colors and a type's shape"), one prefix would name two things.

## The choice

The owner chose on 2026-11-11 to name an entry by what the agent named.

- An entry is `style:<style>` · `type:<type>` · `weight:<level>` · `mark:<text>`.
  - `style:` names a style and never a line's dash.
  - `type:` names a type of node · edge · group, built in or the diagram's own.
- A line's dash is explained through the type of edge that draws it, such as `type:async`.

## Not chosen

- `style:` kept for the dash, with `look:` for a style.
  - `style` would mean two things.
  - A dashed line would have two names, `style:dashed` and `type:async`.

## Consequences

Two types drawn with the same dash, such as `call` and `data`, take two entries with the same sample. A file that names a dash in its legend today is rewritten, and no old form is kept before the first release.
