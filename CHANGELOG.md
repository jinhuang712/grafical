# Changelog

What changed in each release of `grafical`, from the side of the agent that draws and the person who asks.

## Unreleased

`grafical` has not been released; the first release will be 0.1.0, and it holds what follows.

### The command line

- Every command reads `grafical -f <file> <noun> --<verb> <ids>`, as in `grafical -f a.grafical edge --set a-b --from a --to b`.
- Every noun takes `--set` to make or change an object, a noun with a place takes `--move` and one that can go takes `--remove`.
- Every region with an order moves to one of four places, and one command states a whole order.
- One command is one write, and a shell chains many commands in one call.
- `--try` on a command that writes shows the counts it would give, and writes nothing.
- `--help` on every command is the whole reference, and a wrong command names the right one.
- A command's help lists its flags, and a line of `show` its attributes as `flag=value`, in the order of the object's block in the file.

### Drawing

- An agent states facts and never a coordinate: a node's layer and order · an alignment · a column · a group · a lane.
- `grafical` places every node, routes every edge through the gaps and draws the picture again after every change.
- A change keeps every fact it does not name.
- Containers gather nodes:
  - Groups nest.
  - A group of the type `boundary` draws a dashed frame as a C4 system boundary does.
  - Lanes say who owns what.
  - Walls keep edges apart.
  - Notes sit on a node, an edge or a group.
- A text such as "All times are UTC" puts words of the picture's own in a cell, at a side of the picture or at its foot.
- An edge may take: a side · a weight · a step's number · arrowheads at both ends · a label that sits on it.
- A column may carry a heading above the first layer, such as a quarter.
- A layer with no node is drawn as a bar such as a gateway.
- Bars in neighbouring layers stack, such as one for each topic of a message bus.
- A bar's name sits in its middle, or further left when an edge passes there.
- A bar may run across a group, such as one message bus that several teams use.
- A node may grow wider or taller by a multiple such as 1.5, and a style may set it for many nodes at once.
- An agent steers an edge with facts: where it passes · that it runs straight · which trunk it shares · where it bends · how far it reaches.
- Edges are drawn square or round with `diagram --set --lines`.
- A label, a badge, a note or a wall's label keeps clear of every mark, every frame and every wall, and no group, band or lane hides a text under its fill.
  - A write whose text has no such place is refused, where it was drawn across a frame or inside a wall.
- An edge to a lane that runs past a text in a cell is drawn, where it was left out of the picture.
- An edge crosses the frame of a group, a band or a lane and never runs along its side, where it ran along a group's.
- An edge goes round a wall it may not cross, across as up and down, where one through a wall across refused the write.
- An edge goes round a text whose place the agent stated, such as a group's title at a side, where one near it refused the write.

### Looks

- Three built-in stylesheets come with `grafical`, and `grafical library` lists them.
- A stylesheet of your own is a `.grafical` file that starts from a built-in one and changes any color, width or type size.
- Any object may mark named styles, and where two say the same thing the later one in the file wins.
- An object may also set any attribute of a style itself, and its own value beats its styles.
- A type of the diagram's own may choose another shape, drawn in the paint and the dash of the built-in type it starts from.
- A type of the diagram's own may state the radius of its corners and its dash, and a type of edge whether it draws an arrowhead.
- `round` is no shape: a `state` is a box with a larger radius, and a type of the diagram's own with `shape: round` is refused.
- A stylesheet of your own may set the radius of any type of node.
- A file whose `<type>` holds an attribute the types of its sort do not take is refused, where it had been read.
- A change of a type that would take the arrowhead from an edge with arrowheads at both ends is refused.
- The built-in style `emphasis` makes any number of nodes stand out.
- A bar or a band takes a fill, a border and a text color as a node does, so a gateway and a message bus may differ.
- A color, a border or a margin means the same on every object: `color` is the text of a box and the line of an edge.
- A margin is room outside an object's own box on any side, and the diagram sets the room between layers and between nodes as CSS does.
- A legend says in the agent's words what the colors and the shapes of a picture mean.
  - It explains its lines, widths and marks as before.
  - It runs beside the title as a grid with one row for each kind, in the order the agent gave.
  - The agent may run it across or down and put it under the title or the picture.
  - The agent may draw a frame round it.
- A border width of 0 draws no border.

### What the agent reads back

- Every answer starts with one keyword such as `WRITTEN` or `REFUSED`, and its records follow in sections in tags.
- A refused write says what happened and which commands can change it.
- A write says what it made, changed or removed and which warnings it brought or cleared.
- An edge the agent let pass a bar brings no warning for it, since `--pass on` already says it passes.
- `show` prints the diagram as facts, and `show --json` holds them as the file does: a node names its layer · each layer's order is a list of its own · every key is the file's word such as `border-width`.
- `show <id>` names each fact of an object as the file does.
- `show <id>` gives these on an object as blocks of their own: its label · its marks · its note.
- A refusal of a file names the object and its attribute as the file does, such as `node db.type` or `mark db-top-left.slot`.
- An unknown `like` or `with` in a file names the nearest IDs, as every other unknown reference does.
- A file with a word in a `<label>` that the label of its object does not take is refused where that word had been dropped, such as `at` on an edge's label.
- A file whose order of the layers leaves a layer out or names one twice is refused, where that layer had been dropped with its nodes.
- A file with a `<label>` on a node or on anything else that takes none is refused, where that label had been dropped.
- A file with a `<mark>` on anything but a node is refused, where that mark had been dropped.
- A file with `title-side` and no `title-at` is refused, where that side had been dropped.
- `diff` prints a change as command lines a shell replays.
  - A node that takes the ID of a group that went joins its group as a node, where `diff` wrote a group's command that was refused.
  - A type's radius, dash and head are said, and so is a layer's label taken away, where a replay lost them.
- `check --all` reports defects and counts.

### Output

- One `.grafical` file of objects, types and styles holds a diagram.
- `render` writes an SVG and a PNG that are the same on macOS and Linux.
- `view` opens a window that redraws on every change.
