# The .grafical file

**Status:** built, except for a style's `weight` and for two rules of the form the code does not keep yet. The blocks of nodes and of layers follow their places, and a node and an edge write their default type.

A `.grafical` file holds one diagram as objects with attributes and relations. `grafical` is its only writer, and a model reads it through `show`, so the file is shaped for people in a diff and for git. It sits between pseudocode, a structural language, a script, CSS, YAML, JSON and LaTeX, and it takes no control flow, variables or macros.

```text
<diagram>                      the root: title, global looks
  <type> <style>               what things may look like
  <layer> <group> <lane>
  <column> <wall>              the regions
  <order>                      the order inside a region
  <node> <edge>                the parts and what connects them
  <label> <mark> <note>        what sits on them
  <text>                       the picture's own words
  <legend>                     the key
```

## What the file must do

| Property | What it asks |
|---|---|
| Easy to search | `show` with an ID gives an object and what refers to it |
| Easy to parse | a line at a time |
| Local changes | one change touches few lines |
| A good diff | a reader sees what changed |
| Rich facts | it holds attributes, looks and relations |
| One spelling | one set of facts gives one set of bytes |
| Stable order | a new object leaves the others alone |
| Any text | Chinese and emoji, colons and line breaks need no care |
| Strict | an unknown field is refused |
| Only grows | after the first release, a field is added and never changed |
| Merges | two branches that change different objects merge in git |

## The form

```text
<node> orders {
  text: "Orders"
  layer: @app
  style: @danger @highlighted
}
```

- An object is a block in braces, and it opens with its sort in angle brackets.
- A block has one attribute on each line, in a fixed order for its sort.
- An order's items and a wall's sides take one item on each line.
- An attribute that holds its default is left out, since defaults are the model's edge.
  - So a node of the type `service` and an edge of the type `call` write no `type`.
- Length is no concern.

| Value | Written | Example |
|---|---|---|
| A reference | `@` and an ID | `@orders` |
| Text | in double quotes | `"Orders DB"` |
| A color | `#` and hex digits | `#c00` |
| A number | plain | `1.5` |
| A word of a fixed list | plain | `thick` |

`@` marks a reference and angle brackets mark a sort, so neither can meet an ID and no word is reserved. An ID may be any word, even `node`. An `@` that names no object is refused.

## The order of the file

Blocks run in this order, and blocks of one sort run in the order they were made. A block never moves: a new object's block goes after the last of its sort, and a move changes attributes and an `<order>` alone.

```text
diagram  type  style  layer  group  lane  column  wall
order  node  edge  label  mark  note  text  legend
```

## Types and objects

A type says what a sort of thing looks like, and an object says which one it is and where it sits.

- A type may inherit from another with `base`.
- A type is for one sort of object: a node · an edge · a group.
- A built-in type is named as any other: `@service` · `@call` · `@boundary`.
- A change to a type changes every object of that type.
- An object may override what its type holds, except its shape.
- A value of a type comes from the nearest type of its chain that states it, down to the built-in type.
- A type that names a shape keeps the fill, the border and the dash of the built-in type it starts from.
- A type takes only the attributes the types of its sort take, and a file with another is refused.

The built-in node types:

| Type | Drawn as |
|---|---|
| `service` | `box` |
| `store` | `cylinder` |
| `queue` | a tinted `box` |
| `external` | a dashed `box` |
| `actor` | `pill` |
| `state` | a `box` with round corners |
| `terminal` | a tinted `pill` |
| `decision` | `diamond` |
| `choice` | `small-diamond` |
| `initial` | `dot` |
| `final` | `ring` |

The built-in edge types:

| Type | Means | Drawn as |
|---|---|---|
| `call` | a call | solid with an arrowhead |
| `data` | a data read | solid with an arrowhead |
| `async` | a message through a queue | dashed with an arrowhead |
| `optional` | a call that happens only sometimes | dotted with an arrowhead |
| `link` | related with no direction | plain |

The built-in group types:

| Type | Drawn as |
|---|---|
| `group` | a frame, written nowhere since it is the default |
| `boundary` | a dashed frame |

The shapes:

| Shape | Drawn as |
|---|---|
| `box` | a rectangle, with corners of its type's radius |
| `pill` | a capsule |
| `cylinder` | a cylinder |
| `diamond` | a diamond with its text inside |
| `small-diamond` | a small diamond with no text |
| `dot` | a filled dot |
| `ring` | a ringed dot |

## Where a look comes from

```text
an object  >  its styles  >  like  >  a type  >  the stylesheet
```

The most specific wins, and `show` gives each value's source. An object may hold any attribute of `<style>` that fits it, and its own value beats its styles. It writes them in the order of the `<style>` table, right before its `like`, or before its `style` when it has no `like`, and an edge's label writes them in its `<label>` block. An attribute that does not fit the sort is refused as unknown. Among an object's styles the one defined later in the file wins, and a stylesheet's styles come before the diagram's.

An object with `like` takes the look of another of its sort and changes with it. It takes no members, no place and no shape. A follower may be followed, and a cycle is refused.

