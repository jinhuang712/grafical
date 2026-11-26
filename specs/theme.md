# The theme

The theme holds every value of the look by role, read from a stylesheet, and the rule of which value of a look wins for an object. The outline of each shape lies in `src/shapes/`, so that the layout, the checker and the renderer ask one place and agree, and the fixed sizes the layout works with lie in the layout. The theme lives in `src/theme/`.

```text
presets/default.grafical ──> dark.grafical, print.grafical (each a base and what it changes)
        │
        ▼
  a stylesheet of the agent's ── checked, then laid over its base ──> the diagram's look
                                                                       ├── type sizes ──> layout
                                                                       └── paint ──────> renderer
node outlines (src/shapes/) and fixed sizes (src/layout/base/sizes.ts) ──> layout, checker, renderer
```

## Stylesheets

A stylesheet is a `.grafical` file. It opens with one `<stylesheet>` block that holds `format`, an optional `base` and, for a built-in one, `about`. Each block after it sets values of the look: `<type>` blocks for the diagram, the title and other texts, groups, the dash of a boundary, bands, lanes, nodes and each type of node, edges and each type of edge, `<style>` blocks a diagram may mark, and `<weight>` blocks for `thin`, `thick`, `heavy` and any other level. `<type> diagram` also holds the diagram's four margins, `row-gap` and `column-gap`. A built-in stylesheet declares each type by a `<type>` block that says what it is a type of with `base`, as a type of the diagram's own does: `base: @node` with its `shape`, `base: @edge`, or `base: @group`. A type of edge that draws no arrowhead says `head: off`. So the types of node, of edge and of group are data of the theme and no list in the code. A stylesheet of the agent's sets the paint of those types: it adds no type, writes no `base`, `shape` or `head`, and may set a `radius` on any type of node. A table in `src/theme/stylesheet.ts` maps each attribute to the value it sets, and nothing else is accepted: an unknown block, an unknown attribute or a wrong value is refused as `bad-stylesheet`.

The built-in stylesheets live in `src/theme/presets/` and ship with the package. `default` says every value and no value of a look is written in the code. Its styles `compact` and `airy` make a diagram tighter or roomier, its style `emphasis` makes an object stand out, and a stylesheet's styles come before the diagram's own. It will draw the hues `#red` · `#amber` · `#green` · `#blue` · `#purple` · `#gray` that any color takes, each in a soft, a middle and a strong shade for a fill, a border and a text or a line. `dark` and `print` will draw each hue in shades that read on their own ground, and `print` keeps them in color with stronger borders. `dark` and `print` name `default` as their base and say what differs. A stylesheet of the agent's starts from `default`, or from the built-in one it names, and says only what it changes.

The layout reads its type sizes from the result, so a stylesheet with larger type changes the layout as well as the colors.

## Fixed sizes and outlines

The sizes of nodes by size step lie with the shapes. The steps a gutter grows by, the 12 px between tracks and the distances the router keeps are constants of the layout, in `src/layout/base/sizes.ts`. No stylesheet changes any of them. Spacing comes from the stylesheet, the styles an object marks and the object itself. The node sizes and the spacing are multiples of 4 px, and the widths of plain nodes, decision diamonds and dots multiples of 8, so that their centres and sides stay on the 4 px grid.

A node's type decides the shape drawn inside its node, and the shape says the rest: how much room its text has, where the text sits, and where an edge that ends at its side meets the outline. A shape is one file and names no type. A type is read as one chain: its shape, the radius of its corners, its dash and whether it draws an arrowhead come from the nearest type of the chain that states them, from the diagram's own types to the built-in type of the theme. A type of the diagram's own may name another shape than the built-in type it starts from, and its node is drawn in that shape with the paint and the dash of its chain. A box's corners take the radius of its chain, or the theme's node radius where none states one, so `state` is a box with a larger radius. A type's look is read apart, since it ranks below `like` and the styles. The outline follows the node's box, so a multiple of its width or height stretches it, while a box's corners and a cylinder's lid keep the theme's fixed sizes. A dot or a small diamond has one size, and its label is not drawn.

## Edge weights

An edge's weight is a level or a width from 0.5 to 8 px. `thin`, `thick` and `heavy` are the `<weight>` blocks of `default`, each with its arrowhead, and any other level is a `<weight>` block a stylesheet may add. A level the stylesheet lacks is refused as `unknown-weight`, once the stylesheet is loaded.

The arrowhead grows with the width, from the thin edge's size to the main path's. An edge thinner than thin keeps the thin arrowhead.

## Decisions

- [104. A stylesheet is a .grafical file, and the built-in ones form a library](decisions/104-a-stylesheet-is-a-grafical-file-and-the-built-in-ones-form-a-library.md)
- [026. Edge weights](decisions/026-edge-weights.md)
- [106. Styles set spacing as CSS does, and a later style wins](decisions/106-styles-set-spacing-as-css-does-and-a-later-style-wins.md)
- [110. Built-in hues are color values, and each stylesheet draws them its own way](decisions/110-built-in-hues-are-color-values-and-each-stylesheet-draws-them-its-own-way.md)
- [151. The file and the model in the code are one thing in two forms](decisions/151-the-file-and-the-model-in-the-code-are-one-thing-in-two-forms.md)
