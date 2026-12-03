# F1: Elements

```
F1: Elements
├── F1.1: Nodes — the parts of the system
│   ├── F1.1.1: Types and shapes — a node's type sets its shape
│   ├── F1.1.2: Labels and sublabels — a label and a quieter sublabel
│   ├── F1.1.3: Sizes — sized to the text, or by a step
│   ├── F1.1.4: Marks — up to five small marks on a node
│   ├── F1.1.5: Marks by name — a mark from one bundled mark set
│   ├── F1.1.6: Emphasis — a built-in style makes a node stand out
│   ├── F1.1.7: Node looks — colors set on a node or in its styles
│   ├── F1.1.8: Size multiples — a multiple of a node's width or height
│   ├── F1.1.9: More shapes — a parallelogram, a trapezoid, a circle and others
│   └── F1.1.10: Rich content — a list of text or a small key inside a node
├── F1.2: Edges — what connects to what
│   ├── F1.2.1: Types — an edge's type sets its style
│   ├── F1.2.2: Arrowheads at both ends — two-way edges
│   ├── F1.2.3: Weight — thicker edges for what matters more
│   ├── F1.2.4: Numbered steps — a number on an edge
│   ├── F1.2.5: Ends at a group, a layer or a lane — one arrow to a whole system
│   ├── F1.2.6: Edge looks — a color set on an edge or in its styles
│   ├── F1.2.7: Badge looks — a step's badge in a look of its own
│   └── F1.2.8: End labels — a short text at either end of an edge
├── F1.3: Containers — what gathers nodes
│   ├── F1.3.1: Groups — a system drawn as one frame
│   ├── F1.3.2: Copying a group — a second zone in one operation
│   ├── F1.3.3: Deeper nesting — up to five levels
│   ├── F1.3.4: Lanes — bands that say who owns what
│   ├── F1.3.5: Lanes both ways — a grid of lanes and phases
│   ├── F1.3.6: Walls — space that edges cross only where allowed
│   ├── F1.3.7: Notes — a short text on a node, an edge or a group
│   ├── F1.3.8: Container looks — colors set on a group, a lane or a drawn layer or in its styles
│   ├── F1.3.9: Dashed frames — a group drawn as a boundary
│   └── F1.3.10: Group marks — a small mark on a group
└── F1.4: Texts — words on the picture about no single object
```

What a diagram is made of. A node is a part of the system, an edge says that two things connect and how, and a container gathers nodes into systems, lanes and parts that edges keep apart. The agent says what each one is, and `grafical` gives it its shape.

## F1.1: Nodes

A node is a part of the system: a service, a store, a queue, a person or a step. The agent says what type it is and what it is called, and `grafical` gives it its shape and its size. The agent can mark a node or make it stand out.