## A place as a relation

A place is a relation between objects, so every place is a reference. A node names its layer or the node it is attached to, and an `<order>` says the order inside a region. An `<order>` names every member of its region and nothing else, or the file is refused.

## The sorts

Each table lists a sort's attributes in the order they are written.

### `<diagram>`

The root has no ID, and a file has exactly one.

| Attribute | Value |
|---|---|
| `format` | a number, always first |
| `title` | text |
| `subtitle` | text |
| `caption` | text |
| `stylesheet` | text, a built-in stylesheet or the path of a stylesheet |
| `style` | styles |
| `lines` | `round` |
| `title-at` | a fraction from 0 to 1 |
| `title-side` | `top` or `bottom` |
| `legend-run` | `across` or `down` |
| `legend-place` | `under-title` or `under-picture` |
| `legend-frame` | `true` |
| `sizing` | `fixed` |

A default is left out here as everywhere, and a file that holds one is refused: `square` lines, `auto` sizing, a legend that runs as a `grid` or sits `beside-title`. `title-at` and `title-side` come together, and a file that holds one alone is refused.

### `<type>`

| Attribute | Value |
|---|---|
| `base` | a type |
| `shape` | a shape, for a node type |
| `radius` | pixels from 0 to 64, for a node type |
| `dash` | a dash and a gap in pixels, such as `"4 3"` |
| `head` | `on` or `off`, for an edge type |
| `fill` | a color |
| `border` | a color |
| `border-width` | a number |
| `color` | a color |

### `<style>`

A style holds any look `grafical` can draw, the room around what marks it and a node's size, and says nothing of who uses it. An object names it with `style`, and where two styles say the same thing the one defined later in the file wins. A margin or a gap is in pixels, a multiple of 4, and an attribute that does not fit what marks it is left out, such as a size on a region.

| Attribute | Value |
|---|---|
| `fill` | a color |
| `border` | a color |
| `border-width` | a number |
| `color` | a color |
| `weight` | a level or a number |
| `margin-top` `margin-right` `margin-bottom` `margin-left` | pixels |
| `row-gap` `column-gap` | pixels, for the diagram |
| `size` | `s` · `m` · `l`, for a node |
| `width` `height` | `0.75` · `1.25` · `1.5` · `2`, for a node |

### `<layer>`

| Attribute | Value |
|---|---|
| `lane` | a lane |
| `look` | `box` or `band` |
| `style` | styles |

### `<group>`

| Attribute | Value |
|---|---|
| `type` | a type |
| `in` | a group |
| `like` | a group |
| `style` | styles |

### `<lane>` and `<column>`

| Attribute | Value |
|---|---|
| `like` | a lane, for a lane |
| `style` | styles |

### `<wall>`

| Attribute | Value |
|---|---|
| `between` | references, one on each line |
| `and` | references, one on each line |
| `allow` | references, one on each line |

### `<order>`

| Attribute | Value |
|---|---|
| `of` | a region, or `@diagram` for its layers |
| `axis` | `across` or `down` |
| `items` | references, one on each line |

### `<node>`

| Attribute | Value |
|---|---|
| `type` | a type |
| `text` | text |
| `sublabel` | text |
| `text-align` | `left`, `center` or `right` |
| `layer` | a layer |
| `group` | a group, its anchor's for an attached node, which `grafical` writes |
| `attach` | a node in a layer, for a node in no layer |
| `side` | `top-left` · `top` · `top-right` · `left` · `right` · `bottom-left` · `bottom` · `bottom-right` |
| `lane` | a lane |
| `column` | a column |
| `align` | a node |
| `size` | `s`, `m` or `l` |
| `width` `height` | `0.75` · `1.25` · `1.5` · `2` |
| `like` | a node |
| `style` | styles |

### `<edge>`

| Attribute | Value |
|---|---|
| `from` | a node · a group · a layer · a lane |
| `to` | a node · a group · a layer · a lane |
| `type` | a type |
| `out` | `top` · `bottom` · `left` · `right` |
| `in` | `top` · `bottom` · `left` · `right` |
| `weight` | a level or a number |
| `both` | `true` |
| `pass` | `true` |
| `number` | a whole number |
| `via` | a node or a group, then `left` or `right` |
| `straight` | `true` |
| `with` | an edge |
| `bend-at` | `0.25`, `0.5` or `0.75` |
| `stretch` | `1.25`, `1.5` or `2` |
| `like` | an edge |
| `style` | styles |

### `<label>`

A label is a text on an edge or a region. A node's name is its `text`, since a node has no meaning without it. The label of each sort takes some of the words below beside its `on`, and a word it does not take is refused. 5 sorts of label take these words:

- An edge's label: `text` · `seat` · `align` · `style` · the looks of a `<style>`.
- A layer's and a column's label: `text` · `at`.
- A lane's label: `text` · `at` · `align`.
- A wall's label: `text` · `align`.
- A group's label: `text` · `sublabel` · `at`, with `side` and `place` beside it.

