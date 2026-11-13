# F4: Look

```
F4: Look
├── F4.1: Title, subtitle and caption — the words around the picture
├── F4.2: Legend — a key for colors, shapes, lines, widths and marks
│   └── F4.2.1: A legend as a small diagram — entries, their layout and their samples
├── F4.3: Built-in stylesheets — the whole look from one name
│   ├── F4.3.1: Colors by hue — six hues drawn to read on each stylesheet
│   └── F4.3.2: A default look that needs no tuning — a picture worth keeping from an agent that sets no look
├── F4.4: A stylesheet of your own — colors, widths and type sizes
├── F4.5: Brand fonts — a team's own typeface
├── F4.6: Label text — breaks and alignment
│   └── F4.6.1: Bold and monospace — part of a label set apart
├── F4.7: Region labels — where any region's label sits
└── F4.8: Label looks — a label's background, border and color
```

The words and the look of the picture as a whole: its title, its legend and its stylesheet.

## F4.1: Title, subtitle and caption

The title names the picture, and two more texts tell a reader what they see.

- **Commands:** [`diagram`](../CLI.md#diagram)

- A diagram may leave its title out.
  - Today a file must hold a title, and `diagram --set` makes a file only with `--title`.
  - What stands at the top without a title, where the legend sits then and which command makes the file are not designed yet.
- The subtitle is one sentence under the title.
- The caption says what the diagram leaves out, such as "Not shown: Redis name cache".

- **Design:** [11. Looks are free, while shape and dash follow the type](../DESIGNS.md#11-looks-are-free-while-shape-and-dash-follow-the-type)
- **How it works:** [Placement: layers down the page](../specs/placement.md#layers-down-the-page)

**Stories:**

- An agent sets the title and says what the picture leaves out, to tell a reader what they see.

## F4.2: Legend

A key beside the title that says, in the agent's words, what the picture's colors, shapes, lines, widths and marks mean.

- **Commands:** [`legend`](../CLI.md#legend)

- An entry shows only when the agent names it and the picture draws it.
  - A diagram that names nothing draws no legend.
- `show --drawn` lists what the picture draws that an entry could explain, with its words or none.
- Marks with the same name share one entry.

- **Design:** [11. Looks are free, while shape and dash follow the type](../DESIGNS.md#11-looks-are-free-while-shape-and-dash-follow-the-type)
- **How it works:** [Text placement: the legend](../specs/labels.md#the-legend)
- **Why:**
  - [034. The legend says only what the agent named](../specs/decisions/034-the-legend-says-only-what-the-agent-named.md)

**Stories:**

- An agent explains a style or a mark in its own words, to let a reader decode the picture.
- An agent lays out a key to the colors of its nodes, to let a reader decode them.

### F4.2.1: A legend as a small diagram

A legend is a small diagram of its own, and a picture may have one or none.

- **Commands:**
  - [`legend`](../CLI.md#legend)
  - [`diagram`](../CLI.md#diagram)

- It may explain every look a reader could ask the meaning of:
  - the colors of a style, on a node · an edge · a group
  - the shape or the frame of a type, such as a cylinder or a dashed boundary
  - a line style · a width · a mark, as today
- An entry still needs the agent's words.
- The agent names an entry by the style or the type it explains, as it names them everywhere else.
  - A line's dash is explained through the type of edge that draws it.
- Each row shows its entries in the order the agent gave them, and the agent may move them.
  - Moving an entry the agent has not named is refused as `unknown-legend`.
- An entry may take a fill, a border and a color of its own for its sample and its words.
- Its entries run as a grid with one row for each kind, and the columns line up.
  - The kinds are lines · colors · shapes · marks.
  - The agent may choose rows that wrap across or one column down instead.
- Each sample is a small swatch beside the agent's words, drawn as what it explains:
  - a color as a swatch in the style's fill and border
  - a shape or a frame as the type's outline
  - a line as a short edge
- A sample shows only what its entry explains and never takes the look of the objects drawn.
  - A type's sample keeps the type's color when a style recolors its edges.
  - An entry's own look makes a sample match what is drawn.
- It sits beside the title with no frame, unless the agent chooses otherwise:
  - under the title and the subtitle, above the picture
  - under the picture, as a key after it
  - in a light frame of its own, in any place
- The agent states these choices on the whole diagram, as it states where the title sits.

- **Why:**
  - [034. The legend says only what the agent named](../specs/decisions/034-the-legend-says-only-what-the-agent-named.md)
  - [125. A legend is a grid beside the title unless the agent states otherwise](../specs/decisions/125-a-legend-is-a-grid-beside-the-title-unless-the-agent-states-otherwise.md)

## F4.3: Built-in stylesheets

A diagram takes its whole look from a stylesheet. `grafical` ships three, and a diagram that names none takes `default`.

- **Commands:**
  - [`diagram`](../CLI.md#diagram)
  - [`library`](../CLI.md#library)

- `default` draws grey lines and quiet fills on white.
- `dark` draws light lines on a dark ground.
- `print` draws greys with stronger edges, for paper.
- `grafical library` lists them, and `grafical library <word>` finds those whose name or look holds the word.
- They come with `grafical` wherever it is installed.
- Each holds ready styles and hues, so a simple diagram needs no value of its own:
  - `compact` makes the whole diagram tighter and `airy` roomier.
  - `emphasis` makes a node stand out.
  - Six hues such as `#red` are planned in [F4.3.1: Colors by hue](#f431-colors-by-hue).

- **Design:**
  - [11. Looks are free, while shape and dash follow the type](../DESIGNS.md#11-looks-are-free-while-shape-and-dash-follow-the-type)
  - [15. A simple diagram needs no setting](../DESIGNS.md#15-a-simple-diagram-needs-no-setting)
- **How it works:** [The theme: stylesheets](../specs/theme.md#stylesheets)
- **Why:**
  - [104. A stylesheet is a .grafical file, and the built-in ones form a library](../specs/decisions/104-a-stylesheet-is-a-grafical-file-and-the-built-in-ones-form-a-library.md)
  - [110. Built-in hues are color values, and each stylesheet draws them its own way](../specs/decisions/110-built-in-hues-are-color-values-and-each-stylesheet-draws-them-its-own-way.md)

**Stories:**

- An agent picks a built-in stylesheet, to give a diagram the look the user asks for in one word.
- An agent fills a node with `#red`, to show a status without choosing a color value.

### F4.3.1: Colors by hue

Every color of every object takes one of six hues in place of a hex value: `#red` · `#amber` · `#green` · `#blue` · `#purple` · `#gray`.

- Each stylesheet draws a hue in shades that read on its own ground, so `dark` keeps it readable.
- The attribute picks the shade: a fill takes the soft one · a border the middle one · a text or a line the strong one.
  - Soft and strong are set against the ground, so on `dark` a soft fill is a dark tint and a strong text is light.
- `print` draws the hues in color too, with borders a step stronger than `default`'s.
- A hex value is drawn as written and takes no shades.
- An agent names a hue and never makes up a value.

- **Why:** [110. Built-in hues are color values, and each stylesheet draws them its own way](../specs/decisions/110-built-in-hues-are-color-values-and-each-stylesheet-draws-them-its-own-way.md)

**Stories:**

- An agent fills a broken service with `#red`, to show its state on any stylesheet.

### F4.3.2: A default look that needs no tuning

A diagram whose agent sets no look still comes out worth keeping. A weak model sets none, so its picture looks as the defaults do.

- Today `default` draws every edge in one grey and every group in one fill, so nothing stands apart until the agent colors it.
- On 2026-11-12 the owner looked at four pictures of one diagram without knowing which was which, and ranked the two in a tuned look above the two in the default look.
- The tuned look differed in these:
  - each group in a hue of its own, with its stores a shade deeper
  - the edges of one type in a color of their own, with the edges to stores quieter
  - the one node every request passes in a dark fill
  - each label on a plate
  - a larger title
- The owner held on 2026-11-12 that these stay the agent's to set, with the hues of [F4.3.1: Colors by hue](#f431-colors-by-hue) ready-made.
- The default changes only its arrowheads, which the owner chose from a sheet of six rules: a thin edge's is 9 px long and 8 px wide in place of 7 and 6, and a thick edge's 11 and 10 in place of 9 and 8.

- **Stance:** [What does a weak model get?](../PHILOSOPHY.md#what-does-a-weak-model-get)
- **Design:** [15. A simple diagram needs no setting](../DESIGNS.md#15-a-simple-diagram-needs-no-setting)

**Stories:**

- A weak model states only nodes and edges, to get a picture a reader would keep.

## F4.4: A stylesheet of your own

A stylesheet of one's own is a `.grafical` file that starts from a built-in one and says only what it changes: the colors of any type of node or edge, the frames, the texts, the type sizes and the edge widths. A diagram names it by its path, which may lie anywhere.

- **Commands:**
  - [`diagram`](../CLI.md#diagram)
  - [`library`](../CLI.md#library)

- It opens with a `<stylesheet>` block whose `base` names the built-in one it starts from, `default` when left out.
- `<type>` blocks set the look of each part of the picture and of each type of node and edge.
  - `<type> diagram` also holds the diagram's margins · `row-gap` · `column-gap`.
- A `<style>` of its own is a look a diagram may mark, and it comes before the diagram's own styles.
- `<weight>` blocks set `thin` and `thick` and add levels such as `critical`.
- Larger type changes the layout, and text that no longer fits is refused as `overflow`.
- An unknown block, an unknown attribute or a wrong value is refused as `bad-stylesheet` with its line.
- Only a dashed type of edge takes a dash.
- A stylesheet that is missing fails every command that reads the diagram with `style-not-found`.
- `library --help` lists every block and attribute with an example.

- **Design:**
  - [10. What `grafical` cannot fully read, it refuses](../DESIGNS.md#10-what-grafical-cannot-fully-read-it-refuses)
  - [11. Looks are free, while shape and dash follow the type](../DESIGNS.md#11-looks-are-free-while-shape-and-dash-follow-the-type)
- **How it works:**
  - [The theme: stylesheets](../specs/theme.md#stylesheets)
  - [The .grafical file](../specs/grafical-file.md)
- **Why:** [104. A stylesheet is a .grafical file, and the built-in ones form a library](../specs/decisions/104-a-stylesheet-is-a-grafical-file-and-the-built-in-ones-form-a-library.md)

**Stories:**

- An engineer writes a stylesheet, to set the look of many diagrams at once.

## F4.5: Brand fonts

A team's own typeface in the picture.

- **Design:**
  - [9. The same file gives the same picture on any machine](../DESIGNS.md#9-the-same-file-gives-the-same-picture-on-any-machine)
  - [11. Looks are free, while shape and dash follow the type](../DESIGNS.md#11-looks-are-free-while-shape-and-dash-follow-the-type)

**Stories:**

- A team draws in its own typeface, to put its brand on the pictures.

## F4.6: Label text

An agent may set where a text breaks and how its lines line up. A text the agent leaves alone wraps where `grafical` wraps it and keeps the alignment of its kind.

- **Commands:**
  - [`label`](../CLI.md#label)
  - [`note`](../CLI.md#note)

- These may hold a line break: the label of a node · an edge · a lane · a sublabel · a note · a subtitle.
- A break is a real line break or `\n`, and `grafical` keeps it.
- These are one line: a diagram's title · the label of a group · a layer · a wall.
  - A break in one is refused as `missing-glyph`.
- `label --set --align` takes the ID of one of these: a node · an edge · a wall · a lane.
- In a node left and right mean the sides of the room for its text, and its sublabel follows its label.
- On an edge, it lines up the lines of a label of two or more lines.
- `note --set --align` names a note by what it is about, since a note has no ID of its own.
- A note starts left aligned, and a footnote cannot be aligned.
- A label that no longer fits is refused as before.

- **Design:** [11. Looks are free, while shape and dash follow the type](../DESIGNS.md#11-looks-are-free-while-shape-and-dash-follow-the-type)
- **Why:** [067. An agent sets a label's breaks and its alignment](../specs/decisions/067-an-agent-sets-a-label-s-breaks-and-its-alignment.md)

**Stories:**

- An agent breaks a label by its sense, to keep two words together.
- An agent aligns the text of a note left, to make a list read well.
- An agent sets a topic's name in monospace, to show it is a name in code.

### F4.6.1: Bold and monospace

Part of a label may be bold or monospace, such as the name of a field or a command.

## F4.7: Region labels

A diagram, a group, a layer, a lane and a column are all regions, and each places its label the same way.

- **Commands:**
  - [`label`](../CLI.md#label)
  - [`diagram`](../CLI.md#diagram)

- `label --set` places the label of a region, and `diagram --set` places the title.
- A fraction runs from 0 to 1 along the side: 0 at its start, 0.5 at its middle and 1 at its end.
- The label's own point at that fraction meets the side's, so it never runs past the side.
- A subtitle or a sublabel follows its label.
- A label that would overlap anything is refused.
- The side is `top` and the place `inside` unless the agent states them.
- A title stops short of the legend, and at `bottom` it sits below the footnote.
- A layer's and a lane's label run along their head, so they take a fraction and no side.
- A column's heading runs along its column and takes a fraction too.
- A bar's label with an edge through its place is refused as `label-blocked`.
- Without a fraction, the engine seats the label.

- **Why:** [084. A region's label sits at a fraction of a side](../specs/decisions/084-a-region-s-label-sits-at-a-fraction-of-a-side.md)

**Stories:**

- An agent centres a title, to match the look of the page it sits on.
- An agent moves a group's label along its side, to clear an edge.

## F4.8: Label looks

A label may mark styles, as any object does.

- **Commands:** [`label`](../CLI.md#label)

- `label --set --style` takes the ID of an edge with a label, and names styles as other objects do.
- Only an edge's label has a patch of its own, and any other label takes the style of its object.
- The label's patch takes the style's `fill` and `border`.
- The label's text takes the style's `color`.
- A label that marks no style has a patch in the color behind it.
- Colors and a border width set on the label itself beat every style the label marks.

- **Design:** [11. Looks are free, while shape and dash follow the type](../DESIGNS.md#11-looks-are-free-while-shape-and-dash-follow-the-type)
- **Why:**
  - [089. An object names the styles it uses](../specs/decisions/089-an-object-names-the-styles-it-uses.md)
  - [109. Every attribute of a style may be set on the object itself](../specs/decisions/109-every-attribute-of-a-style-may-be-set-on-the-object-itself.md)
  - [111. An attribute means the same on every object it fits](../specs/decisions/111-an-attribute-means-the-same-on-every-object-it-fits.md)

**Stories:**

- An agent gives a label a background, to make one edge's meaning stand out.
