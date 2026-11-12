# 110. Built-in hues are color values, and each stylesheet draws them its own way

Decided: 2026-11-10

## The problem

A simple diagram should need no setting, and its common changes should come ready-made. Spacing, sizes, weights and shapes had presets, and color had only `emphasis`. An agent that marked a status made up a hex value, and that value stayed when the stylesheet changed, so `dark` could leave it wrong.

## The choice

- Every color attribute takes a hue as well as a hex value: `#red` · `#amber` · `#green` · `#blue` · `#purple` · `#gray`, as the owner chose on 2026-11-12.
  - It fits every object that takes a color, a mark included.
- Each built-in stylesheet draws a hue in shades that read on its own ground.
- The attribute decides the shade, so one name reads well wherever it goes.
  - `fill` takes the soft shade · `border` the middle one · `color` the strong one, each set against the ground.
- `print` draws the hues in color too, with borders a step stronger than `default`'s, as the owner chose on 2026-11-12.
- A hex value is drawn as written in every attribute and takes no shades.
- `emphasis` is a built-in style, marked as any other and by any number of objects.

## Not chosen

- Six built-in styles named by hue, such as `--style green`, the choice of 2026-11-10.
  - A mark takes no style, so it could not take a hue.
  - A style sets the fill, the border and the color at once, so a green fill could not go with a grey border.
- One color for each hue, with more names for its shades, such as `#green-light`.
  - Six names would grow to eighteen, and the agent would learn which shade suits which attribute.
- A grey for each hue on `print`.
  - Six greys cannot be told apart, so a legend that names a hue would not match the picture.
- Names by meaning, such as `good` · `warn` · `bad`.
  - `grafical` would decide what a color means, and that is the agent's to say in the legend.
- No color presets.
  - An agent would make up a hex value for every status.
- `#dark` as a seventh hue.
  - A hue reads on every ground, and a dark one cannot read on the ground of `dark`.
- A switch on a node for emphasis, with a cap of two nodes.
  - It is a second way to mark one style, and how much stands out is the agent's taste ("Curation stays with the agent").

## Consequences

A hue follows the stylesheet, and a hex value stays as written. A group drawn wholly in one hue takes three attributes, and one that sets only its fill keeps the grey of its border and its text. The legend explains a style, so an agent that wants a hue explained marks it through a style of its own ("The legend says only what the agent named"). A shell reads an unquoted `#` as the start of a comment and drops the rest of the line, so a hue is quoted as a hex value is.