| Attribute | Value |
|---|---|
| `on` | an edge or a region |
| `text` | text |
| `sublabel` | text |
| `at` | a fraction from 0 to 1 |
| `side` | `top` · `bottom` · `left` · `right` |
| `place` | `inside` or `outside` |
| `seat` | `on` or `beside`, for an edge |
| `align` | `left`, `center` or `right` |
| `style` | styles, for an edge |

### `<mark>`

| Attribute | Value |
|---|---|
| `on` | a node |
| `slot` | a corner or `left` |
| `file` | text |
| `hash` | text |
| `bg` | a color |
| `border` | a color |
| `fg` | a color |
| `shape` | `square`, `rounded` or `pill` |
| `size` | `s`, `m` or `l` |
| `text` | text |

### `<note>`

| Attribute | Value |
|---|---|
| `on` | a node, an edge or a group |
| `text` | text |
| `align` | `left`, `center` or `right` |
| `footnote` | `true` |

### `<text>`

A text holds one place. A text in a cell is also an item of its layer's `<order>`.

| Attribute | Value |
|---|---|
| `text` | text |
| `layer` | a layer, for a text in a cell |
| `side` | `top` · `bottom` · `left` · `right` |
| `at` | a fraction from 0 to 1 along its side |
| `foot` | `true` |

It also takes the looks every object that fits them takes.

### `<legend>`

The legend holds one list for each sort of name, each line a name and its words, in the order the agent gave them.

| Attribute | Each line |
|---|---|
| `types` | a reference to a type, such as `@async "Async"` |
| `styles` | a reference to a style, such as `@broken "Broken"` |
| `weights` | a weight in quotes, such as `"thick" "Main path"` |
| `marks` | a mark in quotes, such as `"P0" "Urgent"` |

A reference to a type or a style that does not exist refuses the file, as every reference does.

## A whole file

```text
<diagram> {
  format: 1
  title: "Checkout"
}

<type> db {
  base: @store
  fill: #eef
}

<style> danger {
  border: #c00
  border-width: 2
}

<layer> app {
}

<layer> data {
}

<group> pay {
}

<order> layers {
  of: @diagram
  axis: down
  items:
    @app
    @data
}

<order> app-row {
  of: @app
  axis: across
  items:
    @web
    @orders
}

<node> web {
  type: @actor
  text: "Web"
  layer: @app
}

<node> orders {
  text: "Orders"
  layer: @app
  group: @pay
  style: @danger
}

<node> orders-db {
  type: @db
  text: "Orders DB"
  group: @pay
  attach: @orders
  side: bottom
}

<edge> web-to-orders {
  from: @web
  to: @orders
  weight: thick
}

<label> pay-name {
  on: @pay
  text: "Payments"
  at: 0
  side: top
  place: inside
}

<label> order {
  on: @web-to-orders
  text: "order"
}
```

## Stylesheets

A stylesheet is a `.grafical` file that opens with a `<stylesheet>` block and holds `<type>`, `<style>` and `<weight>` blocks of looks and nothing else. A diagram names it with `stylesheet`, by a built-in name such as `dark` or by a path, which may lie anywhere. Its own `<style>` blocks are styles a diagram may mark, and they come before the diagram's. In a built-in stylesheet a `<type>` block says what it is a type of with `base`: `@node` with its `shape`, `@edge`, or `@group`, and a type of edge with no arrowhead says `head: off`. A stylesheet of the agent's holds no `base`, `shape` or `head` and no type of its own.

## Decisions

- [085. A diagram is objects with attributes and relations](decisions/085-a-diagram-is-objects-with-attributes-and-relations.md)
- [086. The file is blocks of attributes, and a reference carries @](decisions/086-the-file-is-blocks-of-attributes-and-a-reference-carries.md)
- [087. A type holds attributes](decisions/087-a-type-holds-attributes.md)
- [088. A type sets a shape and a dash, and one object cannot change them](decisions/088-a-type-sets-a-shape-and-a-dash-and-one-object-cannot-change-them.md)
- [089. An object names the styles it uses](decisions/089-an-object-names-the-styles-it-uses.md)
- [106. Styles set spacing as CSS does, and a later style wins](decisions/106-styles-set-spacing-as-css-does-and-a-later-style-wins.md)
- [109. Every attribute of a style may be set on the object itself](decisions/109-every-attribute-of-a-style-may-be-set-on-the-object-itself.md)
- [111. An attribute means the same on every object it fits](decisions/111-an-attribute-means-the-same-on-every-object-it-fits.md)
- [092. `like` follows an object's look and nothing else](decisions/092-like-follows-an-object-s-look-and-nothing-else.md)
- [096. An edge is steered by facts and never by coordinates](decisions/096-an-edge-is-steered-by-facts-and-never-by-coordinates.md)
- [104. A stylesheet is a .grafical file, and the built-in ones form a library](decisions/104-a-stylesheet-is-a-grafical-file-and-the-built-in-ones-form-a-library.md)
- [151. The file and the model in the code are one thing in two forms](decisions/151-the-file-and-the-model-in-the-code-are-one-thing-in-two-forms.md)