- **Design:**
  - [2. Places are facts, never coordinates](../DESIGNS.md#2-places-are-facts-never-coordinates)
  - [9. The same file gives the same picture on any machine](../DESIGNS.md#9-the-same-file-gives-the-same-picture-on-any-machine)
  - [11. Looks are free, while shape and dash follow the type](../DESIGNS.md#11-looks-are-free-while-shape-and-dash-follow-the-type)
  - [15. A simple diagram needs no setting](../DESIGNS.md#15-a-simple-diagram-needs-no-setting)
- **How it works:**
  - [The theme: fixed sizes and outlines](../specs/theme.md#fixed-sizes-and-outlines)
  - [Placement: sizes](../specs/placement.md#sizes)
  - [The text measurer](../specs/text.md)
  - [The renderer: marks](../specs/rendering.md#marks)
  - [The theme](../specs/theme.md)
- **Why:**
  - [006. Bundled fonts](../specs/decisions/006-bundled-fonts.md)
  - [014. Nodes sized to their text](../specs/decisions/014-nodes-sized-to-their-text.md)
  - [020. Every layered diagram type](../specs/decisions/020-every-layered-diagram-type.md)
  - [025. Marks of any kind](../specs/decisions/025-marks-of-any-kind.md)
  - [077. An edge meets a diamond at a corner](../specs/decisions/077-an-edge-meets-a-diamond-at-a-corner.md)
  - [088. A type sets a shape and a dash, and one object cannot change them](../specs/decisions/088-a-type-sets-a-shape-and-a-dash-and-one-object-cannot-change-them.md)
  - [109. Every attribute of a style may be set on the object itself](../specs/decisions/109-every-attribute-of-a-style-may-be-set-on-the-object-itself.md)
  - [118. An edge that meets a corner mark refuses the write](../specs/decisions/118-an-edge-that-meets-a-corner-mark-refuses-the-write.md)

**Stories:**

- An agent says what a node is, to get the shape a reader expects.
- An agent names a node and adds a port or a topic, to say more without another node.
- An agent leaves sizes to `grafical` or picks a step, to keep text inside its node.
- An agent makes one node or many a little wider or taller, to tune a picture without a pixel.
- An agent marks a node that matters, to draw the reader's eye to it.
- An agent names a mark, to avoid finding a file for every node.
- An agent marks the nodes to read first, to give the picture a start.
- An agent colors a node by what it means, to show a status and keep its shape.

### F1.1.1: Types and shapes

A node's type says what it is and decides how it is drawn.

| Type | Drawn as |
|---|---|
| `service` | a box |
| `store` | a cylinder |
| `queue` | a box in its own tint |
| `external` | a box with a dashed border |
| `actor` | a pill |
| `state` | a box with rounder corners |
| `terminal` | a tinted pill, a flowchart's start or end |
| `decision` | a diamond, its text in the middle |
| `initial` · `final` | a filled dot · a ringed dot |
| `choice` | a small diamond with no text |

- `initial` and `final` are a state machine's start and end.
- `choice` is where an edge splits into several, and the question goes on the edge into it.
- An edge meets a diamond only at a corner, and edges that come to one side join before it.
- The labels of `initial`, `final` and `choice` stay in the file and are not drawn.

A type of your own names a sort of node with its own shape and look. It may also state the radius of its corners and its dash, as a built-in type does, and a type of your own for edges whether it draws an arrowhead. A change to it reaches every node of it.

- **Commands:**
  - [`type`](../CLI.md#type)
  - [`node`](../CLI.md#node)

- **Why:**
  - [087. A type holds attributes](../specs/decisions/087-a-type-holds-attributes.md)
  - [088. A type sets a shape and a dash, and one object cannot change them](../specs/decisions/088-a-type-sets-a-shape-and-a-dash-and-one-object-cannot-change-them.md)

### F1.1.2: Labels and sublabels

A node has a label, and optionally a quieter sublabel, such as a port or a topic.

- **Commands:** [`node`](../CLI.md#node)

- Labels wrap at spaces and at hyphens, underscores or slashes.
  - Chinese text also wraps between characters.
- A label that still does not fit its node is refused as `overflow`, with the lines of text it takes and the most it may.
- A character the bundled fonts cannot draw is refused as `missing-glyph`.

### F1.1.3: Sizes

A node is sized to its text, unless the agent gives it a size step.

- **Commands:**
  - [`node`](../CLI.md#node)
  - [`diagram`](../CLI.md#diagram)

- A node without a size is medium, or large when its text does not fit the medium node.
  - A rename that shortens the label shrinks it again.
- Every node in a layer is drawn as tall as the layer's tallest, so their tops line up.
  - Dots and diamonds keep their shapes.
  - A node with a height multiple keeps its own height, and the others are centred beside it ([F1.1.8: Size multiples](#f118-size-multiples)).
- Fixed sizing turns this off: a node without a size is always medium, and text that does not fit is refused.
- A size step may come from a style the node marks, as any attribute of a style may.

### F1.1.4: Marks

A node can carry up to five marks, such as `⚠️` on a node that matters, or `P0` on a plate.

- **Commands:** [`mark`](../CLI.md#mark)

- A node has five slots of one mark each: `top-left` · `top-right` · `bottom-left` · `bottom-right` · `left`.
  - A diamond and a dot have corner slots only.
- A mark is an emoji, a text of up to 6 characters or an SVG or PNG file inside the diagram's folder.
- A text mark sits on a plate.
  - Its background, text and border take a color as `#rrggbb` or by name: `red` · `amber` · `green` · `blue` · `purple` · `gray` · `dark`.
  - The names are planned to go, so that a color takes `#rrggbb` or a hue such as `#green` as on every other object.
  - A plate is rounded unless the agent makes it square or a pill.
  - Without a text color, `grafical` picks the light or dark text that reads better.
- Any mark is 16 px high when small, 20 px when medium and 28 px when large.
  - Medium is the default.
- A corner mark sits centred on its corner and moves nothing else.
  - The `left` mark takes a column inside the node, and the text gives up that width.
- A mark file that changes or goes missing fails the load (`mark-file-changed`, `mark-file-not-found`).
  - `mark --set` on the slot again accepts the file as it is.
  - An SVG with a script, an event handler or an outside reference is refused as `mark-file-unsafe`.
  - A path outside the diagram's folder is refused as `mark-file-outside`.
- An emoji with no image is refused as `mark-not-drawn`.
  - A mark that covers text or another node is a defect, `mark-covers`.
  - The edges keep off a corner mark, and one that still meets it will be the same defect, so the agent moves the mark or the edge's side.

### F1.1.5: Marks by name

A mark taken by name from one mark set that `grafical` bundles, so that an agent need not find a file for every node.

- **Commands:** [`mark`](../CLI.md#mark)

- The set is a permissively licensed one, such as Lucide (ISC) or Tabler (MIT).
  - A cloud vendor's own marks stay files the agent brings.
- An unknown name is refused, with `near` and `likely`.

### F1.1.6: Emphasis

A node stands out by marking the built-in style `emphasis`, as what a reader should see first.

- **Commands:**
  - [`node`](../CLI.md#node)
  - [`style`](../CLI.md#style)

- `node --set api --style +emphasis` marks it, and `-emphasis` takes it off.
- Any number of nodes may mark it, and how many stand out is the agent's choice.
- Each built-in stylesheet draws it in colors of its own.

- **Why:** [110. Built-in hues are color values, and each stylesheet draws them its own way](../specs/decisions/110-built-in-hues-are-color-values-and-each-stylesheet-draws-them-its-own-way.md)

### F1.1.7: Node looks

A node takes its colors from itself or from the styles it marks, so that a color says something without changing the shape.

- **Commands:**
  - [`style`](../CLI.md#style)
  - [`node`](../CLI.md#node)

- A color is `#` and hex digits.
- Colors and a border width set on the node itself beat every style the node marks.
  - A border width runs from 0 to 8 px, and 0 draws no border.
  - The text color is its label's, and its sublabel follows it.
  - Clearing one gives it back to the styles.
- A node may mark several styles, and where two say the same thing the one defined later in the file wins.
- A style the diagram lacks is refused as `unknown-style`.
- The shape stays the type's.
- A node may follow another node's look with `like`, and changes with it.
  - It takes no shape and no place.
  - A style the node marks overrides what it follows, and what it follows overrides its type.
  - It lets go when cleared or when the node it follows goes.
  - A follower may be followed, and a circle is refused as `like-cycle`.

- **Why:**
  - [109. Every attribute of a style may be set on the object itself](../specs/decisions/109-every-attribute-of-a-style-may-be-set-on-the-object-itself.md)
  - [089. An object names the styles it uses](../specs/decisions/089-an-object-names-the-styles-it-uses.md)
  - [092. `like` follows an object's look and nothing else](../specs/decisions/092-like-follows-an-object-s-look-and-nothing-else.md)
  - [111. An attribute means the same on every object it fits](../specs/decisions/111-an-attribute-means-the-same-on-every-object-it-fits.md)

### F1.1.8: Size multiples

A node may be wider or taller than its size by a multiple, such as 1.5, to tune one node or many.

- **Commands:**
  - [`node`](../CLI.md#node)
  - [`style`](../CLI.md#style)

- A width or a height takes one of four multiples of what it would otherwise be: 0.75 · 1.25 · 1.5 · 2.
  - Any other value is refused with the four it may take.
  - A width rounds up to 8 px and a height to 4 px.
- A multiple is set on a node or in a style it marks.
  - Many nodes take one from a list of IDs such as `node --set a,b,c --height 1.5`, or from one style.
  - A multiple never comes through `like`.
  - A region takes none, since its size follows what it holds.
- Only that node grows.
  - A taller node makes its layer taller, and the other nodes keep their height and sit centred.
  - A wider node widens its column in every layer.
- Each shape stretches with its node and keeps its fixed parts.

| Shape | Stretches | Stays |
|---|---|---|
| box (`service` · `queue` · `external` · `state`) | the box | its corners and its dash |
| pill (`actor` · `terminal`) | the box | half-circle ends |
| cylinder (`store`) | its sides | the depth of its lid |
| diamond (`decision`) | the diamond | a corner at the middle of each side |

- A dot or a `choice` has one size, so a multiple set on it is refused as `fixed-size`.
  - So is a type that makes a node with a multiple a dot or a `choice`.
  - One from a style leaves it as it is.
- Text that no longer fits is refused as `overflow`.

- **Why:**
  - [080. A node's width and height take a multiple of its size](../specs/decisions/080-a-node-s-width-and-height-take-a-multiple-of-its-size.md)
  - [109. Every attribute of a style may be set on the object itself](../specs/decisions/109-every-attribute-of-a-style-may-be-set-on-the-object-itself.md)

### F1.1.9: More shapes

Shapes past the seven `grafical` draws, for diagrams that use them by convention.

- The candidates:
  - a parallelogram, for input and output
  - a trapezoid, for a manual step
  - a circle that holds text
  - a hexagon, for a preparation step
  - a document, with a wavy foot
  - a double circle, for an end event
- Each needs an outline and room for text, and says where edges meet it and how it stretches.
- Each reads apart at a glance from the shapes there are, or it waits.

- **Stance:** [Is `grafical` a new way to draw?](../PHILOSOPHY.md#is-grafical-a-new-way-to-draw)
- **Why:** [088. A type sets a shape and a dash, and one object cannot change them](../specs/decisions/088-a-type-sets-a-shape-and-a-dash-and-one-object-cannot-change-them.md)

### F1.1.10: Rich content

A node of a complex architecture holds more than a label: a list of what it does, or a small key of its own parts.

- The agent states the content, and `grafical` sizes the node to it as it does to a label.
- How the content is stated and drawn is not designed yet.

**Stories:**

- An agent lists the five jobs of a worker inside its node, to explain it without five more nodes.

## F1.2: Edges

An edge says that two things connect and how. The agent states its ends, its type, its label, its weight and its step number. An end may be a whole group, layer or lane instead of one node.

- **Design:**
  - [3. The engine never chooses for the agent](../DESIGNS.md#3-the-engine-never-chooses-for-the-agent)
  - [5. The engine routes every edge, in plain forms](../DESIGNS.md#5-the-engine-routes-every-edge-in-plain-forms)
  - [11. Looks are free, while shape and dash follow the type](../DESIGNS.md#11-looks-are-free-while-shape-and-dash-follow-the-type)
- **How it works:**
  - [The renderer: how edges are drawn](../specs/rendering.md#how-edges-are-drawn)
  - [The theme: edge weights](../specs/theme.md#edge-weights)
  - [Text placement: step badges](../specs/labels.md#step-badges)
  - [Routing: edges that end at a container](../specs/routing.md#edges-that-end-at-a-container)
  - [Placement: bands, bars and walls](../specs/placement.md#bands-bars-and-walls)
- **Why:**
  - [015. Edges that end at containers](../specs/decisions/015-edges-that-end-at-containers.md)
  - [019. Edges meet any side](../specs/decisions/019-edges-meet-any-side.md)
  - [026. Edge weights](../specs/decisions/026-edge-weights.md)
  - [038. A layer with no node as one bar](../specs/decisions/038-a-layer-with-no-node-as-one-bar.md)
  - [039. Step badges ride the edge](../specs/decisions/039-step-badges-ride-the-edge.md)

**Stories:**

- An agent says what an edge means, to get the style a reader expects.
- An agent marks an edge both ways, to show a call that answers.
- An agent thickens the main path, to make it the first thing a reader follows.
- An agent numbers the edges of a request, to let a reader follow it in order.
- An agent points an edge at a whole system, to avoid one arrow per part.
- An agent stacks a bar for each topic of a message bus, to show which service uses which topic.
- An agent draws the step badges of one story hollow, to set it apart from the main one.

### F1.2.1: Types

An edge's type says what it means and decides its style.

| Type | Drawn as | Means |
|---|---|---|
| `call` | solid, with an arrowhead | a call |
| `data` | solid, with an arrowhead | a data read |
| `async` | dashed, with an arrowhead | a message through a queue |
| `optional` | dotted, with an arrowhead | a call that happens only sometimes |
| `link` | plain, with no arrowhead | related, with no direction |

- **Commands:** [`edge`](../CLI.md#edge)

- A new end set on an edge that exists moves that end and keeps the edge's ID, type and label.

### F1.2.2: Arrowheads at both ends

An edge can carry an arrowhead at each end, for a call that answers.

- **Commands:** [`edge`](../CLI.md#edge)

A type that draws no arrowhead, such as `link`, takes none at either end. So `both` on an edge of such a type is refused as `both-on-link`, and so is a change of a type that would leave an edge with `both` on one.

### F1.2.3: Weight

Some edges are thicker than others, to say they matter more.

- **Commands:** [`edge`](../CLI.md#edge)

- A weight is a level or a width from 0.5 to 8 px.
  - The levels are `thin`, `thick` and `heavy`.
  - The built-in themes draw the levels 1.25, 2.5 and 4 px wide.
- A stylesheet may retune the levels and add more, such as `critical`.
  - A level the stylesheet lacks is refused as `unknown-weight`, with the allowed names.
- The arrowhead grows with the width.

### F1.2.4: Numbered steps

A number on an edge, so that a reader can follow a request or a process in order.

- **Commands:** [`edge`](../CLI.md#edge)

- The agent states each number, a whole number from 1 to 99.
  - `grafical` draws it as a small ring on the edge, under the start of its label.
  - `grafical` never numbers or renumbers: edges may share a number and numbers may skip.
- A numbered edge keeps its own port as a labelled one does.
  - It never joins a bundle.

### F1.2.5: Ends at a group, a layer or a lane

One arrow can point at a whole system instead of each of its parts.

- An edge may end at a group, a layer or a lane as well as at a node.
  - A layer an edge ends at is drawn as a band with its label above it.
  - A band in a lane of the same name draws the name once.
  - An edge meets the band straight past its other end where nothing is in the way.
- A layer with no node may be an end too, when the other end holds a node: a gateway or a message bus that every request passes.
  - It is drawn as one 40 px bar across the content ([038. A layer with no node as one bar](../specs/decisions/038-a-layer-with-no-node-as-one-bar.md)).
  - Its label sits in its middle, or in the first stretch from the left that no edge comes near when one passes the middle ([038. A layer with no node as one bar](../specs/decisions/038-a-layer-with-no-node-as-one-bar.md)).
  - Each edge meets it straight past its other end.
- An edge that passes a bar without ending at it is refused as `bar-crossed` unless the agent lets it pass.
  - It then names the bar in `passes`, and no `passing-layer` warning names it.
  - A layer with no node and a look is a bar too, though no edge ends at it ([F2.2: Layers and order](F2-layout.md#f22-layers-and-order)).
- An end may not lie inside the other (`edge-inside`).
  - A group or a lane end must hold a node (`empty-container`).
  - An end that shares a layer with a group must sit right beside it there (`edge-blocked`).
  - An edge between two layers with no node is refused (`bar-to-bar`).
- A bar may run across a group, drawn over the group's frame and whole across the picture.
  - One that would cover a title on the group's side refuses the write as `bar-in-group`.
- Two lanes are never the two ends of one edge (`lane-to-lane`).
- Removing a group or a lane removes the edges that end at it.
- Bars in neighbouring layers stack one above another, such as one bar for each topic of a message bus.

### F1.2.6: Edge looks

An edge takes its color from itself or from the styles it marks, so that a color says something about one path.

- **Commands:**
  - [`style`](../CLI.md#style)
  - [`edge`](../CLI.md#edge)

- `edge --set --color` sets it on the edge itself, and it beats every style the edge marks.
- The arrowhead takes the color too.
- A dash stays the type's.
- `edge --set --like` follows another edge's look and its weight, by the same rules as a node's.
  - A weight the edge states stays its own.

- **Why:**
  - [109. Every attribute of a style may be set on the object itself](../specs/decisions/109-every-attribute-of-a-style-may-be-set-on-the-object-itself.md)
  - [092. `like` follows an object's look and nothing else](../specs/decisions/092-like-follows-an-object-s-look-and-nothing-else.md)
  - [111. An attribute means the same on every object it fits](../specs/decisions/111-an-attribute-means-the-same-on-every-object-it-fits.md)

### F1.2.7: Badge looks

A step's badge takes the color and width of its line, and a look of its own over them.

- **Commands:** [`badge`](../CLI.md#badge)

- A badge is named by its edge's ID, and its number is the edge's number.
- By default it is a solid pill in the line's color with a white or dark number, whichever reads better.
- `badge --set` changes its look:
  - Its shape: `pill` · `box`.
  - Hollow: the canvas's color inside, with its outline and number in the line's color.
  - Colors and a border width of its own beat the line's.
  - The styles it marks, which may also hold its shape and hollow.
- The number sits in the middle of the badge as the eye sees it.
- A badge of two digits is wider, and the label beside it makes room.

- **Design:** [11. Looks are free, while shape and dash follow the type](../DESIGNS.md#11-looks-are-free-while-shape-and-dash-follow-the-type)
- **Why:**
  - [039. Step badges ride the edge](../specs/decisions/039-step-badges-ride-the-edge.md)
  - [111. An attribute means the same on every object it fits](../specs/decisions/111-an-attribute-means-the-same-on-every-object-it-fits.md)

### F1.2.8: End labels

An edge carries a short text at either end, apart from the label on it.

- An entity-relationship diagram writes a count at each end by convention, such as `1` and `*`.
- How an agent states one is not designed yet.

- **Design:** [2. Places are facts, never coordinates](../DESIGNS.md#2-places-are-facts-never-coordinates)

**Stories:**

- An agent writes `1` and `*` at the ends of an edge, to say that one order holds many items.

## F1.3: Containers

Nodes are gathered into systems, lanes and parts that edges keep apart. A group draws a frame around a system, a lane says who owns what, a wall keeps two parts apart and a note holds detail beside its target.

- **Design:**
  - [1. Operations are the only way a diagram changes](../DESIGNS.md#1-operations-are-the-only-way-a-diagram-changes)
  - [2. Places are facts, never coordinates](../DESIGNS.md#2-places-are-facts-never-coordinates)
  - [5. The engine routes every edge, in plain forms](../DESIGNS.md#5-the-engine-routes-every-edge-in-plain-forms)
- **How it works:**
  - [Placement: groups](../specs/placement.md#groups)
  - [Text placement: group titles](../specs/labels.md#group-titles)
  - [The operations](../specs/operations.md)
  - [Placement: lanes](../specs/placement.md#lanes)
  - [Text placement: lane labels](../specs/labels.md#bands-bars-and-lanes)
  - [Placement: walls](../specs/placement.md#bands-bars-and-walls)
  - [Routing: walls](../specs/routing.md#walls)
  - [Text placement: wall labels](../specs/labels.md#wall-labels)
  - [Text placement: notes](../specs/labels.md#notes)
- **Why:**
  - [003. Layers unseen, groups as systems](../specs/decisions/003-layers-unseen-groups-as-systems.md)
  - [018. Lanes run one way](../specs/decisions/018-lanes-run-one-way.md)
  - [029. Walls as space](../specs/decisions/029-walls-as-space.md)
  - [030. Notes as callouts or footnotes](../specs/decisions/030-notes-as-callouts-or-footnotes.md)
  - [037. A group copy holds its inside](../specs/decisions/037-a-group-copy-holds-its-inside.md)
  - [084. A region's label sits at a fraction of a side](../specs/decisions/084-a-region-s-label-sits-at-a-fraction-of-a-side.md)

**Stories:**

- An agent groups nodes into a system, to show which parts belong together.
- An agent copies a group with its edges, to draw a second region or shard in one step.
- An agent nests groups five deep, to draw a cloud's account down to its subnet.
- An agent sets lanes, to show who owns which step.
- An agent crosses lanes with phases, to show who does what and when.
- An agent sets a wall between two parts, to keep them apart and let only named edges cross.
- An agent attaches a note, to keep detail out of extra nodes.
- An agent draws a system boundary dashed, to tell it from a group of parts.
- An agent marks a group with the icon of its platform, to name the platform without a word.

### F1.3.1: Groups

A group is a system, drawn as one frame around its members, which may sit in several layers.

- **Commands:** [`group`](../CLI.md#group)

- A group's frame spans every layer from its top member to its bottom one.
  - The other nodes of those layers sit beside the frame, and nothing else lies inside it.
- Groups nest, up to three levels (`group-too-deep`).
  - A group inside itself is refused as `group-cycle`.
- `node --set --group` puts a node in a group and takes it out of its previous one.
  - `group --set --in` puts a whole group in another.
  - Clearing it takes a node out of every group.
- `label --set` on the group says where its label sits, as [F4.7: Region labels](F4-look.md#f47-region-labels) says.
  - A label inside the bottom side sits in a foot below the last layer.
  - The foot takes the head's room, and the head keeps only its padding.
  - It sits exactly there and takes only its own room: no node moves for it, and the edges keep off it.
  - An edge that still comes near it refuses the write as `title-blocked`, naming the edges and the places where none would.
  - Without a place the engine seats the label at the leftmost spot of the head that no edge comes near.
  - Where an edge comes near every spot, the write is refused as `title-blocked` too ([084. A region's label sits at a fraction of a side](../specs/decisions/084-a-region-s-label-sits-at-a-fraction-of-a-side.md)).
- `group --move` moves groups as one block in every layer they span.
  - Several groups keep the order given, as `group --move g3,g1 --before g2`.
  - The nodes of its inner groups move with it.
  - First and last are among what the group around them holds, or the whole layer for a group in no group.
  - A group moved beside itself or beside a group around or inside it is refused as `bad-reference`.
- Removing a group keeps its members in the group around it, or the agent takes them out of every group.
  - Edges that end at the group go with it.
- A group inside a group takes the canvas's fill, so the fills alternate by depth.
  - A stylesheet may set `nesting: shade` on `<type> group` instead.

### F1.3.2: Copying a group

A second zone, region or shard in one operation.

- **Commands:** [`group`](../CLI.md#group)

- The copy holds the group's inner groups, its nodes and the edges between them.
  - It sits in the group the original sits in, and keeps its type.
  - Every id it makes is its original's with the suffix, except `<into>`.
- The agent may also copy the edges between the group and everything outside it, with their inside end moved to the copy.
- Each copied node sits in its original's layer.
  - It keeps what its original has: label · type · size · marks · lane · column.
  - The copy may sit before or after a group in every layer it spans, as a moved group does ([033. The agent states every order](../specs/decisions/033-the-agent-states-every-order.md)).
  - A group with no node in one of those layers is refused as `no-shared-layer`.
- An alignment or steps to a node outside the group are refused as `copy-conflict` ([037. A group copy holds its inside](../specs/decisions/037-a-group-copy-holds-its-inside.md)).
  - So is a lane or a column that would move the copy from its place.
  - The refusal names the node.
  - Notes and walls are not copied.

### F1.3.3: Deeper nesting

Groups nest up to five levels instead of three, as a cloud's account, region, network, zone and subnet do.

### F1.3.4: Lanes

A lane is a labelled band that says who owns what. A diagram's lanes all run one way, as layers or as columns.

- **Commands:** [`lane`](../CLI.md#lane)

- `layer --set --lane` puts layers in a lane, and the lanes run as layers with the label on the left.
  - `node --set --lane` puts nodes in one, and the lanes run as columns with the label on top.
  - Both in one diagram is refused as `lane-mixed`.
- A layer lane's layers must be neighbours (`lane-gap`), and a layer added between two layers of a lane joins it.
- `lane --move` puts lanes in the order given.
  - Column lanes go left to right in the order they were made until one moves, and every layer keeps that order.
  - A layer lane carries its layers as one block among the other lanes' layers.
  - A node outside every lane sits right of the lanes, or left of them when it comes first in its layer.
- A group lies inside one lane (`group-across-lanes`).
- `lane --remove` keeps the members and removes the edges that end at the lane.

### F1.3.5: Lanes both ways

Lanes that run as layers and lanes that run as columns in one diagram, as a grid of lanes and phases.

### F1.3.6: Walls

Empty space between two parts of a picture, which edges cross only where the wall allows.

- **Commands:** [`wall`](../CLI.md#wall)

- Each side is a list of nodes and groups.
  - When one side lies above the other, the wall runs across.
  - When they sit side by side in their layers, it runs up and down.
  - Otherwise it is refused as `wall-sides`, and so is a node on both sides.
- A wall is only as long as its two sides need.
- An edge from one side to the other is refused as `wall-crossed`.
  - A wall lets an edge through when it allows the edge or an end of it, such as a gateway.
  - Any other edge goes round the wall, and one that the places still lead through it is a defect with the same code.
- Without a label, a wall is invisible: only its space shows.
  - With a label, it draws a dashed divider through its middle.
  - The label sits along it at the first place no edge comes near.
  - Where none is, the write is refused as `label-blocked` ([061. A text the engine seats moves no node and no edge](../specs/decisions/061-a-text-the-engine-seats-moves-no-node-and-no-edge.md)).
- A node or group that is removed leaves the wall's sides, and a wall left with an empty side goes.

### F1.3.7: Notes

A short text attached to a node, an edge or a group, to keep detail out of extra nodes.

- **Commands:** [`note`](../CLI.md#note)

- A note is a card beside its target, joined by a dotted line.
  - As a footnote it is a small number on the target, with the text in a numbered list at the bottom.
  - A card with no place beside its target clear of every node, edge and text is refused as `label-blocked` ([030. Notes as callouts or footnotes](../specs/decisions/030-notes-as-callouts-or-footnotes.md)).
  - The agent then shortens it or makes it a footnote.
- A target has one note, and `note --set` changes it.
  - A note goes with its target.
- A note of more than four lines of text is an `overflow`.
- Words about no single object are a text ([F1.4: Texts](#f14-texts)).

### F1.3.8: Container looks

A group, a lane or a layer that is drawn takes its colors from itself or from the styles it marks, so that color tells one system from another.

- **Commands:**
  - [`group`](../CLI.md#group)
  - [`lane`](../CLI.md#lane)
  - [`layer`](../CLI.md#layer)

- Colors and a border width set on the group or the lane itself beat every style it marks.
  - The text color is its label's, and a group's sublabel follows it.
- `like` follows another of its sort by the same rules as a node's.
- A layer draws them over its box's or its band's paint, as a bar and as a band alike.
  - A gateway and a message bus in one picture may so differ in color.
  - A layer that is not drawn holds them and shows nothing.

- **Why:**
  - [038. A layer with no node as one bar](../specs/decisions/038-a-layer-with-no-node-as-one-bar.md)
  - [109. Every attribute of a style may be set on the object itself](../specs/decisions/109-every-attribute-of-a-style-may-be-set-on-the-object-itself.md)
  - [092. `like` follows an object's look and nothing else](../specs/decisions/092-like-follows-an-object-s-look-and-nothing-else.md)
  - [111. An attribute means the same on every object it fits](../specs/decisions/111-an-attribute-means-the-same-on-every-object-it-fits.md)

### F1.3.9: Dashed frames

A group may be drawn with a dashed frame, as a boundary such as a C4 system boundary.

- **Commands:**
  - [`group`](../CLI.md#group)
  - [`type`](../CLI.md#type)

- A group takes a type as a node and an edge do, and the built-in type `boundary` draws its frame dashed.
- A group with no type is a `group` and draws a solid frame.
- A group type of the diagram's own starts from `group` or `boundary`, and its colors reach every group of it.
  - A type keeps the sort of object it was made for, so a node's type on a group is refused as `unknown-type`.
- `group --set --type -` takes away a type of the diagram's own and keeps the frame it drew.
- A stylesheet sets the dash in `<type> boundary`.

- **Design:** [11. Looks are free, while shape and dash follow the type](../DESIGNS.md#11-looks-are-free-while-shape-and-dash-follow-the-type)
- **Why:** [088. A type sets a shape and a dash, and one object cannot change them](../specs/decisions/088-a-type-sets-a-shape-and-a-dash-and-one-object-cannot-change-them.md)

### F1.3.10: Group marks

A group carries a small mark as a node does, such as a cloud region's icon in its corner.

## F1.4: Texts

Words of the picture's own about no single object, such as "All times are UTC" or a remark on several systems.

- **Commands:** [`text`](../CLI.md#text)
- **Stance:** [What may the agent set?](../PHILOSOPHY.md#what-may-the-agent-set)
- **Design:** [2. Places are facts, never coordinates](../DESIGNS.md#2-places-are-facts-never-coordinates)
- **Why:**
  - [131. A text is the picture's own words, and a note is words about one object](../specs/decisions/131-a-text-is-the-picture-s-own-words-and-a-note-is-words-about-one-object.md)

- A text has an ID of its own and no object, and it stays until it is removed.
- It sits in one of three places, each a fact and never a coordinate:
  - in a cell, by a layer and an order as a node does
  - at a side of the picture, by a side and a fraction as a region's label does
  - at the foot, as a line below the picture
- No edge ends at a text, and a text brings no `lonely-node`.
- Texts at one side stack in the order of their fractions.
- At the foot the texts follow the footnotes and come before the caption.
- A layer that holds a text is removed only once the text moves or goes, and is otherwise refused as `layer-not-empty`.
- A layer drawn as a bar holds no text, and a text there is refused as `text-in-bar`.
- It is words alone with no box, unless the agent gives it looks of its own such as a fill.

**Stories:**

- An agent says once that every time in the picture is UTC, to keep that out of every label.
- An agent puts a remark beside the three services it is about, to say what they share without tying it to one.
