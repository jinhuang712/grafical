# 111. An attribute means the same on every object it fits

Decided: 2026-11-10

## The problem

Once every attribute of a style could be set on the object itself, each object had to say which ones it takes. A style drew only some of them on some objects: a node's `color` was not drawn, a lane drew no border of its own, and a lane's or a column's margins went to their layers or nodes while a group's gave room outside its frame. An agent would have had to learn each object's exceptions.

## The choice

- `fill` · `border` · `border-width` are the inside and the outline of a node · a group · a lane · a layer that is drawn · an edge's label.
- `color` is the object's ink: the text of a node · of a group's title · of a lane's label · of a layer's label · of an edge's label, and an edge's line.
  - A node's sublabel and a group's sublabel follow it, so light text reads on a dark fill.
- A text mark takes `fill` and `border` for its plate and `color` for its text in place of `bg` and `fg`, as the owner chose on 2026-11-12.
  - Its colors take a hex value as every other object's do and no name, as the owner chose the same day.
- A margin is room outside the object's own box on that side, added to what separates it from its neighbour there.
  - Every node and region takes all four sides.
  - The side of the canvas is a neighbour, and so is the header of lanes that run as layers.
  - No margin reaches what lies inside its object.
- `row-gap` and `column-gap` belong to the diagram.
- `shape` takes one set of words on every object: `box` · `round` · `pill`.
- A `border-width` of 0 draws no border on every object that takes one, as it does in CSS.
- A value set on the object and the same value from a style draw the same picture.

## Not chosen

- Only what a style happened to draw.
  - Each object would carry exceptions an agent has to learn.
- A region's margins that reach its members, as a lane's and a column's did.
  - One attribute would mean two things.
- Only the sides where a region has an edge of its own, without a layer's left and right or a column's top and bottom.
  - Those sides would be exceptions of their own.
- A sublabel that keeps its type's grey.
  - It cannot be read on a dark fill.
- A mark's own words for its shapes and its colors: `square` · `rounded` · `bg` · `fg`.
  - An agent would learn which object takes which word.
- Color names on a mark alone, such as `red` and `dark`.
  - `red` would be a fixed hex on a mark and a style drawn by its stylesheet on every other object.
- A mark that marks the hue styles.
  - A mark takes no style, and the owner chose a hex value over one on 2026-11-12.
- A word such as `none` for a border's color.
  - It adds a value to every color where a width already says it.

## Consequences

The columns are shared by every layer, so a layer's left margin moves its first column in every layer, as a node's margin widens its column, and one layer cannot be indented alone until a node may sit off its cell. At the canvas side a margin is room beyond the diagram's own, and content already further in has that room already. A mark's color stays as written when the stylesheet changes, as any hex value does.
